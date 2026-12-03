import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  getDocFromServer
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { FireCompany, AlarmPanelActive, InspectionReport } from '../types';

// Initialize Firebase App singleton
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// CRITICAL: Must pass databaseId from config
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function isPermissionDeniedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('PERMISSION_DENIED') || msg.includes('Missing or insufficient permissions');
}

function sortReportsNewestFirst(reports: InspectionReport[]): InspectionReport[] {
  return [...reports].sort((a, b) => {
    const tA = new Date(a.testDate || 0).getTime();
    const tB = new Date(b.testDate || 0).getTime();
    if (tB !== tA) return tB - tA;
    const uA = new Date(a.uploadDate || 0).getTime();
    const uB = new Date(b.uploadDate || 0).getTime();
    return uB - uA;
  });
}

export async function fetchPanelDossierFromFirestore(qrId: string): Promise<{
  panel: AlarmPanelActive | null;
  company: FireCompany | null;
  reports: InspectionReport[];
} | null> {
  if (import.meta.env.PROD) return null;
  const raw = (qrId || '').trim().replace(/\/+$/, '');
  if (!raw) return null;
  const cleanUpper = raw.toUpperCase();
  const cleanAlphaNum = cleanUpper.replace(/[^A-Z0-9]/g, '');

  try {
    let matchedPanel: AlarmPanelActive | null = null;

    // 1. Direct lookup on panels/{cleanUpper}
    const directRef = doc(db, 'panels', cleanUpper);
    try {
      const directSnap = await getDoc(directRef);
      if (directSnap.exists()) {
        const d = directSnap.data();
        matchedPanel = { ...(d as AlarmPanelActive), id: d.id || directSnap.id };
      }
    } catch (err) {
      if (isPermissionDeniedError(err)) handleFirestoreError(err, OperationType.GET, `panels/${cleanUpper}`);
      throw err;
    }

    // 2. Collection scan fallback for case/format variations
    if (!matchedPanel) {
      try {
        const panelsSnap = await getDocs(collection(db, 'panels'));
        const allPanels: AlarmPanelActive[] = [];
        panelsSnap.forEach((docSnap) => {
          const d = docSnap.data();
          allPanels.push({ ...(d as AlarmPanelActive), id: d.id || docSnap.id });
        });
        matchedPanel =
          allPanels.find((p) => (p.id || '').toUpperCase() === cleanUpper) ||
          allPanels.find((p) => cleanAlphaNum && (p.id || '').toUpperCase().replace(/[^A-Z0-9]/g, '') === cleanAlphaNum) ||
          null;
      } catch (err) {
        if (isPermissionDeniedError(err)) handleFirestoreError(err, OperationType.LIST, 'panels');
        throw err;
      }
    }

    if (!matchedPanel) return null;

    // 3. Fetch reports for this panel
    const reports: InspectionReport[] = [];
    try {
      const repQuery = query(collection(db, 'reports'), where('panelId', '==', matchedPanel.id));
      const repSnap = await getDocs(repQuery);
      repSnap.forEach((docSnap) => {
        const d = docSnap.data();
        reports.push({ ...(d as InspectionReport), id: d.id || docSnap.id });
      });

      if (reports.length === 0) {
        const allRepSnap = await getDocs(collection(db, 'reports'));
        const targetUpper = matchedPanel.id.toUpperCase();
        allRepSnap.forEach((docSnap) => {
          const d = docSnap.data();
          if ((d.panelId || '').toUpperCase() === targetUpper) {
            reports.push({ ...(d as InspectionReport), id: d.id || docSnap.id });
          }
        });
      }
    } catch (err) {
      if (isPermissionDeniedError(err)) handleFirestoreError(err, OperationType.LIST, 'reports');
      throw err;
    }

    // 4. Fetch responsible company if present
    let company: FireCompany | null = null;
    if (matchedPanel.createdByCompanyId) {
      try {
        const compSnap = await getDoc(doc(db, 'companies', matchedPanel.createdByCompanyId));
        if (compSnap.exists()) {
          const d = compSnap.data();
          company = { ...(d as FireCompany), id: d.id || compSnap.id };
        }
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          handleFirestoreError(err, OperationType.GET, `companies/${matchedPanel.createdByCompanyId}`);
        }
        throw err;
      }
    }

    return {
      panel: matchedPanel,
      company,
      reports: sortReportsNewestFirst(reports),
    };
  } catch (err) {
    console.warn('[Firestore Client] Panel dossier lookup skipped or failed:', err);
    return null;
  }
}

