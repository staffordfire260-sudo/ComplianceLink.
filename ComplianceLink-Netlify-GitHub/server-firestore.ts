import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  getDoc,
  Firestore
} from 'firebase/firestore';
import fs from 'fs';
import path from 'path';
import type { FireCompany, AlarmPanelActive, InspectionReport, AhjOfficial } from './src/types.ts';

let firestoreDb: Firestore | null = null;

try {
  const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
  if (process.env.FIRESCAN_SERVERLESS !== "1" && fs.existsSync(configPath)) {
    const rawConfig = fs.readFileSync(configPath, 'utf-8');
    const config = JSON.parse(rawConfig);
    const app = getApps().length > 0 ? getApps()[0] : initializeApp(config);
    firestoreDb = getFirestore(app, config.firestoreDatabaseId);
    console.log('[Firestore] Successfully initialized server connection to database:', config.firestoreDatabaseId);
  }
} catch (err) {
  console.error('[Firestore] Initialization error:', err);
}

export const isFirestoreAvailable = (): boolean => firestoreDb !== null;

/**
 * Synchronize a registered company to Firestore
 */
export async function syncCompanyToFirestore(company: FireCompany): Promise<void> {
  if (!firestoreDb) return;
  try {
    const cleanCompany = {
      id: company.id,
      companyName: company.companyName,
      email: company.email,
      phone: company.phone || '',
      address: company.address || '',
      licenseInfo: company.licenseInfo || {},
      updatedAt: new Date().toISOString()
    };
    await setDoc(doc(firestoreDb, 'companies', company.id), cleanCompany, { merge: true });
    console.log(`[Firestore] Synced company: ${company.id} (${company.companyName})`);
  } catch (err) {
    console.error(`[Firestore] Failed to sync company ${company.id}:`, err);
  }
}

/**
 * Synchronize a panel or equipment system to Firestore
 */