export async function fetchCompanyDossierFromFirestore(
  companyId: string,
  nameHint?: string
): Promise<{
  company: FireCompany | null;
  panels: AlarmPanelActive[];
  reports: InspectionReport[];
} | null> {
  if (import.meta.env.PROD) return null;
  const cleanId = (companyId || '').trim();
  if (!cleanId && !nameHint) return null;

  try {
    let matchedCompany: FireCompany | null = null;

    if (cleanId) {
      try {
        const compSnap = await getDoc(doc(db, 'companies', cleanId));
        if (compSnap.exists()) {
          const d = compSnap.data();
          matchedCompany = { ...(d as FireCompany), id: d.id || compSnap.id };
        }
      } catch (err) {
        if (isPermissionDeniedError(err)) handleFirestoreError(err, OperationType.GET, `companies/${cleanId}`);
        throw err;
      }
    }

    if (!matchedCompany) {
      try {
        const compsSnap = await getDocs(collection(db, 'companies'));
        const allComps: FireCompany[] = [];
        compsSnap.forEach((docSnap) => {
          const d = docSnap.data();
          allComps.push({ ...(d as FireCompany), id: d.id || docSnap.id });
        });

        const searchLower = cleanId.toLowerCase();
        const searchNorm = searchLower.replace(/[^a-z0-9]/g, '');
        const hintLower = (nameHint || '').trim().toLowerCase();

        matchedCompany =
          allComps.find((c) => (c.id || '').toLowerCase() === searchLower || (c.companyName || '').toLowerCase() === searchLower) ||
          allComps.find((c) => hintLower && (c.companyName || '').toLowerCase() === hintLower) ||
          allComps.find((c) => searchNorm && (c.id || '').toLowerCase().replace(/[^a-z0-9]/g, '') === searchNorm) ||
          null;
      } catch (err) {
        if (isPermissionDeniedError(err)) handleFirestoreError(err, OperationType.LIST, 'companies');
        throw err;
      }
    }

    const targetId = (matchedCompany?.id || cleanId).toLowerCase();
    const targetName = (matchedCompany?.companyName || nameHint || '').toLowerCase();
    const targetIdNorm = targetId.replace(/[^a-z0-9]/g, '');
    const targetNameNorm = targetName.replace(/[^a-z0-9]/g, '');

    const allPanels: AlarmPanelActive[] = [];
    try {
      const panelsSnap = await getDocs(collection(db, 'panels'));
      panelsSnap.forEach((docSnap) => {
        const d = docSnap.data();
        allPanels.push({ ...(d as AlarmPanelActive), id: d.id || docSnap.id });
      });
    } catch (err) {
      if (isPermissionDeniedError(err)) handleFirestoreError(err, OperationType.LIST, 'panels');
      throw err;
    }

    const matchedPanels = allPanels.filter((p) => {
      const pComp = (p.createdByCompanyId || '').toLowerCase();
      const pName = (p.createdByCompanyName || '').toLowerCase();
      const pCompNorm = pComp.replace(/[^a-z0-9]/g, '');
      const pNameNorm = pName.replace(/[^a-z0-9]/g, '');
      return (
        (targetId && (pComp === targetId || pName === targetId)) ||
        (targetName && (pComp === targetName || pName === targetName)) ||
        (pCompNorm && targetIdNorm && pCompNorm === targetIdNorm) ||
        (pNameNorm && targetNameNorm && pNameNorm === targetNameNorm)
      );
    });

    const panelIdsUpper = new Set(matchedPanels.map((p) => (p.id || '').toUpperCase()));

    const allReports: InspectionReport[] = [];
    try {
      const reportsSnap = await getDocs(collection(db, 'reports'));
      reportsSnap.forEach((docSnap) => {
        const d = docSnap.data();
        allReports.push({ ...(d as InspectionReport), id: d.id || docSnap.id });
      });
    } catch (err) {
      if (isPermissionDeniedError(err)) handleFirestoreError(err, OperationType.LIST, 'reports');
      throw err;
    }

    const matchedReports = allReports.filter((r) => {
      const rComp = (r.companyId || '').toLowerCase();
      const rCompNorm = rComp.replace(/[^a-z0-9]/g, '');
      const rPanelUpper = (r.panelId || '').toUpperCase();
      if (
        (targetId && rComp === targetId) ||
        (targetName && rComp === targetName) ||
        (rCompNorm && targetIdNorm && rCompNorm === targetIdNorm) ||
        (rCompNorm && targetNameNorm && rCompNorm === targetNameNorm)
      ) {
        return true;
      }
      if (panelIdsUpper.has(rPanelUpper)) return true;
      if (targetName && targetName.length >= 3) {
        if ((r.notes || '').toLowerCase().includes(targetName) || (r.inspectorName || '').toLowerCase().includes(targetName)) {
          return true;
        }
      }
      return false;
    });

    return {
      company: matchedCompany,
      panels: matchedPanels,
      reports: sortReportsNewestFirst(matchedReports),
    };
  } catch (err) {
    console.warn('[Firestore Client] Company dossier lookup skipped or failed:', err);
    return null;
  }
}

// Test connection on boot per Firebase skill guidelines
export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase connection check: client is offline or network is throttled.');
    }
  }
}

testConnection();