export async function syncPanelToFirestore(panel: AlarmPanelActive): Promise<void> {
  if (!firestoreDb) return;
  try {
    const cleanPanel = {
      id: panel.id,
      buildingName: panel.buildingName,
      address: panel.address,
      city: panel.city,
      postalCode: panel.postalCode,
      systemType: panel.systemType,
      floorLocation: panel.floorLocation || '',
      manufacturer: panel.manufacturer || '',
      modelNumber: panel.modelNumber || '',
      createdByCompanyId: panel.createdByCompanyId,
      createdByCompanyName: panel.createdByCompanyName,
      createdAt: panel.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await setDoc(doc(firestoreDb, 'panels', panel.id), cleanPanel, { merge: true });
    console.log(`[Firestore] Synced equipment panel: ${panel.id} (${panel.buildingName})`);
  } catch (err) {
    console.error(`[Firestore] Failed to sync panel ${panel.id}:`, err);
  }
}

/**
 * Synchronize a compliance inspection report to Firestore
 */
export async function syncReportToFirestore(report: InspectionReport): Promise<void> {
  if (!firestoreDb) return;
  try {
    const cleanReport = {
      id: report.id,
      panelId: report.panelId,
      companyId: report.companyId,
      testDate: report.testDate,
      testType: report.testType,
      status: report.status,
      inspectorName: report.inspectorName,
      licenseNumber: report.licenseNumber,
      notes: report.notes || '',
      fileName: report.fileName || '',
      originalFileName: report.originalFileName || '',
      fileSize: report.fileSize || 0,
      mimeType: report.mimeType || 'application/pdf',
      uploadDate: report.uploadDate || new Date().toISOString()
    };
    await setDoc(doc(firestoreDb, 'reports', report.id), cleanReport, { merge: true });
    console.log(`[Firestore] Synced inspection report: ${report.id} for panel ${report.panelId}`);
  } catch (err) {
    console.error(`[Firestore] Failed to sync report ${report.id}:`, err);
  }
}

/**
 * Delete a panel from Firestore
 */
export async function deletePanelFromFirestore(panelId: string): Promise<void> {
  if (!firestoreDb) return;
  try {
    await deleteDoc(doc(firestoreDb, 'panels', panelId));
    console.log(`[Firestore] Deleted panel ${panelId} from cloud storage`);
  } catch (err) {
    console.error(`[Firestore] Failed to delete panel ${panelId}:`, err);
  }
}

/**
 * Delete an inspection report from Firestore
 */
export async function deleteReportFromFirestore(reportId: string): Promise<void> {
  if (!firestoreDb) return;
  try {
    await deleteDoc(doc(firestoreDb, 'reports', reportId));
    console.log(`[Firestore] Deleted report ${reportId} from cloud storage`);
  } catch (err) {
    console.error(`[Firestore] Failed to delete report ${reportId}:`, err);
  }
}

/**
 * Load cloud records on server startup to ensure data survives container restarts
 */
export async function loadInitialDataFromFirestore(): Promise<{
  companies?: FireCompany[];
  panels?: AlarmPanelActive[];
  reports?: InspectionReport[];
}> {
  if (!firestoreDb) return {};
  try {
    console.log('[Firestore] Fetching cloud data to hydrate server cache...');
    const [companiesSnap, panelsSnap, reportsSnap] = await Promise.all([
      getDocs(collection(firestoreDb, 'companies')),
      getDocs(collection(firestoreDb, 'panels')),
      getDocs(collection(firestoreDb, 'reports'))
    ]);

    const companies: FireCompany[] = [];
    companiesSnap.forEach(d => {
      const data = d.data();
      companies.push({
        id: data.id || d.id,
        companyName: data.companyName,
        email: data.email,
        phone: data.phone || '',
        address: data.address || '',
        licenseInfo: data.licenseInfo || {}
      });
    });

    const panels: AlarmPanelActive[] = [];
    panelsSnap.forEach(d => {
      const data = d.data();
      panels.push({
        id: data.id || d.id,
        buildingName: data.buildingName,
        address: data.address,
        city: data.city,
        postalCode: data.postalCode,
        systemType: data.systemType,
        floorLocation: data.floorLocation || '',
        manufacturer: data.manufacturer || '',
        modelNumber: data.modelNumber || '',
        createdByCompanyId: data.createdByCompanyId,
        createdByCompanyName: data.createdByCompanyName,
        createdAt: data.createdAt || new Date().toISOString()
      });
    });

    const reports: InspectionReport[] = [];
    reportsSnap.forEach(d => {
      const data = d.data();
      reports.push({
        id: data.id || d.id,
        panelId: data.panelId,
        companyId: data.companyId,
        testDate: data.testDate,
        testType: data.testType,
        status: data.status,
        inspectorName: data.inspectorName,
        licenseNumber: data.licenseNumber,
        notes: data.notes || '',
        fileName: data.fileName || null,
        originalFileName: data.originalFileName || null,
        fileSize: data.fileSize || null,
        mimeType: data.mimeType || null,
        uploadDate: data.uploadDate || new Date().toISOString()
      });
    });

    console.log(`[Firestore] Hydrated ${companies.length} companies, ${panels.length} panels, ${reports.length} reports from cloud!`);
    return { companies, panels, reports };
  } catch (err) {
    console.error('[Firestore] Error loading initial cloud data:', err);
    return {};
  }
}

/**
 * Synchronize AHJ bureau official profile and admin email to Firestore
 */
export async function syncOfficialToFirestore(official: AhjOfficial): Promise<void> {
  if (!firestoreDb) return;
  try {
    const cleanOfficial = {
      id: official.id,
      departmentName: official.departmentName,
      officerName: official.officerName,
      title: official.title,
      email: official.email,
      jurisdictionCode: official.jurisdictionCode || '',
      phone: official.phone || '',
      updatedAt: new Date().toISOString()
    };
    await setDoc(doc(firestoreDb, 'officials', official.id), cleanOfficial, { merge: true });
    console.log(`[Firestore] Synced AHJ official: ${official.id} (${official.email})`);
  } catch (err) {
    console.error(`[Firestore] Failed to sync official ${official.id}:`, err);
  }
}
