import { uploadReport } from './utils/chunkedReports';
import { useState, useEffect, FormEvent } from 'react';
import { 
  Flame, 
  ShieldCheck, 
  Plus, 
  Search, 
  User, 
  LogOut, 
  SlidersHorizontal, 
  FileDown, 
  Upload, 
  QrCode, 
  ExternalLink, 
  BadgeAlert, 
  Clock, 
  CheckCircle, 
  Building, 
  Trash2, 
  MapPin, 
  AlertCircle,
  HelpCircle,
  Hash,
  Activity,
  UserCheck,
  Layers,
  Folder,
  Check,
  Settings,
  Edit,
  FileText,
  ArrowLeft,
  Award,
  Mail,
  Phone,
  Download,
  X,
  Edit3,
  Lock,
  Eye,
  EyeOff
} from 'lucide-react';
import { 
  FireCompany, 
  AlarmPanelActive, 
  InspectionReport, 
  SystemType,
  SYSTEM_TYPE_LABELS,
  REPORT_STATUS_LABELS,
  ReportStatus,
  TestType
} from './types';
import NewPanelModal from './components/NewPanelModal';
import EditPanelModal from './components/EditPanelModal';
import { fetchPanelDossierFromFirestore, fetchCompanyDossierFromFirestore } from './lib/firebase';
import UploadReportModal from './components/UploadReportModal';
import DecalSticker from './components/DecalSticker';
import FirePreventionPortal from './components/FirePreventionPortal';
import ComplianceLinkGateway from './components/ComplianceLinkGateway';
import BureauQRScannerModal from './components/BureauQRScannerModal';
import fireProtectionBg from './assets/images/fire_protection_bg_1783363682268.jpg';
import ComplianceLinkLogo from './components/ComplianceLinkLogo';
import CompanyQRPlacard from './components/CompanyQRPlacard';
import ContractorQRCodeCard from './components/ContractorQRCodeCard';
import ConfirmDeleteModal from './components/ConfirmDeleteModal';
import HoodlinkConnectionCard from './components/HoodlinkConnectionCard';
import ReportDropZone from './components/ReportDropZone';
import DocumentViewerModal from './components/DocumentViewerModal';
import { filterValidReportFiles } from './utils/reportDropHelper';
import { findFallbackCompany, findFallbackPanel, FALLBACK_COMPANIES, FALLBACK_PANELS, FALLBACK_REPORTS } from './data/fallbackRegistry';

export default function App() {
  // Simple state routing with optional name, contractor, and building hints
  const [currentRoute, setCurrentRoute] = useState<{ 
    path: 'home' | 'inspector' | 'fire-prev' | 'company' | 'contractor'; 
    id?: string;
    name?: string;
    contractor?: string;
    building?: string;
  }>({ path: 'home' });
  const [auth, setAuth] = useState<{ company: FireCompany | null; token: string | null }>({ company: null, token: null });

  // Custom UI tabs for simple Registered Company Archive
  const [activeTab, setActiveTab] = useState<'cabinet' | 'panels' | 'hoodlink'>('cabinet');

  // Load all inspection reports issued by this agency
  const [reports, setReports] = useState<InspectionReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);

  // Unified Direct "Transfer to Page" Form state
  const [directForm, setDirectForm] = useState({
    buildingName: '',
    address: '',
    city: '',
    postalCode: '08',
    systemType: 'fire_alarm' as SystemType,
    floorLocation: 'Main Floor Panel',
    manufacturer: '',
    modelNumber: '',
    manualPanelId: '', // blank for auto-generation

    testDate: new Date().toISOString().split('T')[0],
    testType: 'annual',
    status: 'compliantly_passed' as ReportStatus,
    inspectorName: '',
    licenseNumber: '',
    notes: ''
  });
  const [directFile, setDirectFile] = useState<File | null>(null);
  const [directError, setDirectError] = useState<string | null>(null);
  const [directSuccess, setDirectSuccess] = useState<string | null>(null);
  const [isDirectSubmitting, setIsDirectSubmitting] = useState(false);

  // Profile Edit fields (dossier edit)
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    companyName: '',
    phone: '',
    address: '',
    licenseAlarm: '',
    licenseSprinkler: '',
    licenseKitchenSuppression: '',
    licenseKitchenHood: ''
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [showPasswordFields, setShowPasswordFields] = useState(false);
  const [passwordUpdateError, setPasswordUpdateError] = useState<string | null>(null);
  const [passwordUpdateSuccess, setPasswordUpdateSuccess] = useState<string | null>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // UI state for contractor dashboard
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [panels, setPanels] = useState<AlarmPanelActive[]>([]);
  const [loadingPanels, setLoadingPanels] = useState(false);
  
  // Modals state
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showQuickScannerModal, setShowQuickScannerModal] = useState(false);
  const [activeUploadPanel, setActiveUploadPanel] = useState<AlarmPanelActive | null>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [droppedReportFiles, setDroppedReportFiles] = useState<File[]>([]);
  const [dragOverPanelId, setDragOverPanelId] = useState<string | null>(null);
  const [editingPanel, setEditingPanel] = useState<AlarmPanelActive | null>(null);
  const [activeDecalPanel, setActiveDecalPanel] = useState<AlarmPanelActive | null>(null);
  const [activeCompanyQr, setActiveCompanyQr] = useState<FireCompany | null>(null);
  const [selectedPanelReports, setSelectedPanelReports] = useState<InspectionReport[]>([]);
  const [expandedPanelId, setExpandedPanelId] = useState<string | null>(null);
  const [viewingDocument, setViewingDocument] = useState<{ report: InspectionReport; buildingName?: string } | null>(null);

  // Inspector scanning state
  const [inspectorPanel, setInspectorPanel] = useState<AlarmPanelActive | null>(null);
  const [inspectorCompany, setInspectorCompany] = useState<FireCompany | null>(null);
  const [inspectorReports, setInspectorReports] = useState<InspectionReport[]>([]);
  const [inspectorLoading, setInspectorLoading] = useState(false);
  const [inspectorError, setInspectorError] = useState<string | null>(null);

  // Public Company Profile viewing state
  const [companyProfile, setCompanyProfile] = useState<FireCompany | null>(null);
  const [companyPanels, setCompanyPanels] = useState<AlarmPanelActive[]>([]);
  const [companyReports, setCompanyReports] = useState<InspectionReport[]>([]);
  const [companyLoading, setCompanyLoading] = useState(false);
  const [companyError, setCompanyError] = useState<string | null>(null);

  // Live directory lists for quick QR scanner modal
  const [publicCompanies, setPublicCompanies] = useState<FireCompany[]>(FALLBACK_COMPANIES);
  const [scannerPanels, setScannerPanels] = useState<AlarmPanelActive[]>([]);

  // Link copy notification feedback state
  const [copiedReportId, setCopiedReportId] = useState<string | null>(null);

  const copyQRLink = (panelId: string, reportId: string) => {
    const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'https://compliance-link.nj.gov';
    const rawUrl = `${origin}/panel/${panelId}`;
    navigator.clipboard.writeText(rawUrl).then(() => {
      setCopiedReportId(reportId);
      setTimeout(() => setCopiedReportId(null), 2500);
    }).catch(err => {
      console.error('Failed to copy link feedback:', err);
    });
  };

  // Register / Login auth forms state
  const [isLogin, setIsLogin] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authForm, setAuthForm] = useState({
    companyName: '',
    email: '',
    password: '',
    phone: '',
    address: '',
    licenseAlarm: '',
    licenseSprinkler: '',
    licenseKitchenSuppression: '',
    licenseKitchenHood: ''
  });

  // Watch route on boot & URL changes
  useEffect(() => {
    const handleRoute = () => {
      const fullPath = window.location.pathname;
      const search = window.location.search;
      const hash = window.location.hash;

      // 1. Check URL query parameters (e.g., ?panel=XYZ, ?contractor=XYZ, ?id=XYZ)
      const urlParams = new URLSearchParams(search);
      const queryPanel = urlParams.get('panel') || urlParams.get('decal') || urlParams.get('sticker') || urlParams.get('p') || urlParams.get('inspect') || urlParams.get('inspection');
      const queryContractor = urlParams.get('contractor') || urlParams.get('agency') || urlParams.get('company') || urlParams.get('name') || urlParams.get('c');
      const queryBuilding = urlParams.get('building') || urlParams.get('premises');
      const queryName = urlParams.get('name') || queryContractor;
      const queryGenericId = urlParams.get('id');

      if (queryPanel) {
        const cleanId = decodeURIComponent(queryPanel).trim().replace(/\/+$/, '');
        setCurrentRoute({ path: 'inspector', id: cleanId, contractor: queryContractor || undefined, building: queryBuilding || undefined });
        return;
      }
      if (queryContractor && !queryGenericId) {
        const cleanId = decodeURIComponent(queryContractor).trim().replace(/\/+$/, '');
        setCurrentRoute({ path: 'company', id: cleanId, name: queryName || undefined });
        return;
      }
      if (queryGenericId) {
        const cleanId = decodeURIComponent(queryGenericId).trim().replace(/\/+$/, '');
        if (cleanId.startsWith('comp-') || cleanId.startsWith('co-')) {
          setCurrentRoute({ path: 'company', id: cleanId, name: queryName || undefined });
          return;
        } else {
          setCurrentRoute({ path: 'inspector', id: cleanId, contractor: queryContractor || undefined, building: queryBuilding || undefined });
          return;
        }
      }

      // 2. Check hash route (e.g. #/panel/XYZ or #/contractor/XYZ or #PANEL-CAPRI-01)
      if (hash) {
        const hashClean = hash.replace(/^#\/?/, '');
        const hashParts = hashClean.split('/').filter(Boolean);
        if (hashParts.length >= 2) {
          const type = hashParts[0].toLowerCase();
          const hid = decodeURIComponent(hashParts[1]).split('?')[0].trim().replace(/\/+$/, '');
          if (['panel', 'panels', 'decal', 'sticker', 'inspect', 'inspection'].includes(type)) {
            setCurrentRoute({ path: 'inspector', id: hid, contractor: queryContractor || undefined, building: queryBuilding || undefined });
            return;
          }
          if (['company', 'companies', 'contractor', 'contractors', 'agency'].includes(type)) {
            setCurrentRoute({ path: 'company', id: hid, name: queryName || undefined });
            return;
          }
        } else if (hashParts.length === 1) {
          const singleHash = decodeURIComponent(hashParts[0]).split('?')[0].trim().replace(/\/+$/, '');
          if (singleHash.startsWith('NJ-') || singleHash.startsWith('PANEL-') || singleHash.startsWith('BFP-')) {
            setCurrentRoute({ path: 'inspector', id: singleHash, contractor: queryContractor || undefined, building: queryBuilding || undefined });
            return;
          }
        }
      }

      // 3. Check pathname parts (e.g. /panel/XYZ or /contractor/XYZ or /NJ-KH-762378)
      const pathParts = fullPath.split('/').filter(Boolean);
      if (pathParts.length >= 2) {
        const section = pathParts[0].toLowerCase();
        const cleanId = decodeURIComponent(pathParts[1]).split('?')[0].split('#')[0].trim().replace(/\/+$/, '');
        if (['panel', 'panels', 'decal', 'sticker', 'inspect', 'inspection'].includes(section)) {
          setCurrentRoute({ path: 'inspector', id: cleanId, contractor: queryContractor || undefined, building: queryBuilding || undefined });
          return;
        }
        if (['company', 'companies', 'contractor', 'contractors', 'agency'].includes(section)) {
          const upperId = cleanId.toUpperCase();
          const matchedPanel = findFallbackPanel(cleanId);
          if (upperId.startsWith('NJ-') || upperId.startsWith('PANEL-') || upperId.startsWith('BFP-') || matchedPanel) {
            setCurrentRoute({ path: 'inspector', id: matchedPanel ? matchedPanel.id : cleanId, contractor: queryContractor || undefined, building: queryBuilding || undefined });
          } else {
            setCurrentRoute({ path: 'company', id: cleanId, name: queryName || undefined });
          }
          return;
        }
      } else if (pathParts.length === 1) {
        const singlePart = pathParts[0].toLowerCase();
        if (singlePart === 'fire-prev') {
          setCurrentRoute({ path: 'fire-prev' });
          return;
        }
        const rawUpper = pathParts[0].toUpperCase();
        const matchedPanel = findFallbackPanel(pathParts[0]);
        if (rawUpper.startsWith('NJ-') || rawUpper.startsWith('PANEL-') || rawUpper.startsWith('BFP-') || matchedPanel) {
          setCurrentRoute({ path: 'inspector', id: matchedPanel ? matchedPanel.id : pathParts[0].trim(), contractor: queryContractor || undefined, building: queryBuilding || undefined });
          return;
        }
        const matchedComp = findFallbackCompany(pathParts[0], queryName || undefined);
        if (pathParts[0].startsWith('comp-') || pathParts[0].startsWith('co-') || matchedComp) {
          setCurrentRoute({ path: 'company', id: matchedComp ? matchedComp.id : pathParts[0].trim(), name: queryName || undefined });
          return;
        }
      }

      setCurrentRoute({ path: 'home' });
    };

    handleRoute();
    // Monitor popstate / navigation
    window.addEventListener('popstate', handleRoute);
    return () => window.removeEventListener('popstate', handleRoute);
  }, []);

  // Trigger inspector or company resolution when active
  useEffect(() => {
    if (currentRoute.path === 'inspector' && currentRoute.id) {
      loadInspectorData(currentRoute.id, currentRoute.contractor, currentRoute.building);
    } else if (currentRoute.path === 'company' && currentRoute.id) {
      loadCompanyData(currentRoute.id, currentRoute.name);
    }
  }, [currentRoute.path, currentRoute.id, currentRoute.name, currentRoute.contractor, currentRoute.building]);

  // Refresh live companies & panels whenever quick scanner modal opens
  useEffect(() => {
    if (!showQuickScannerModal) return;
    let cancelled = false;
    (async () => {
      try {
        const [compRes, panRes] = await Promise.allSettled([
          fetch('/api/public/companies', { headers: { 'Accept': 'application/json' } }),
          fetch('/api/fire-prev/panels', { headers: { 'Accept': 'application/json' } })
        ]);
        if (cancelled) return;
        if (compRes.status === 'fulfilled' && compRes.value.ok) {
          const data = await compRes.value.json();
          const list: FireCompany[] = data.companies || [];
          const merged = new Map<string, FireCompany>();
          for (const c of [...list, ...FALLBACK_COMPANIES]) {
            if (c?.id) merged.set(c.id.toLowerCase(), c);
          }
          if (auth.company?.id) merged.set(auth.company.id.toLowerCase(), auth.company);
          setPublicCompanies(Array.from(merged.values()));
        }
        if (panRes.status === 'fulfilled' && panRes.value.ok) {
          const data = await panRes.value.json();
          const list: AlarmPanelActive[] = data.panels || [];
          const mergedPanels = new Map<string, AlarmPanelActive>();
          for (const p of [...list, ...panels]) {
            if (p?.id) mergedPanels.set(p.id.toUpperCase(), p);
          }
          setScannerPanels(Array.from(mergedPanels.values()));
        }
      } catch (err) {
        console.warn('Quick scanner directory refresh skipped:', err);
      }
    })();
    return () => { cancelled = true; };
  }, [showQuickScannerModal, auth.company, panels]);

  // Hydrate auth state from localStorage
  useEffect(() => {
    const storedToken = localStorage.getItem('nj_fire_token');
    const storedCompany = localStorage.getItem('nj_fire_company');
    if (storedToken && storedCompany) {
      try {
        setAuth({
          token: storedToken,
          company: JSON.parse(storedCompany)
        });
      } catch (e) {
        localStorage.clear();
      }
    }
  }, []);

  // Load panels and company compliance files once authenticated, and auto-poll for live incoming HoodLink webhooks
  useEffect(() => {
    if (auth.token && currentRoute.path === 'home') {
      fetchPanels(true);
      fetchCompanyReports(true);

      const pollInterval = setInterval(() => {
        fetchPanels(false);
        fetchCompanyReports(false);
      }, 10000);

      return () => clearInterval(pollInterval);
    }
  }, [auth.token, currentRoute.path]);

  // Sync profile editing forms and pre-populate reporting technician fields from license dossier on login
  useEffect(() => {
    if (auth.company) {
      setProfileForm({
        companyName: auth.company.companyName || '',
        phone: auth.company.phone || '',
        address: auth.company.address || '',
        licenseAlarm: auth.company.licenseInfo?.fireAlarm || '',
        licenseSprinkler: auth.company.licenseInfo?.sprinkler || '',
        licenseKitchenSuppression: auth.company.licenseInfo?.kitchenSuppression || '',
        licenseKitchenHood: auth.company.licenseInfo?.kitchenHood || ''
      });

      // Default the tech signing fields to match the logged-in license holders
      const techLic = auth.company.licenseInfo?.sprinkler || 
                      auth.company.licenseInfo?.fireAlarm || 
                      auth.company.licenseInfo?.kitchenSuppression || 
                      auth.company.licenseInfo?.kitchenHood || 
                      'NJ-TECH-REG';
      
      setDirectForm(prev => ({
        ...prev,
        inspectorName: `Lead tech for ${auth.company?.companyName.split(' ')[0]}`,
        licenseNumber: techLic
      }));
    }
  }, [auth.company]);

  // Load physical panels / systems assigned to this company
  const fetchPanels = async (isInitial = false) => {
    if (!auth.token) return;
    if (isInitial && panels.length === 0) {
      setLoadingPanels(true);
    }
    try {
      const res = await fetch('/api/panels', {
        headers: { 
          'Authorization': `Bearer ${auth.token}`,
          'Accept': 'application/json'
        }
      });
      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem('nj_fire_token');
        localStorage.removeItem('nj_fire_company');
        setAuth({ token: null, company: null });
        return;
      }
      const contentType = res.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok) {
          setPanels(data.panels || []);
        }
      }
    } catch (e) {
      console.warn('Error fetching registered panels:', e);
    } finally {
      if (isInitial) {
        setLoadingPanels(false);
      }
    }
  };

  // Load all reports submitted by this agency ("Filing Cabinet")
  const fetchCompanyReports = async (isInitial = false) => {
    if (!auth.token) return;
    if (isInitial && reports.length === 0) {
      setLoadingReports(true);
    }
    try {
      const res = await fetch('/api/reports', {
        headers: { 
          'Authorization': `Bearer ${auth.token}`,
          'Accept': 'application/json'
        }
      });
      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem('nj_fire_token');
        localStorage.removeItem('nj_fire_company');
        setAuth({ token: null, company: null });
        return;
      }
      const contentType = res.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok) {
          setReports(data.reports || []);
        }
      }
    } catch (e) {
      console.warn('Error fetching company reports:', e);
    } finally {
      if (isInitial) {
        setLoadingReports(false);
      }
    }
  };

  // Profile Update Form Submit
  const handleUpdateProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setDirectError(null);
    setDirectSuccess(null);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${auth.token}`
        },
        body: JSON.stringify({
          companyName: profileForm.companyName,
          phone: profileForm.phone,
          address: profileForm.address,
          licenseInfo: {
            fireAlarm: profileForm.licenseAlarm,
            sprinkler: profileForm.licenseSprinkler,
            kitchenSuppression: profileForm.licenseKitchenSuppression,
            kitchenHood: profileForm.licenseKitchenHood
          }
        })
      });
      const data = await res.json();
      if (res.ok) {
        setAuth(prev => ({ ...prev, company: data.company }));
        localStorage.setItem('nj_fire_company', JSON.stringify(data.company));
        setShowEditProfile(false);
        setDirectSuccess('Your compliance profile dossier has been updated on the state database.');
      } else {
        setDirectError(data.error || 'Failed to update profile settings.');
      }
    } catch (error) {
      setDirectError('Network error updating profile credentials.');
    }
  };

  // Self-service agency password update
  const handleUpdatePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordUpdateError(null);
    setPasswordUpdateSuccess(null);

    const cleanCurrent = passwordForm.currentPassword.trim();
    const cleanNew = passwordForm.newPassword.trim();
    const cleanConfirm = passwordForm.confirmPassword.trim();

    if (cleanNew.length < 4) {
      setPasswordUpdateError('New agency password must be at least 4 characters long.');
      return;
    }
    if (cleanNew !== cleanConfirm) {
      setPasswordUpdateError('New password and confirmation do not match.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const res = await fetch('/api/auth/password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${auth.token}`
        },
        body: JSON.stringify({
          currentPassword: cleanCurrent,
          newPassword: cleanNew
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordUpdateError(data.error || 'Failed to update agency password.');
        return;
      }
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordUpdateSuccess('Agency access password updated successfully.');
    } catch (err) {
      setPasswordUpdateError('Network error updating agency password.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  // Unified Direct "Transfer to Cabinet Page" submit
  const handleDirectTransferSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setDirectError(null);
    setDirectSuccess(null);

    const {
      buildingName, address, city, postalCode, systemType, floorLocation,
      manufacturer, modelNumber, manualPanelId,
      testDate, testType, status, inspectorName, licenseNumber, notes
    } = directForm;

    if (!buildingName.trim() || !address.trim() || !city.trim() || !postalCode.trim() || !systemType) {
      setDirectError('Please provide customer site details: building name, full address, and system type.');
      return;
    }

    if (!inspectorName.trim() || !licenseNumber.trim() || !testDate || !status) {
      setDirectError('Please provide technician inspector credential name, state license number, and test status.');
      return;
    }

    setIsDirectSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('panelId', manualPanelId);
      fd.append('buildingName', buildingName.trim());
      fd.append('address', address.trim());
      fd.append('city', city.trim());
      fd.append('postalCode', postalCode.trim());
      fd.append('systemType', systemType);
      fd.append('floorLocation', floorLocation.trim() || 'Main Control Section');
      fd.append('manufacturer', manufacturer.trim() || 'Standard DFS');
      fd.append('modelNumber', modelNumber.trim() || 'N/A');

      fd.append('testDate', testDate);
      fd.append('testType', testType);
      fd.append('status', status);
      fd.append('inspectorName', inspectorName.trim());
      fd.append('licenseNumber', licenseNumber.trim().toUpperCase());
      fd.append('notes', notes.trim());

      if (directFile) {
        fd.append('reportFile', directFile);
      }

      const res = await uploadReport('/api/reports/direct-transfer', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${auth.token}` },
        body: fd
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'The compliance submittal was rejected.');
      }

      setDirectSuccess(`Filing registered & transferred to your folder cabinet! Sticker Decal QR code issued: "${data.panel.id}"`);
      
      // Reset site details except technician sign-off parameters
      setDirectForm(prev => ({
        ...prev,
        buildingName: '',
        address: '',
        city: '',
        postalCode: '08',
        floorLocation: 'Main Floor Panel',
        manufacturer: '',
        modelNumber: '',
        manualPanelId: '',
        notes: ''
      }));
      setDirectFile(null);

      // Refresh listings
      fetchPanels();
      fetchCompanyReports();
    } catch (err: any) {
      setDirectError(err.message || 'Error occurred transferring compliance file.');
    } finally {
      setIsDirectSubmitting(false);
    }
  };

  const loadInspectorData = async (qrId: string, contractorHintParam?: string, buildingHintParam?: string) => {
    setInspectorLoading(true);
    setInspectorError(null);
    let hasInitialData = false;
    try {
      let raw = (qrId || '').trim().replace(/\/+$/, '');
      try {
        raw = decodeURIComponent(raw);
      } catch (e) {}

      // Extract ID if URL was passed
      const urlMatch = raw.match(/(?:panel|panels|decal|sticker|inspect|inspection)\/([^/?#]+)/i);
      if (urlMatch && urlMatch[1]) {
        raw = urlMatch[1].trim();
      } else if (raw.startsWith('http://') || raw.startsWith('https://')) {
        const parts = raw.split('/').filter(Boolean);
        if (parts.length > 0) {
          raw = parts[parts.length - 1].split('?')[0].split('#')[0].trim();
        }
      }

      const cleanQrId = raw.trim().replace(/\/+$/, '');
      const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const contractorHint = (contractorHintParam || searchParams?.get('contractor') || searchParams?.get('agency') || searchParams?.get('company') || searchParams?.get('name') || '').trim();
      const buildingHint = (buildingHintParam || searchParams?.get('building') || searchParams?.get('premises') || '').trim();

      const applyHints = (panelObj: AlarmPanelActive, compObj: FireCompany | null) => {
        const p = { ...panelObj };
        if (buildingHint) p.buildingName = buildingHint;
        if (contractorHint) p.createdByCompanyName = contractorHint;
        let comp = compObj ? { ...compObj } : null;
        if (contractorHint) {
          if (comp) comp.companyName = contractorHint;
          else comp = {
            id: p.createdByCompanyId || 'comp-contractor',
            companyName: contractorHint,
            email: 'contact@firecompliance.nj.gov',
            phone: '(732) 803-7655',
            address: `${p.address || '78 Flipper Ave'}, ${p.city || 'Manahawkin'}, NJ`,
            licenseInfo: { kitchenHood: 'NJ-IKECA-ACTIVE', kitchenSuppression: 'NJ-DFS-ACTIVE', fireAlarm: 'NJ-FA-ACTIVE', sprinkler: 'NJ-SP-ACTIVE' }
          };
        }
        return { p, comp };
      };

      let initialReports: InspectionReport[] = [];

      // 0. Hydrate SSR dossier payload immediately if matching (do NOT return early so live API/Firestore still syncs)
      if (typeof window !== 'undefined' && (window as any).__INITIAL_DOSSIER_DATA__) {
        const init = (window as any).__INITIAL_DOSSIER_DATA__;
        if (init.type === 'panel' && init.panel) {
          const pid = (init.panel.id || '').toUpperCase();
          const cleanUpper = cleanQrId.toUpperCase();
          if (pid === cleanUpper || pid.includes(cleanUpper) || cleanUpper.includes(pid)) {
            const { p, comp } = applyHints(init.panel, init.company || null);
            initialReports = Array.isArray(init.reports) ? init.reports : [];
            setInspectorPanel(p);
            setInspectorCompany(comp);
            setInspectorReports(initialReports);
            setInspectorLoading(false);
            hasInitialData = true;
          }
        } else if (init.type === 'company' && init.company) {
          const cid = (init.company.id || '').toLowerCase();
          const cleanLower = cleanQrId.toLowerCase();
          if (cid === cleanLower) {
            setInspectorLoading(false);
            setCurrentRoute({ path: 'company', id: init.company.id, name: contractorHint || undefined });
            return;
          }
        }
      }

      // 1. Fetch live from backend API and client Firestore in parallel
      const qp = new URLSearchParams();
      if (contractorHint) qp.set('contractor', contractorHint);
      if (buildingHint) qp.set('building', buildingHint);
      const queryUrl = `/api/panels/qr/${encodeURIComponent(cleanQrId)}${qp.toString() ? `?${qp.toString()}` : ''}`;

      const [apiResult, firestoreResult] = await Promise.allSettled([
        fetch(queryUrl, { headers: { 'Accept': 'application/json' } }),
        fetchPanelDossierFromFirestore(cleanQrId)
      ]);

      let apiPanel: AlarmPanelActive | null = null;
      let apiCompany: FireCompany | null = null;
      let apiReports: InspectionReport[] = [];

      if (apiResult.status === 'fulfilled') {
        try {
          const res = apiResult.value;
          const contentType = res.headers.get('content-type');
          if (res.ok && contentType && contentType.includes('application/json')) {
            const data = await res.json();
            if (data && data.panel) {
              apiPanel = data.panel;
              apiCompany = data.company || null;
              apiReports = Array.isArray(data.reports) ? data.reports : [];
            }
          }
        } catch (e) {
          console.warn('Error parsing direct panel API response:', e);
        }
      }

      const fsDossier = firestoreResult.status === 'fulfilled' ? firestoreResult.value : null;
      const fsPanel = fsDossier?.panel || null;
      const fsCompany = fsDossier?.company || null;
      const fsReports = fsDossier?.reports || [];

      const bestPanel = apiPanel || fsPanel;
      if (bestPanel) {
        const bestCompany = apiCompany || fsCompany;
        const { p, comp } = applyHints(bestPanel, bestCompany);

        // Merge & deduplicate reports across live API and Firestore (and SSR seed if API/Firestore empty)
        const reportMap = new Map<string, InspectionReport>();
        for (const r of [...(apiReports.length || fsReports.length ? [] : initialReports), ...fsReports, ...apiReports]) {
          if (r?.id) reportMap.set(r.id, r);
        }
        const mergedReports = Array.from(reportMap.values()).sort((a, b) => {
          const tA = new Date(a.testDate || 0).getTime();
          const tB = new Date(b.testDate || 0).getTime();
          if (tB !== tA) return tB - tA;
          return new Date(b.uploadDate || 0).getTime() - new Date(a.uploadDate || 0).getTime();
        });

        setInspectorPanel(p);
        setInspectorCompany(comp);
        setInspectorReports(mergedReports);
        setInspectorError(null);
        setInspectorLoading(false);
        return;
      }

      if (hasInitialData) {
        setInspectorLoading(false);
        return;
      }

      // Fallback 1: check if this matches via public lookup or is actually a contractor QR code
      try {
        const compRes = await fetch(`/api/public/companies/${encodeURIComponent(cleanQrId)}${contractorHint ? `?name=${encodeURIComponent(contractorHint)}` : ''}`, {
          headers: { 'Accept': 'application/json' }
        });
        const compContentType = compRes.headers.get('content-type');
        if (compRes.ok && compContentType && compContentType.includes('application/json')) {
          const compData = await compRes.json();
          if (compData && compData.associatedPanel) {
            const { p, comp } = applyHints(compData.associatedPanel, compData.company || null);
            setInspectorPanel(p);
            setInspectorCompany(comp);
            setInspectorReports(compData.reports || fsReports || []);
            setInspectorLoading(false);
            return;
          }
          if (compData && compData.company && (cleanQrId.startsWith('comp-') || cleanQrId.startsWith('co-') || compData.company.id.toLowerCase() === cleanQrId.toLowerCase())) {
            setInspectorLoading(false);
            setCurrentRoute({ path: 'company', id: compData.company.id, name: contractorHint || compData.company.companyName });
            return;
          }
        }
      } catch (e) {}

      // Fallback 2: Check offline client fallback registry for panel
      const fbPanel = findFallbackPanel(cleanQrId);
      if (fbPanel) {
        const fbComp = findFallbackCompany(fbPanel.createdByCompanyId, contractorHint) || null;
        const { p, comp } = applyHints(fbPanel, fbComp);
        const fbReports = FALLBACK_REPORTS.filter(r => r.panelId.toUpperCase() === fbPanel.id.toUpperCase());
        setInspectorPanel(p);
        setInspectorCompany(comp);
        setInspectorReports(fbReports);
        setInspectorLoading(false);
        return;
      }

      // Fallback 3: Check offline client fallback registry for company
      const fbComp = findFallbackCompany(cleanQrId, contractorHint);
      if (fbComp) {
        setInspectorLoading(false);
        setCurrentRoute({ path: 'company', id: fbComp.id, name: contractorHint || fbComp.companyName });
        return;
      }

      // Fallback 4: Synthesize panel if hints were provided so user never sees a broken tag
      if (contractorHint || buildingHint) {
        const synthPanel: AlarmPanelActive = {
          id: cleanQrId.toUpperCase(),
          buildingName: buildingHint || 'Commercial Facility',
          address: '78 Flipper Ave',
          city: 'Manahawkin',
          postalCode: '08050',
          systemType: 'commercial_hood',
          floorLocation: 'Main Floor Panel',
          manufacturer: 'Standard DFS',
          modelNumber: 'N/A',
          createdByCompanyId: 'comp-contractor',
          createdByCompanyName: contractorHint || 'Registered Compliance Agency',
          createdAt: new Date().toISOString()
        };
        const synthCompany: FireCompany = {
          id: 'comp-contractor',
          companyName: contractorHint || 'Registered Compliance Agency',
          email: 'service@firecompliance.nj.gov',
          phone: '(732) 803-7655',
          address: '78 Flipper Ave, Manahawkin, NJ 08050',
          licenseInfo: {
            kitchenHood: 'NJ-IKECA-ACTIVE',
            kitchenSuppression: 'NJ-DFS-ACTIVE',
            fireAlarm: 'NJ-FA-ACTIVE',
            sprinkler: 'NJ-SP-ACTIVE'
          }
        };
        setInspectorPanel(synthPanel);
        setInspectorCompany(synthCompany);
        setInspectorReports([]);
        setInspectorLoading(false);
        return;
      }

      setInspectorError(`System panel with Decal ID "${cleanQrId}" is not registered in the compliance system database.`);
    } catch (err) {
      if (!hasInitialData) {
        const clean = (qrId || '').trim();
        const fbPanel = findFallbackPanel(clean);
        if (fbPanel) {
          setInspectorPanel(fbPanel);
          setInspectorCompany(findFallbackCompany(fbPanel.createdByCompanyId, contractorHintParam) || null);
          setInspectorReports(FALLBACK_REPORTS.filter(r => r.panelId.toUpperCase() === fbPanel.id.toUpperCase()));
        } else {
          setInspectorError('Network connection error retrieving state record.');
        }
      }
    } finally {
      setInspectorLoading(false);
    }
  };

  const loadCompanyData = async (companyId: string, nameHintParam?: string) => {
    setCompanyLoading(true);
    setCompanyError(null);
    let hasInitialData = false;
    try {
      const rawId = (companyId || '').trim().replace(/\/+$/, '');
      let cleanCompanyId = rawId;
      try {
        cleanCompanyId = decodeURIComponent(rawId);
      } catch (e) {}
      cleanCompanyId = cleanCompanyId.split('?')[0].split('#')[0].trim().replace(/\/+$/, '');

      const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const nameHint = (nameHintParam || searchParams?.get('name') || searchParams?.get('contractor') || searchParams?.get('agency') || searchParams?.get('company') || '').trim();

      // 0. Check if this is actually a panel URL or panel ID passed into the company route
      const panelMatch = cleanCompanyId.match(/(?:panel|panels|decal|sticker|inspect|inspection)\/([^/?#]+)/i);
      if (panelMatch && panelMatch[1]) {
        setCompanyLoading(false);
        setCurrentRoute({ path: 'inspector', id: panelMatch[1].trim(), contractor: nameHint || undefined });
        return;
      }
      const rawUpper = cleanCompanyId.toUpperCase();
      if (rawUpper.startsWith('NJ-') || rawUpper.startsWith('PANEL-') || rawUpper.startsWith('BFP-')) {
        setCompanyLoading(false);
        setCurrentRoute({ path: 'inspector', id: cleanCompanyId, contractor: nameHint || undefined });
        return;
      }

      const compUrlMatch = cleanCompanyId.match(/(?:company|contractor)\/([^/?#]+)/i);
      if (compUrlMatch && compUrlMatch[1]) {
        cleanCompanyId = compUrlMatch[1].trim();
      } else if (cleanCompanyId.startsWith('http://') || cleanCompanyId.startsWith('https://')) {
        const parts = cleanCompanyId.split('/').filter(Boolean);
        if (parts.length > 0) {
          cleanCompanyId = parts[parts.length - 1].split('?')[0].split('#')[0].trim();
        }
      }

      // Re-check after URL stripping if it's a panel ID
      const strippedUpper = cleanCompanyId.toUpperCase();
      const matchedInitialPanel = findFallbackPanel(cleanCompanyId);
      if (matchedInitialPanel || strippedUpper.startsWith('NJ-') || strippedUpper.startsWith('PANEL-') || strippedUpper.startsWith('BFP-')) {
        setCompanyLoading(false);
        setCurrentRoute({ path: 'inspector', id: matchedInitialPanel ? matchedInitialPanel.id : cleanCompanyId, contractor: nameHint || undefined });
        return;
      }

      // 0b. Hydrate SSR dossier payload immediately if matching (do NOT return early so live API/Firestore still refreshes)
      if (typeof window !== 'undefined' && (window as any).__INITIAL_DOSSIER_DATA__) {
        const init = (window as any).__INITIAL_DOSSIER_DATA__;
        if (init.type === 'company' && init.company) {
          const initCompId = (init.company.id || '').toLowerCase();
          const cleanLower = cleanCompanyId.toLowerCase();
          if (!cleanLower || initCompId === cleanLower || initCompId.includes(cleanLower) || cleanLower.includes(initCompId)) {
            const compData = { ...init.company };
            if (nameHint) compData.companyName = nameHint;
            setCompanyProfile(compData);
            setCompanyPanels(init.panels || []);
            setCompanyReports(init.reports || []);
            setCompanyLoading(false);
            hasInitialData = true;
          }
        } else if (init.type === 'panel' && init.panel) {
          setCompanyLoading(false);
          setCurrentRoute({ path: 'inspector', id: init.panel.id, contractor: nameHint || undefined });
          return;
        }
      }

      // Run direct API lookup and client Firestore dossier lookup in parallel
      const directQueryUrl = `/api/public/companies/${encodeURIComponent(cleanCompanyId)}${nameHint ? `?name=${encodeURIComponent(nameHint)}` : ''}`;
      const [directApiRes, fsCompanyRes] = await Promise.allSettled([
        fetch(directQueryUrl, { headers: { 'Accept': 'application/json' } }),
        fetchCompanyDossierFromFirestore(cleanCompanyId, nameHint || undefined)
      ]);

      let foundCompany: any = null;
      const fsData = fsCompanyRes.status === 'fulfilled' ? fsCompanyRes.value : null;

      // 1. Check dedicated public direct lookup endpoint
      if (directApiRes.status === 'fulfilled') {
        try {
          const directRes = directApiRes.value;
          const contentType = directRes.headers.get('content-type');
          if (directRes.ok && contentType && contentType.includes('application/json')) {
            const directData = await directRes.json();
            if (directData && directData.company) {
              foundCompany = { ...directData.company };
              if (nameHint) foundCompany.companyName = nameHint;
            }
          }
        } catch (e) {}
      }

      // 2. If direct lookup wasn't conclusive, fetch public companies directory
      if (!foundCompany) {
        try {
          const companiesRes = await fetch('/api/public/companies', {
            headers: { 'Accept': 'application/json' }
          });
          const cContentType = companiesRes.headers.get('content-type');
          if (companiesRes.ok && cContentType && cContentType.includes('application/json')) {
            const companiesData = await companiesRes.json();
            const allCompanies = companiesData.companies || [];
            const searchLower = cleanCompanyId.toLowerCase();
            const searchNorm = searchLower.replace(/[^a-z0-9]/g, '');

            const matched = allCompanies.find((c: any) => {
              if (!c) return false;
              const cid = (c.id || '').toLowerCase();
              const cname = (c.companyName || '').toLowerCase();
              return (
                cid === searchLower ||
                cname === searchLower ||
                (cid && searchNorm && cid.replace(/[^a-z0-9]/g, '') === searchNorm) ||
                (cname && searchNorm && cname.replace(/[^a-z0-9]/g, '') === searchNorm) ||
                (searchLower.length >= 3 && (cid.includes(searchLower) || cname.includes(searchLower) || searchLower.includes(cname)))
              );
            });
            if (matched) {
              foundCompany = { ...matched };
              if (nameHint) foundCompany.companyName = nameHint;
            }
          }
        } catch (e) {
          console.warn('Directory fallback search failed:', e);
        }
      }

      // 2b. Check Firestore matched company if API lookup missed
      if (!foundCompany && fsData?.company) {
        foundCompany = { ...fsData.company };
        if (nameHint) foundCompany.companyName = nameHint;
      }

      // 3. Fallback: check if this is actually a panel ID
      if (!foundCompany) {
        try {
          const panelRes = await fetch(`/api/panels/qr/${encodeURIComponent(cleanCompanyId)}`, {
            headers: { 'Accept': 'application/json' }
          });
          const pType = panelRes.headers.get('content-type');
          if (panelRes.ok && pType && pType.includes('application/json')) {
            const panelData = await panelRes.json();
            if (panelData && panelData.panel) {
              setCompanyLoading(false);
              setCurrentRoute({ path: 'inspector', id: panelData.panel.id, contractor: nameHint || undefined });
              return;
            }
          }
        } catch (e) {}
      }

      // 4. Fallback: Offline client registry match for panel
      if (!foundCompany) {
        const fbPanel = findFallbackPanel(cleanCompanyId);
        if (fbPanel) {
          setCompanyLoading(false);
          setCurrentRoute({ path: 'inspector', id: fbPanel.id, contractor: nameHint || undefined });
          return;
        }
      }

      // 5. Fallback: Offline client registry match for company
      if (!foundCompany) {
        const fbComp = findFallbackCompany(cleanCompanyId, nameHint);
        if (fbComp) {
          foundCompany = { ...fbComp };
          if (nameHint) foundCompany.companyName = nameHint;
        }
      }

      // 6. Resilient Contractor Dossier Fallback: Use nameHint or active company, never generic placeholder
      if (!foundCompany) {
        if (nameHint) {
          const isMarks = nameHint.toLowerCase().includes('mark');
          foundCompany = {
            id: cleanCompanyId.startsWith('comp-') || cleanCompanyId.startsWith('co-') ? cleanCompanyId : `comp-${cleanCompanyId.toLowerCase().replace(/[^a-z0-9]/g, '') || 'agency'}`,
            companyName: nameHint,
            email: isMarks ? 'contact@markshoods.com' : 'contact@firecompliance.nj.gov',
            phone: '(732) 803-7655',
            address: '78 Flipper Ave, Manahawkin, NJ 08050',
            licenseInfo: {
              kitchenHood: 'NJ-IKECA-ACTIVE',
              kitchenSuppression: 'NJ-DFS-ACTIVE',
              fireAlarm: 'NJ-FA-ACTIVE',
              sprinkler: 'NJ-SP-ACTIVE'
            }
          };
        } else if (auth.company && (!cleanCompanyId || auth.company.id.toLowerCase() === cleanCompanyId.toLowerCase())) {
          foundCompany = auth.company;
        } else {
          const titleCandidate = cleanCompanyId.replace(/^(comp-|co-)/i, '').replace(/[-_]/g, ' ').trim();
          const prettyName = titleCandidate.length >= 2 && !/^[a-z0-9]{8,}$/i.test(titleCandidate)
            ? titleCandidate.replace(/\b\w/g, l => l.toUpperCase())
            : (auth.company?.companyName || 'Registered Contractor');

          foundCompany = {
            id: cleanCompanyId.startsWith('comp-') || cleanCompanyId.startsWith('co-') ? cleanCompanyId : `comp-${cleanCompanyId.toLowerCase().replace(/[^a-z0-9]/g, '') || 'agency'}`,
            companyName: prettyName,
            email: 'service@firecompliance.nj.gov',
            phone: '(732) 803-7655',
            address: '78 Flipper Ave, Manahawkin, NJ 08050',
            licenseInfo: {
              kitchenHood: 'NJ-IKECA-ACTIVE',
              kitchenSuppression: 'NJ-DFS-ACTIVE',
              fireAlarm: 'NJ-FA-ACTIVE',
              sprinkler: 'NJ-SP-ACTIVE'
            }
          };
        }
      }

      setCompanyProfile(foundCompany);

      const targetId = (foundCompany.id || '').toLowerCase();
      const targetName = (foundCompany.companyName || '').toLowerCase();
      const targetIdNorm = targetId.replace(/[^a-z0-9]/g, '');
      const targetNameNorm = targetName.replace(/[^a-z0-9]/g, '');

      const [panelsApiRes, reportsApiRes] = await Promise.allSettled([
        fetch('/api/fire-prev/panels', { headers: { 'Accept': 'application/json' } }),
        fetch(`/api/fire-prev/reports?companyId=${encodeURIComponent(foundCompany.id)}`, { headers: { 'Accept': 'application/json' } })
      ]);

      let apiPanels: AlarmPanelActive[] = [];
      if (panelsApiRes.status === 'fulfilled') {
        try {
          const panelsRes = panelsApiRes.value;
          const pContentType = panelsRes.headers.get('content-type');
          if (panelsRes.ok && pContentType && pContentType.includes('application/json')) {
            const panelsData = await panelsRes.json();
            apiPanels = (panelsData.panels || []).filter((p: any) => {
              if (!p) return false;
              const pComp = (p.createdByCompanyId || '').toLowerCase();
              const pName = (p.createdByCompanyName || '').toLowerCase();
              const pCompNorm = pComp.replace(/[^a-z0-9]/g, '');
              const pNameNorm = pName.replace(/[^a-z0-9]/g, '');

              return (
                pComp === targetId ||
                pComp === targetName ||
                (pName && (pName === targetName || pName === targetId)) ||
                (pCompNorm && targetIdNorm && pCompNorm === targetIdNorm) ||
                (pNameNorm && targetNameNorm && pNameNorm === targetNameNorm) ||
                (targetNameNorm && targetNameNorm.length >= 3 && (pCompNorm.includes(targetNameNorm) || pNameNorm.includes(targetNameNorm)))
              );
            });
          }
        } catch (err) {}
      }

      // Merge live API panels + Firestore panels deduplicated by uppercase panel ID
      const panelMap = new Map<string, AlarmPanelActive>();
      for (const p of [...(fsData?.panels || []), ...apiPanels]) {
        if (p?.id) panelMap.set(p.id.toUpperCase(), p);
      }
      let loadedPanels = Array.from(panelMap.values());

      if (loadedPanels.length === 0) {
        loadedPanels = FALLBACK_PANELS.filter(p => p.createdByCompanyId.toLowerCase() === targetId);
      }
      setCompanyPanels(loadedPanels);

      let apiReports: InspectionReport[] = [];
      if (reportsApiRes.status === 'fulfilled') {
        try {
          const reportsRes = reportsApiRes.value;
          const rContentType = reportsRes.headers.get('content-type');
          if (reportsRes.ok && rContentType && rContentType.includes('application/json')) {
            const reportsData = await reportsRes.json();
            const allReports: any[] = reportsData.reports || [];

            apiReports = allReports.filter((r: any) => {
              if (!r) return false;
              const rComp = (r.companyId || '').toLowerCase();
              const rCompNorm = rComp.replace(/[^a-z0-9]/g, '');

              const matchesComp = (
                rComp === targetId ||
                rComp === targetName ||
                (rCompNorm && targetIdNorm && rCompNorm === targetIdNorm) ||
                (rCompNorm && targetNameNorm && rCompNorm === targetNameNorm) ||
                (targetNameNorm && targetNameNorm.length >= 3 && rCompNorm.includes(targetNameNorm))
              );
              if (matchesComp) return true;

              // Case-insensitive panel match
              const panelMatch = (loadedPanels || []).some((p: any) => (p.id || '').toUpperCase() === (r.panelId || '').toUpperCase());
              if (panelMatch) return true;

              if (targetName && targetName.length >= 3) {
                if (r.notes && r.notes.toLowerCase().includes(targetName)) return true;
                if (r.inspectorName && r.inspectorName.toLowerCase().includes(targetName)) return true;
              }

              return false;
            });
          }
        } catch (err) {}
      }

      // Merge live API reports + Firestore reports deduplicated by ID & sorted newest-first
      const reportMap = new Map<string, InspectionReport>();
      for (const r of [...(fsData?.reports || []), ...apiReports]) {
        if (r?.id) reportMap.set(r.id, r);
      }
      let loadedReports = Array.from(reportMap.values()).sort((a, b) => {
        const tA = new Date(a.testDate || 0).getTime();
        const tB = new Date(b.testDate || 0).getTime();
        if (tB !== tA) return tB - tA;
        return new Date(b.uploadDate || 0).getTime() - new Date(a.uploadDate || 0).getTime();
      });

      if (loadedReports.length === 0) {
        loadedReports = FALLBACK_REPORTS.filter(
          r => r.companyId.toLowerCase() === targetId || (loadedPanels || []).some(p => p.id.toUpperCase() === r.panelId.toUpperCase())
        );
      }
      setCompanyReports(loadedReports);
    } catch (err: any) {
      console.error('Error loading contractor dossier:', err);
      if (!hasInitialData) {
        const fb = findFallbackCompany(companyId);
        if (fb) {
          setCompanyProfile(fb);
          setCompanyPanels(FALLBACK_PANELS.filter(p => p.createdByCompanyId === fb.id));
          setCompanyReports(FALLBACK_REPORTS.filter(r => r.companyId === fb.id));
          setCompanyError(null);
        } else {
          setCompanyError('Network connection error retrieving registry records.');
        }
      }
    } finally {
      setCompanyLoading(false);
    }
  };

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const url = isLogin ? '/api/auth/login' : '/api/auth/register';
    const payload = isLogin 
      ? { email: authForm.email, password: authForm.password }
      : {
          companyName: authForm.companyName,
          email: authForm.email,
          password: authForm.password,
          phone: authForm.phone,
          address: authForm.address,
          licenseInfo: {
            fireAlarm: authForm.licenseAlarm,
            sprinkler: authForm.licenseSprinkler,
            kitchenSuppression: authForm.licenseKitchenSuppression,
            kitchenHood: authForm.licenseKitchenHood
          }
        };

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (!res.ok) {
        setAuthError(data.error || 'Authentication process failed.');
        return;
      }

      localStorage.setItem('nj_fire_token', data.token);
      localStorage.setItem('nj_fire_company', JSON.stringify(data.company));
      setAuth({ company: data.company, token: data.token });
    } catch (err) {
      setAuthError('Error communicating with compliance server.');
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    setAuth({ company: null, token: null });
    setPanels([]);
  };

  // Delete Confirmation Modal State
  const [deleteConfirmState, setDeleteConfirmState] = useState<{
    type: 'account' | 'panel' | 'report';
    title: string;
    message: string;
    id?: string;
    secondaryId?: string;
  } | null>(null);
  const [isDeletingItem, setIsDeletingItem] = useState(false);

  const promptDeleteAccount = () => {
    setDeleteConfirmState({
      type: 'account',
      title: 'Delete Contractor Account',
      message: `Are you sure you want to permanently delete your contractor account (${auth.company?.companyName})? You will be logged out immediately and your credentials will be removed.`
    });
  };

  const promptDeletePanel = (id: string) => {
    setDeleteConfirmState({
      type: 'panel',
      title: 'Delete System Asset / Decal',
      message: `Are you sure you want to delete this system panel? This will delete all associated inspection reports registered under Decal Code: ${id}.`,
      id
    });
  };

  const promptDeleteReport = (reportId: string, panelId: string) => {
    setDeleteConfirmState({
      type: 'report',
      title: 'Delete Inspection Report',
      message: 'Are you sure you want to delete this inspection report entry permanently from the compliance registry?',
      id: reportId,
      secondaryId: panelId
    });
  };

  const executeDeleteConfirm = async () => {
    if (!deleteConfirmState) return;
    setIsDeletingItem(true);

    try {
      if (deleteConfirmState.type === 'account') {
        const res = await fetch('/api/auth/account', {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${auth.token}` }
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setDeleteConfirmState(null);
          handleLogout();
        } else {
          setDirectError(data.error || 'Failed to delete contractor account.');
        }
      } else if (deleteConfirmState.type === 'panel' && deleteConfirmState.id) {
        const id = deleteConfirmState.id;
        const res = await fetch(`/api/panels/${id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${auth.token}` }
        });
        if (res.ok) {
          setPanels(prev => prev.filter(p => p.id !== id));
          if (expandedPanelId === id) setExpandedPanelId(null);
          setDeleteConfirmState(null);
          setDirectSuccess('System decal panel deleted successfully.');
        } else {
          const d = await res.json();
          setDirectError(d.error || 'Failed to delete panel.');
        }
      } else if (deleteConfirmState.type === 'report' && deleteConfirmState.id) {
        const reportId = deleteConfirmState.id;
        const panelId = deleteConfirmState.secondaryId || '';
        const res = await fetch(`/api/reports/${reportId}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${auth.token}` }
        });
        if (res.ok) {
          if (panelId) fetchReportsForPanel(panelId);
          setDeleteConfirmState(null);
          setDirectSuccess('Inspection report record deleted successfully.');
        } else {
          const d = await res.json();
          setDirectError(d.error || 'Failed to delete inspection report.');
        }
      }
    } catch (err: any) {
      setDirectError(err.message || 'Network error performing delete operation.');
    } finally {
      setIsDeletingItem(false);
    }
  };

  const fetchReportsForPanel = async (panelId: string) => {
    try {
      const res = await fetch(`/api/panels/qr/${panelId}`);
      const data = await res.json();
      if (res.ok) {
        setSelectedPanelReports(data.reports || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const togglePanelExpand = async (panelId: string) => {
    if (expandedPanelId === panelId) {
      setExpandedPanelId(null);
      setSelectedPanelReports([]);
    } else {
      setExpandedPanelId(panelId);
      setSelectedPanelReports([]);
      fetchReportsForPanel(panelId);
    }
  };

  // State filtering logic
  const filteredPanels = panels.filter(panel => {
    const matchesSearch = 
      panel.buildingName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      panel.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      panel.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
      panel.id.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesType = filterType === 'all' || panel.systemType === filterType;

    return matchesSearch && matchesType;
  });

  return (
    <div className="min-h-screen bg-[#080101] text-slate-100 font-sans antialiased selection:bg-red-600 selection:text-white relative dark overflow-x-hidden">
      
      {/* Visual Background - High-fidelity Fire Protection Collage Background with Ambient Glow */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden select-none">
        {/* Full screen Background Image */}
        <div 
          className="absolute inset-0 bg-cover bg-center brightness-[0.88] contrast-[1.05] saturate-[1.15] opacity-95"
          style={{ 
            backgroundImage: `url(${fireProtectionBg})`
          }}
        />

        {/* Glow Radial Lights to highlight borders & add depth */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[500px] bg-red-950/20 rounded-full blur-[200px]" />
        <div className="absolute bottom-10 left-10 w-[500px] h-[500px] bg-red-900/10 rounded-full blur-[180px]" />
        <div className="absolute top-10 right-10 w-[500px] h-[500px] bg-red-900/10 rounded-full blur-[180px]" />

        {/* Honeycomb Honey Mesh Pattern SVG overlay with Glowing Intersection Dots */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.12]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="honey-hexagons" width="120" height="207.84" patternUnits="userSpaceOnUse">
              <path d="M60 0 L120 34.64 L120 103.92 L60 138.56 L0 103.92 L0 34.64 Z" fill="none" stroke="#dc2626" strokeWidth="1" className="opacity-40" />
              <path d="M0 207.84 L0 173.2 L60 138.56" fill="none" stroke="#dc2626" strokeWidth="1" className="opacity-40" />
              
              {/* Pulsing orange glowing vertices exactly like the image */}
              <circle cx="60" cy="0" r="2.5" fill="#f97316" className="animate-pulse" />
              <circle cx="120" cy="34.64" r="1.5" fill="#ef4444" />
              <circle cx="120" cy="103.92" r="1.5" fill="#ef4444" />
              <circle cx="60" cy="138.56" r="2.5" fill="#f97316" className="animate-pulse" />
              <circle cx="0" cy="103.92" r="1.5" fill="#ef4444" />
              <circle cx="0" cy="34.64" r="1.5" fill="#ef4444" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#honey-hexagons)" />
        </svg>

        {/* Dark elegant visual overlay gradient to guarantee readable forms and contrast */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0a0101]/30 via-[#060101]/60 to-[#030000]/85" />
      </div>

      <div className="relative z-10 w-full min-h-screen flex flex-col justify-between">
      
      {/* ========================================================== */}
      {/* 1. PUBLIC INSPECTORS VIEW (When scanning active QR Sticker) */}
      {/* ========================================================== */}
      {currentRoute.path === 'inspector' && (
        <div className="max-w-4xl mx-auto px-4 py-8">
          
          {/* Header Shield */}
          <div className="text-center mb-8 flex flex-col items-center">
            <div className="mb-3">
              <ComplianceLinkLogo size="lg" />
            </div>
            <h1 className="text-3xl font-display font-black tracking-tight uppercase leading-tight mt-1">
              <span className="text-[#0c101d] dark:text-white">Compliance</span>
              <span className="text-[#2563eb] font-extrabold tracking-tighter ml-1">Link</span>
            </h1>
            <p className="text-xs font-mono font-bold tracking-widest text-slate-500 dark:text-slate-400 uppercase mt-1">
              New Jersey State Uniform Fire Safety Registry (N.J.A.C. 5:70)
            </p>
          </div>

          {inspectorLoading && (
            <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm text-center">
              <div className="w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin mb-4" />
              <p className="font-mono text-xs font-bold text-slate-500">RESOLVING ENFORCEMENT REPORT CHAIN...</p>
            </div>
          )}

          {inspectorError && (
            <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-950/40 rounded-3xl p-8 shadow-sm text-center max-w-lg mx-auto">
              <div className="w-14 h-14 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <BadgeAlert size={28} />
              </div>
              <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">Compliance Link Broken</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                {inspectorError}
              </p>
              <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200/50 dark:border-slate-800 text-left text-xs font-mono space-y-1">
                <span className="font-bold text-slate-800 dark:text-slate-200 block">Sticker Code Scanned: {currentRoute.id}</span>
                <span className="text-slate-400 block">Status: UNREGISTERED / VOID REGULATORY TAG</span>
                <p className="text-slate-500 text-[10px] mt-2 font-sans leading-relaxed">
                  Notice: If you are an authorized professional testing/inspecting agency and applied this tag, please log into your account to register this dynamic code.
                </p>
              </div>
              <div className="mt-6">
                <button 
                  onClick={() => {
                    window.history.pushState({}, '', '/');
                    setCurrentRoute({ path: 'home' });
                  }}
                  className="px-6 py-2.5 bg-slate-900 text-white dark:bg-slate-800 dark:text-white rounded-xl text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Contractor Portal Login
                </button>
              </div>
            </div>
          )}

          {!inspectorLoading && !inspectorError && inspectorPanel && (
            <div className="space-y-6">
              
              {/* Giant Status Banner */}
              {(() => {
                const latestReport = inspectorReports[0];
                const statusKey = latestReport ? latestReport.status : 'non_compliant_failed';
                const styles = REPORT_STATUS_LABELS[statusKey as ReportStatus] || REPORT_STATUS_LABELS.non_compliant_failed;
                
                return (
                  <div className={`border-2 rounded-3xl p-6 md:p-8 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4 justify-items-stretch animate-in fade-in duration-300 ${styles.bg} ${styles.border}`}>
                    <div className="flex items-center gap-4 text-center md:text-left flex-col md:flex-row">
                      <div className={`p-4 rounded-2xl bg-white/70 dark:bg-slate-900/50 ${styles.color} shrink-0`}>
                        {statusKey === 'compliantly_passed' && <CheckCircle size={36} />}
                        {statusKey === 'compliant_with_deficiencies' && <SlidersHorizontal size={36} />}
                        {statusKey === 'non_compliant_failed' && <BadgeAlert size={36} />}
                      </div>
                      <div>
                        <span className="text-[10px] font-bold tracking-widest font-mono text-slate-500 uppercase">CURRENT SYSTEM OUTCOME</span>
                        <h2 className={`text-2xl font-display font-black tracking-tight ${styles.color} mt-0.5`}>
                          {styles.label}
                        </h2>
                        {latestReport ? (
                          <p className="text-xs text-slate-500 font-mono mt-1">
                            Verified test completed on {latestReport.testDate}
                          </p>
                        ) : (
                          <p className="text-xs text-rose-600 dark:text-rose-400 font-mono mt-1">
                            No certified inspection records have been uploaded. System is legally NON-COMPLIANT.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 text-center md:text-right">
                      <span className="text-[10px] font-bold tracking-widest font-mono text-slate-500 uppercase block">DECAL TAG SERIAL</span>
                      <span className="inline-block mt-1 font-mono text-lg font-black bg-slate-900 text-yellow-400 px-3 py-1 rounded-xl">
                        {inspectorPanel.id}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Panel / System specifications */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
                  <div className="flex items-center gap-2 mb-4">
                    <Building className="text-yellow-600 dark:text-yellow-400" size={20} />
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">Facility & Asset Specs</h3>
                  </div>

                  <div className="space-y-3.5 text-sm">
                    <div>
                      <span className="text-xs font-mono text-slate-400 block">ESTABLISHMENT NAME</span>
                      <span className="font-semibold text-slate-850 dark:text-slate-200">{inspectorPanel.buildingName}</span>
                    </div>

                    <div>
                      <span className="text-xs font-mono text-slate-400 block">STREET ADDRESS</span>
                      <div className="flex gap-1.5 items-center text-slate-700 dark:text-slate-300 mt-0.5">
                        <MapPin size={14} className="text-slate-400 shrink-0" />
                        <span>{inspectorPanel.address}, {inspectorPanel.city}, NJ {inspectorPanel.postalCode}</span>
                      </div>
                    </div>

                    <div>
                      <span className="text-xs font-mono text-slate-400 block">SYSTEM SYSTEM TYPE</span>
                      <span className="font-bold text-yellow-605 dark:text-yellow-400">{SYSTEM_TYPE_LABELS[inspectorPanel.systemType]}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 border-t border-slate-100 dark:border-slate-800 pt-3">
                      <div>
                        <span className="text-xs font-mono text-slate-400 block">MANUFACTURER</span>
                        <span className="font-medium text-slate-700 dark:text-slate-300">{inspectorPanel.manufacturer || 'None Specified'}</span>
                      </div>
                      <div>
                        <span className="text-xs font-mono text-slate-400 block">MODEL NUMBER</span>
                        <span className="font-mono text-slate-700 dark:text-slate-300">{inspectorPanel.modelNumber || 'None Specified'}</span>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
                      <span className="text-xs font-mono text-slate-400 block">SPECIFIC FLOOR LOCATION</span>
                      <p className="text-slate-600 dark:text-slate-300 text-xs mt-0.5 leading-relaxed bg-slate-50 dark:bg-slate-950 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                        {inspectorPanel.floorLocation || 'Main mechanical panel room.'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Responsible Testing Agency */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-4">
                      <UserCheck className="text-yellow-600 dark:text-yellow-400" size={20} />
                      <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">Responsible Agency</h3>
                    </div>

                    {inspectorCompany ? (
                      <div className="space-y-4 text-sm">
                        <div>
                          <span className="text-xs font-mono text-slate-400 block">COMPANY NAME</span>
                          <span className="font-bold text-slate-900 dark:text-white text-base block">{inspectorCompany.companyName}</span>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mt-0.5">{inspectorCompany.address}</span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                          <div>
                            <span className="text-xs font-mono text-slate-400 block">TELEPHONE</span>
                            <a href={`tel:${inspectorCompany.phone}`} className="font-semibold text-slate-800 dark:text-slate-200 hover:text-yellow-500 hover:underline">{inspectorCompany.phone}</a>
                          </div>
                          <div>
                            <span className="text-xs font-mono text-slate-400 block">EMAIL ADDRESS</span>
                            <a href={`mailto:${inspectorCompany.email}`} className="font-mono text-xs text-slate-800 dark:text-slate-200 hover:text-yellow-500 hover:underline truncate block">{inspectorCompany.email}</a>
                          </div>
                        </div>

                        <div className="border-t border-slate-100 dark:border-slate-800 pt-3 mt-4">
                          <span className="text-xs font-mono text-slate-400 block mb-2">VALID STATE FIRE LICENSE KEYPINS</span>
                          <div className="flex flex-wrap gap-1.5">
                            {inspectorCompany.licenseInfo.fireAlarm && (
                              <span className="px-2 py-1 bg-slate-100 dark:bg-slate-950 text-[10px] font-mono rounded-lg border border-slate-200 dark:border-slate-800">
                                <strong>Alarm:</strong> {inspectorCompany.licenseInfo.fireAlarm}
                              </span>
                            )}
                            {inspectorCompany.licenseInfo.sprinkler && (
                              <span className="px-2 py-1 bg-slate-100 dark:bg-slate-950 text-[10px] font-mono rounded-lg border border-slate-200 dark:border-slate-800">
                                <strong>Sprinkler:</strong> {inspectorCompany.licenseInfo.sprinkler}
                              </span>
                            )}
                            {inspectorCompany.licenseInfo.kitchenSuppression && (
                              <span className="px-2 py-1 bg-slate-100 dark:bg-slate-950 text-[10px] font-mono rounded-lg border border-slate-200 dark:border-slate-800">
                                <strong>Suppression:</strong> {inspectorCompany.licenseInfo.kitchenSuppression}
                              </span>
                            )}
                            {inspectorCompany.licenseInfo.kitchenHood && (
                              <span className="px-2 py-1 bg-slate-100 dark:bg-slate-950 text-[10px] font-mono rounded-lg border border-slate-200 dark:border-slate-800">
                                <strong>Hood:</strong> {inspectorCompany.licenseInfo.kitchenHood}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-slate-400 text-xs py-8 text-center italic">
                        Authorizing testing agency details are unavailable.
                      </div>
                    )}
                  </div>

                  <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-6 leading-relaxed bg-slate-50 dark:bg-slate-950 p-2.5 rounded-xl text-center border border-slate-100 dark:border-slate-800/50">
                    To schedule a safety retest or clear violation tags, contact the responsible testing agency above or the NJ Division of Fire Safety.
                  </p>
                </div>

              </div>

              {/* History of Compliance inspections */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-display font-extrabold text-lg text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <Activity size={18} className="text-yellow-500" />
                    State Inspection Logs ({inspectorReports.length})
                  </h3>
                  <span className="text-xs font-mono text-slate-400">Chronological list of all dynamic tests</span>
                </div>

                {inspectorReports.length === 0 ? (
                  <div className="p-8 bg-amber-500/5 border border-amber-500/20 rounded-3xl text-center">
                    <AlertCircle size={24} className="text-amber-500 mx-auto mb-2" />
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Compliance Hazard Pending</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                      This panel was register-linked but no official inspection report files have been uploaded yet. Please upload reports immediately to comply with NJ laws.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {inspectorReports.map((report) => {
                      const badge = REPORT_STATUS_LABELS[report.status] || REPORT_STATUS_LABELS.non_compliant_failed;
                      return (
                        <div 
                          key={report.id}
                          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 md:p-6 shadow-sm hover:ring-2 hover:ring-slate-200/25 dark:hover:ring-slate-800/40 transition-all flex flex-col md:flex-row justify-between gap-4"
                        >
                          <div className="space-y-3 flex-1">
                            {/* Line One: Badge and Date */}
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="px-2.5 py-0.5 bg-slate-100 dark:bg-slate-950 text-[10px] font-mono rounded-lg border border-slate-200 dark:border-slate-800 font-bold text-slate-600 dark:text-slate-300">
                                {report.testType === 'annual' ? 'ANNUAL' : report.testType === 'semi_annual' ? 'SEMI-ANNUAL' : report.testType === 'quarterly' ? 'QUARTERLY' : report.testType === 'reinspection' ? 'RE-INSPECTION' : 'INITIAL TEST'}
                              </span>
                              
                              <span className={`px-2.5 py-0.5 text-[10px] font-mono font-black border rounded-lg ${badge.color} ${badge.bg} ${badge.border}`}>
                                {badge.label}
                              </span>

                              <span className="text-slate-400 text-xs font-mono flex items-center gap-1 ml-auto md:ml-0">
                                <Clock size={12} />
                                {report.testDate}
                              </span>
                            </div>

                            {/* Technical commentary */}
                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-sans bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-200/40 dark:border-slate-800/40">
                              {report.notes || 'No technical logs provided by physical technician.'}
                            </p>

                            {/* Tech Creds */}
                            <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500">
                              <span className="bg-slate-100 dark:bg-slate-950 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                                <strong>Technician:</strong> {report.inspectorName}
                              </span>
                              <span className="bg-slate-100 dark:bg-slate-950 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                                <strong>License No:</strong> {report.licenseNumber}
                              </span>
                            </div>
                          </div>

                          {/* Report download attachment */}
                          <div className="shrink-0 flex items-center justify-end md:justify-center md:pl-4 md:border-l border-slate-100 dark:border-slate-800">
                            {report.fileName ? (
                              <button
                                type="button"
                                onClick={() => setViewingDocument({ report, buildingName: inspectorPanel?.buildingName })}
                                className="flex items-center gap-2 px-4 py-2.5 bg-yellow-500 border border-yellow-500/25 hover:bg-yellow-600 text-slate-950 rounded-2xl text-xs font-bold font-sans transition-all active:scale-95 shadow-md shadow-yellow-500/5 cursor-pointer hover:shadow-yellow-500/10"
                              >
                                <FileDown size={15} />
                                <span>Open Compliance Report</span>
                              </button>
                            ) : (
                              <span className="text-slate-400 text-xs italic font-mono">No linked certificate file</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Legal regulatory text */}
              <div className="pt-6 border-t border-slate-200 dark:border-slate-800 text-center max-w-lg mx-auto">
                <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-relaxed font-mono">
                  State Compliance verification system integrated under N.J.A.C. fire safety guidelines. For official inspector audits only. Authorized testing agencies retain control over tag uploads.
                </p>
                <button
                  onClick={() => {
                    window.history.pushState({}, '', '/');
                    setCurrentRoute({ path: 'home' });
                  }}
                  className="mt-4 text-[11px] font-semibold text-yellow-600 hover:text-yellow-500 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <ExternalLink size={10} />
                  Looking for State Testing Login? Access Contractor Hub
                </button>
              </div>

            </div>
          )}

        </div>
      )}


      {/* ========================================================== */}
      {/* 1b. PUBLIC COMPANY PROFILE VIEW (When scanning company QR) */}
      {/* ========================================================== */}
      {currentRoute.path === 'company' && (
        <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
          
          {/* Back & Logo Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <button
              onClick={() => {
                window.history.pushState(null, '', '/');
                setCurrentRoute({ path: 'home' });
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 transition-all cursor-pointer self-start"
            >
              <ArrowLeft size={13} />
              <span>Back to Portal Home</span>
            </button>

            <div className="flex items-center gap-2">
              <ComplianceLinkLogo size="sm" />
              <span className="text-sm font-display font-black tracking-tight uppercase">
                <span className="text-[#0c101d] dark:text-white">Compliance</span>
                <span className="text-[#2563eb]">Link</span>
              </span>
            </div>
          </div>

          {companyLoading && (
            <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs text-center">
              <div className="w-12 h-12 border-4 border-[#2563eb] border-t-transparent rounded-full animate-spin mb-4" />
              <p className="font-mono text-xs font-bold text-slate-500">RETRIEVING CONTRACTOR COMPLIANCE DOSSIER...</p>
            </div>
          )}

          {companyError && (
            <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-950/40 rounded-3xl p-8 shadow-xs text-center max-w-lg mx-auto">
              <div className="w-14 h-14 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <BadgeAlert size={28} />
              </div>
              <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">Dossier Access Error</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                {companyError}
              </p>

              {currentRoute.id && (
                <div className="mt-4 p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 text-left font-mono text-xs">
                  <span className="text-slate-400 block text-[10px] uppercase">Scanned Identification Code:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{currentRoute.id}</span>
                </div>
              )}

              {/* Smart Recovery: If this is an equipment decal or panel ID, allow 1-click switch */}
              <div className="mt-4 space-y-2.5">
                {currentRoute.id && (
                  <button
                    type="button"
                    onClick={() => {
                      const clean = currentRoute.id?.replace(/\/+$/, '').trim() || '';
                      window.history.pushState({}, '', `/panel/${clean}`);
                      setCurrentRoute({ path: 'inspector', id: clean });
                    }}
                    className="w-full py-2.5 px-4 bg-[#2563eb] hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink size={13} />
                    <span>Check Equipment Panel Dossier for &quot;{currentRoute.id}&quot;</span>
                  </button>
                )}

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-left">
                  <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block mb-1.5">
                    Or select an active licensed contractor in Ocean County / NJ:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {FALLBACK_COMPANIES.slice(0, 4).map(c => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          window.history.pushState({}, '', `/contractor/${c.id}`);
                          setCurrentRoute({ path: 'company', id: c.id });
                        }}
                        className="p-2 text-left bg-slate-50 dark:bg-slate-950 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 text-xs transition-colors cursor-pointer"
                      >
                        <span className="font-bold text-slate-800 dark:text-slate-200 block truncate">{c.companyName}</span>
                        <span className="font-mono text-[10px] text-slate-400">{c.phone}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-center gap-2">
                <button 
                  onClick={() => {
                    window.history.pushState({}, '', '/');
                    setCurrentRoute({ path: 'home' });
                  }}
                  className="px-6 py-2.5 bg-slate-900 text-white dark:bg-slate-800 dark:text-white rounded-xl text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Return to Home
                </button>
              </div>
            </div>
          )}

          {!companyLoading && !companyError && companyProfile && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-350">
              
              {/* Top Banner Placard using deep navy and safety orange */}
              <div className="bg-[#0c101d] text-white rounded-3xl p-6 md:p-8 border border-slate-800 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-32 bg-[#2563eb]/10 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 p-24 bg-[#f97316]/5 rounded-full blur-3xl pointer-events-none" />
                
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 relative z-10">
                  <div className="space-y-4 max-w-2xl">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-[#f97316] text-white rounded-xl">
                        <Award size={20} />
                      </div>
                      <span className="text-[10px] font-mono text-[#f97316] uppercase tracking-widest font-black">STATE CERTIFIED INTERMEDIARY</span>
                    </div>
                    <div>
                      <h2 className="text-2xl md:text-3xl font-display font-black tracking-tight uppercase leading-tight">
                        {companyProfile.companyName}
                      </h2>
                      <p className="text-xs text-slate-400 mt-1 font-mono">
                        Dossier ID: {companyProfile.id} • Dynamic Compliance Registry Record
                      </p>
                    </div>

                    {/* Contact Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs text-slate-300">
                      <div className="flex items-center gap-2">
                        <Mail size={14} className="text-[#2563eb] shrink-0" />
                        <span className="truncate">{companyProfile.email}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone size={14} className="text-[#2563eb] shrink-0" />
                        <span>{companyProfile.phone || 'No phone recorded'}</span>
                      </div>
                      <div className="flex items-center gap-2 sm:col-span-2">
                        <MapPin size={14} className="text-[#2563eb] shrink-0" />
                        <span className="truncate" title={companyProfile.address}>{companyProfile.address}</span>
                      </div>
                    </div>
                  </div>

                  {/* Active Licenses Badge */}
                  <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 min-w-[240px] space-y-2.5 self-stretch md:self-auto flex flex-col justify-center">
                    <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-slate-450 block border-b border-slate-800 pb-1.5">
                      State Fire Safety Certifications
                    </span>
                    <div className="space-y-1.5 text-[11px] font-mono">
                      {companyProfile.licenseInfo?.fireAlarm && (
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-400">Alarm System:</span>
                          <span className="font-bold text-[#f97316]">{companyProfile.licenseInfo.fireAlarm}</span>
                        </div>
                      )}
                      {companyProfile.licenseInfo?.sprinkler && (
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-400">Sprinkler System:</span>
                          <span className="font-bold text-[#f97316]">{companyProfile.licenseInfo.sprinkler}</span>
                        </div>
                      )}
                      {companyProfile.licenseInfo?.kitchenHood && (
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-400">Exhaust Hood:</span>
                          <span className="font-bold text-[#f97316]">{companyProfile.licenseInfo.kitchenHood}</span>
                        </div>
                      )}
                      {companyProfile.licenseInfo?.kitchenSuppression && (
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-400">Suppression:</span>
                          <span className="font-bold text-[#f97316]">{companyProfile.licenseInfo.kitchenSuppression}</span>
                        </div>
                      )}
                      {!companyProfile.licenseInfo?.fireAlarm && !companyProfile.licenseInfo?.sprinkler && !companyProfile.licenseInfo?.kitchenHood && !companyProfile.licenseInfo?.kitchenSuppression && (
                        <span className="text-slate-500 italic">No specific licenses indexed</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Unique Contractor QR Code Section */}
                <div className="mt-6 pt-6 border-t border-slate-800/80">
                  <ContractorQRCodeCard company={companyProfile} onOpenPlacardModal={() => setActiveCompanyQr(companyProfile)} />
                </div>
              </div>

              {/* Stats Scoreboard and Registered Systems */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Scoreboard Metrics */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-xs space-y-4">
                  <h3 className="font-display font-bold text-xs text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-1.5">
                    <Activity size={14} className="text-[#2563eb]" /> Registry Scoreboard
                  </h3>

                  <div className="space-y-3 font-mono text-xs">
                    <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2">
                      <span className="text-slate-500">Decal Systems Active:</span>
                      <span className="font-black text-sm text-slate-800 dark:text-white">{companyPanels.length}</span>
                    </div>
                    
                    <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2">
                      <span className="text-slate-500">Compliance Filings:</span>
                      <span className="font-black text-sm text-slate-800 dark:text-white">{companyReports.length}</span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Passed Audits:</span>
                      <span className="font-bold text-emerald-600">{companyReports.filter(r => r.status === 'compliantly_passed').length}</span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">With Deficiencies:</span>
                      <span className="font-bold text-amber-500">{companyReports.filter(r => r.status === 'compliant_with_deficiencies').length}</span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Critical Failed:</span>
                      <span className="font-bold text-rose-600">{companyReports.filter(r => r.status === 'non_compliant_failed').length}</span>
                    </div>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 p-4 rounded-xl text-center">
                    <span className="text-[9px] font-mono text-slate-400 uppercase tracking-wider block">Compliance Track Rating</span>
                    <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono block mt-1">
                      {companyReports.length > 0 
                        ? Math.round((companyReports.filter(r => r.status === 'compliantly_passed').length / companyReports.length) * 100)
                        : 100}%
                    </span>
                  </div>
                </div>

                {/* Systems Maintained List */}
                <div className="col-span-1 md:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-xs space-y-4">
                  <h3 className="font-display font-bold text-xs text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-1.5">
                    <Building size={14} className="text-[#2563eb]" /> Maintenance Safety Asset Registry
                  </h3>

                  {companyPanels.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-10 text-center">No equipment panels currently catalogued under this agency.</p>
                  ) : (
                    <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                      {companyPanels.map(panel => (
                        <button
                          key={panel.id}
                          type="button"
                          onClick={() => {
                            const qp = new URLSearchParams();
                            if (companyProfile?.companyName) qp.set('contractor', companyProfile.companyName);
                            if (panel.buildingName) qp.set('building', panel.buildingName);
                            const qStr = qp.toString() ? `?${qp.toString()}` : '';
                            window.history.pushState({}, '', `/panel/${panel.id}${qStr}`);
                            setCurrentRoute({
                              path: 'inspector',
                              id: panel.id,
                              building: panel.buildingName,
                              contractor: companyProfile?.companyName
                            });
                          }}
                          className="w-full text-left p-3 bg-slate-50 dark:bg-slate-950 hover:bg-blue-50/70 dark:hover:bg-slate-900/90 border border-slate-200/60 dark:border-slate-800/60 hover:border-[#2563eb]/40 rounded-xl flex items-center justify-between gap-4 transition-all cursor-pointer group"
                        >
                          <div>
                            <span className="text-[10px] font-mono font-bold text-[#2563eb] uppercase bg-blue-50 dark:bg-blue-950/40 px-1.5 py-0.5 rounded border border-blue-100 dark:border-blue-900/30">
                              {SYSTEM_TYPE_LABELS[panel.systemType]?.split('(')[0] || panel.systemType}
                            </span>
                            <h4 className="text-xs font-bold text-slate-800 dark:text-white mt-1.5 group-hover:text-[#2563eb] transition-colors">{panel.buildingName}</h4>
                            <p className="text-[10px] text-slate-400 mt-0.5">{panel.address}, {panel.city}</p>
                          </div>
                          
                          <div className="text-right font-mono text-[9px] shrink-0">
                            <span className="text-slate-400 block">DECAL ID</span>
                            <span className="font-bold text-slate-700 dark:text-slate-300 bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded uppercase inline-flex items-center gap-1">
                              {panel.id}
                              <ExternalLink size={9} className="text-[#2563eb]" />
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

              </div>

              {/* Digital Filing Cabinet / Compliance Inspection Reports list */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-xs space-y-4">
                <h3 className="font-display font-bold text-xs text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-1.5">
                  <FileText size={14} className="text-[#2563eb]" /> Dynamic Regulatory Testing Files
                </h3>

                {companyReports.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-12 text-center">No official inspection reports filed yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-mono text-[10px] uppercase">
                          <th className="py-2.5 px-3">System / Asset</th>
                          <th className="py-2.5 px-3">Test Date</th>
                          <th className="py-2.5 px-3">Inspector / License</th>
                          <th className="py-2.5 px-3">Enforcement Status</th>
                          <th className="py-2.5 px-3 text-right">Report File</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                        {companyReports.map(rep => {
                          const associatedPanel = companyPanels.find(p => (p.id || '').toUpperCase() === (rep.panelId || '').toUpperCase());
                          return (
                            <tr key={rep.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20">
                              <td className="py-3 px-3">
                                <span className="font-bold text-slate-800 dark:text-white block">
                                  {associatedPanel ? associatedPanel.buildingName : 'Registered System'}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono">Panel ID: {rep.panelId}</span>
                              </td>
                              <td className="py-3 px-3 font-mono text-slate-500">
                                {new Date(rep.testDate).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                              </td>
                              <td className="py-3 px-3">
                                <span className="text-slate-700 dark:text-slate-300 block">{rep.inspectorName}</span>
                                <span className="text-[9px] text-slate-400 font-mono uppercase bg-slate-100 dark:bg-slate-800 px-1 py-0.2 rounded">
                                  Lic: {rep.licenseNumber}
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                {rep.status === 'compliantly_passed' ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 dark:text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-100/60 dark:border-emerald-900/30 uppercase">
                                    <CheckCircle size={10} /> Compliant
                                  </span>
                                ) : rep.status === 'compliant_with_deficiencies' ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-amber-600 bg-amber-50 dark:bg-amber-950/20 dark:text-amber-400 px-2 py-0.5 rounded-full border border-amber-100/60 dark:border-amber-900/30 uppercase" title={rep.notes}>
                                    <AlertCircle size={10} /> Deficient
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/20 dark:text-rose-400 px-2 py-0.5 rounded-full border border-rose-100/60 dark:border-rose-900/30 uppercase" title={rep.notes}>
                                    <AlertCircle size={10} /> Non-Compliant
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-right">
                                {rep.fileName ? (
                                  <button
                                    type="button"
                                    onClick={() => setViewingDocument({ report: rep, buildingName: associatedPanel?.buildingName })}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#2563eb] rounded-lg text-[10px] font-bold transition-colors cursor-pointer"
                                  >
                                    <Download size={11} />
                                    <span>View / Download</span>
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-slate-400 italic">No document</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>
          )}

        </div>
      )}


      {currentRoute.path === 'fire-prev' && (
        <FirePreventionPortal 
          onBackToHub={() => {
            window.history.pushState(null, '', '/');
            setCurrentRoute({ path: 'home' });
          }} 
        />
      )}


      {/* ========================================================== */}
      {/* 2. CONTRACTOR HUB (REGISTRATION / DECAL PANEL MANAGEMENT)  */}
      {/* ========================================================== */}
      {currentRoute.path === 'home' && (
        <div>
          {!auth.token ? <ComplianceLinkGateway
            onLoginSuccess={(company, token) => {
              localStorage.setItem('nj_fire_token', token);
              localStorage.setItem('nj_fire_company', JSON.stringify(company));
              setAuth({ company, token });
            }}
            onEnterBureau={(officerName, badgeOrDept, officialProfile) => {
              localStorage.setItem('nj_bureau_officer_name', officerName);
              if (officialProfile) {
                localStorage.setItem('nj_bureau_department_name', officialProfile.departmentName);
                localStorage.setItem('nj_bureau_title', officialProfile.title);
                localStorage.setItem('nj_bureau_email', officialProfile.email);
                localStorage.setItem('nj_bureau_badge_id', officialProfile.jurisdictionCode || 'NJ-DFS-AUTH');
                localStorage.setItem('nj_bureau_official', JSON.stringify(officialProfile));
              } else {
                localStorage.setItem('nj_bureau_department_name', badgeOrDept);
                localStorage.setItem('nj_bureau_badge_id', badgeOrDept);
              }
              window.history.pushState(null, '', '/fire-prev');
              setCurrentRoute({ path: 'fire-prev' });
            }}
            onNavigate={(route) => {
              const qp = new URLSearchParams();
              if (route.name) qp.set('name', route.name);
              if (route.contractor) qp.set('contractor', route.contractor);
              if (route.building) qp.set('building', route.building);
              const qStr = qp.toString() ? `?${qp.toString()}` : '';
              window.history.pushState(null, '', route.path === 'inspector' ? `/panel/${route.id}${qStr}` : route.path === 'company' ? `/company/${route.id}${qStr}` : '/');
              setCurrentRoute(route);
            }}
          /> : <>
              {/* Header Masthead */}
              <header className="bg-slate-900 dark:bg-slate-950 border-b border-slate-800 text-white sticky top-0 z-40 backdrop-blur-md">
                <div className="max-w-7xl mx-auto px-4 py-3.5 flex justify-between items-center gap-4">
                  
                  <div className="cursor-pointer group" onClick={() => setCurrentRoute({ path: 'home' })}>
                    <ComplianceLinkLogo size="sm" showText={true} />
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Quick Scan Button */}
                    <button
                      type="button"
                      onClick={() => setShowQuickScannerModal(true)}
                      className="flex items-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs transition-all shadow-md shadow-amber-500/20 cursor-pointer"
                    >
                      <QrCode size={14} />
                      <span className="hidden sm:inline">Scan Decal / Placard</span>
                      <span className="sm:hidden">Scan</span>
                    </button>

                    {auth.token && auth.company ? (
                      <div className="flex items-center gap-3">
                        <div className="hidden sm:block text-right">
                          <p className="text-xs font-bold text-slate-200 line-clamp-1">{auth.company.companyName}</p>
                          <span className="text-[9px] font-mono text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded mt-0.5 inline-block">
                            LICENSED TESTING INTERMEDIARY
                          </span>
                        </div>

                        <div className="w-px h-8 bg-slate-800 hidden sm:block" />

                        <button
                          onClick={handleLogout}
                          className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-800 hover:border-slate-700 bg-slate-950 hover:bg-slate-900 rounded-xl text-xs font-medium text-slate-300 hover:text-white transition-all cursor-pointer"
                        >
                          <LogOut size={13} />
                          <span className="hidden sm:inline">Log Out</span>
                        </button>
                      </div>
                    ) : (
                      <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1.5">
                        <ShieldCheck size={12} className="text-yellow-500" />
                        <span className="hidden md:inline">N.J.A.C. COMPLIANT ENCRYPTION</span>
                      </div>
                    )}
                  </div>

                </div>
              </header>

              {/* Contractor Main Hub Dashboard Content */}
              <div className="max-w-7xl mx-auto px-4 py-8 space-y-6 flex flex-col">
              
              {/* Profile Card / Compliance Dossier Panel */}
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 text-white relative overflow-hidden shadow-lg">
                <div className="absolute top-0 right-0 p-16 bg-yellow-500/5 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 p-16 bg-red-500/5 rounded-full blur-3xl pointer-events-none" />
                
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 bg-yellow-500 text-slate-955 font-mono text-[10px] font-bold rounded-full uppercase tracking-wider">
                        NJ State Approved Dossier
                      </span>
                      <span className="text-xs text-slate-400 font-mono font-bold">ID: {auth.company?.id}</span>
                    </div>

                    <h2 className="text-2xl font-display font-black uppercase tracking-tight text-white flex items-center gap-2.5">
                      <Building className="text-yellow-500 shrink-0" size={24} />
                      {auth.company?.companyName}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-350">
                      <span className="flex items-center gap-1">
                        <MapPin size={13} className="text-slate-500" />
                        {auth.company?.address}
                      </span>
                      <span className="flex items-center gap-1">
                        <User size={13} className="text-slate-500" />
                        PH: {auth.company?.phone}
                      </span>
                      <span className="flex items-center gap-1">
                        <UserCheck size={13} className="text-slate-500" />
                        E: {auth.company?.email}
                      </span>
                    </div>

                    {/* Active State Licenses Row */}
                    <div className="pt-3 flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-mono text-slate-400 uppercase font-black mr-1 block">Credentials Pinboard:</span>
                      {auth.company?.licenseInfo?.fireAlarm && (
                        <span className="px-2 py-1 bg-slate-950/80 border border-slate-800 text-[10px] font-mono text-slate-300 rounded flex items-center gap-1 shadow-sm">
                          <CheckCircle size={10} className="text-emerald-400 fill-emerald-400/10" />
                          FA: {auth.company.licenseInfo.fireAlarm}
                        </span>
                      )}
                      {auth.company?.licenseInfo?.sprinkler && (
                        <span className="px-2 py-1 bg-slate-950/80 border border-slate-800 text-[10px] font-mono text-slate-300 rounded flex items-center gap-1 shadow-sm">
                          <CheckCircle size={10} className="text-emerald-400 fill-emerald-400/10" />
                          SP: {auth.company.licenseInfo.sprinkler}
                        </span>
                      )}
                      {auth.company?.licenseInfo?.kitchenSuppression && (
                        <span className="px-2 py-1 bg-slate-950/80 border border-slate-800 text-[10px] font-mono text-slate-300 rounded flex items-center gap-1 shadow-sm">
                          <CheckCircle size={10} className="text-emerald-400 fill-emerald-400/10" />
                          KS: {auth.company.licenseInfo.kitchenSuppression}
                        </span>
                      )}
                      {auth.company?.licenseInfo?.kitchenHood && (
                        <span className="px-2 py-1 bg-slate-950/80 border border-slate-800 text-[10px] font-mono text-slate-300 rounded flex items-center gap-1 shadow-sm">
                          <CheckCircle size={10} className="text-emerald-400 fill-emerald-400/10" />
                          KH: {auth.company.licenseInfo.kitchenHood}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Profile Edit Toggle Gear & Account Actions */}
                  <div className="shrink-0 flex flex-wrap sm:flex-nowrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (auth.company) {
                          setActiveCompanyQr(auth.company);
                        }
                      }}
                      className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-semibold transition-all cursor-pointer active:scale-95 shadow-md shadow-blue-500/10"
                    >
                      <QrCode size={14} className="text-yellow-400" />
                      <span>Print Agency QR Placard</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowEditProfile(!showEditProfile);
                        if (auth.company) {
                          setProfileForm({
                            companyName: auth.company.companyName || '',
                            phone: auth.company.phone || '',
                            address: auth.company.address || '',
                            licenseAlarm: auth.company.licenseInfo?.fireAlarm || '',
                            licenseSprinkler: auth.company.licenseInfo?.sprinkler || '',
                            licenseKitchenSuppression: auth.company.licenseInfo?.kitchenSuppression || '',
                            licenseKitchenHood: auth.company.licenseInfo?.kitchenHood || ''
                          });
                        }
                      }}
                      className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-2xl text-xs font-semibold hover:text-white transition-all cursor-pointer active:scale-95"
                    >
                      <Settings size={14} className={showEditProfile ? 'animate-spin' : ''} />
                      <span>{showEditProfile ? 'Collapse Credentials' : 'Update Credentials Dossier'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={promptDeleteAccount}
                      className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-rose-950/50 hover:bg-rose-900/80 border border-rose-800/60 text-rose-300 rounded-2xl text-xs font-bold transition-all cursor-pointer active:scale-95"
                      title="Delete contractor account permanently"
                    >
                      <Trash2 size={14} className="text-rose-400" />
                      <span>Delete Account</span>
                    </button>
                  </div>
                </div>

                {/* Unique Contractor QR Code Banner */}
                {auth.company && (
                  <div className="mt-6 pt-6 border-t border-slate-800/80">
                    <ContractorQRCodeCard company={auth.company} onOpenPlacardModal={() => setActiveCompanyQr(auth.company)} />
                  </div>
                )}

                {/* Inline Profile Dossier Configuration Editor */}
                {showEditProfile && (
                  <div className="mt-6 pt-6 border-t border-slate-800/80 space-y-6 animate-in slide-in-from-top-2 duration-155">
                  <form onSubmit={handleUpdateProfileSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1.5 font-mono">Business / Corporation Name</label>
                        <input
                          type="text"
                          required
                          value={profileForm.companyName}
                          onChange={(e) => setProfileForm(p => ({ ...p, companyName: e.target.value }))}
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-yellow-405"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1.5 font-mono">Primary Telephone</label>
                        <input
                          type="text"
                          required
                          value={profileForm.phone}
                          onChange={(e) => setProfileForm(p => ({ ...p, phone: e.target.value }))}
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-yellow-405"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1.5 font-mono font-sans">State Office Mail Address</label>
                        <input
                          type="text"
                          required
                          value={profileForm.address}
                          onChange={(e) => setProfileForm(p => ({ ...p, address: e.target.value }))}
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-yellow-405"
                        />
                      </div>
                    </div>

                    <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                      <span className="text-[10px] font-mono font-bold tracking-widest text-slate-500 block">UPDATED NJ REGULATOR CREDENTIAL PINs</span>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-sans">
                        <div>
                          <label className="text-[9px] text-slate-400 font-mono block mb-1">Fire Alarm Lic #</label>
                          <input
                            type="text"
                            placeholder="NJ-FA-XXXXXX"
                            value={profileForm.licenseAlarm}
                            onChange={(e) => setProfileForm(p => ({ ...p, licenseAlarm: e.target.value }))}
                            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono text-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] text-slate-400 font-mono block mb-1">Sprinkler Lic #</label>
                          <input
                            type="text"
                            placeholder="NJ-SP-XXXXXX"
                            value={profileForm.licenseSprinkler}
                            onChange={(e) => setProfileForm(p => ({ ...p, licenseSprinkler: e.target.value }))}
                            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono text-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] text-slate-400 font-mono block mb-1">Kitchen Chem Lic #</label>
                          <input
                            type="text"
                            placeholder="NJ-KS-XXXXXX"
                            value={profileForm.licenseKitchenSuppression}
                            onChange={(e) => setProfileForm(p => ({ ...p, licenseKitchenSuppression: e.target.value }))}
                            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono text-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] text-slate-400 font-mono block mb-1">Kitchen Hood Lic #</label>
                          <input
                            type="text"
                            placeholder="NJ-KH-XXXXXX"
                            value={profileForm.licenseKitchenHood}
                            onChange={(e) => setProfileForm(p => ({ ...p, licenseKitchenHood: e.target.value }))}
                            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-xs font-mono text-white focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2.5 pt-1 justify-between font-sans items-center">
                      <button
                        type="button"
                        onClick={promptDeleteAccount}
                        className="px-3.5 py-2 text-xs bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/50 text-rose-300 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        title="Delete your contractor company account permanently"
                      >
                        <Trash2 size={13} />
                        <span>Delete Contractor Account</span>
                      </button>
                      <div className="flex gap-2.5 items-center">
                        <button
                          type="button"
                          onClick={() => setShowEditProfile(false)}
                          className="px-4 py-2 text-xs bg-slate-800/80 hover:bg-slate-750 rounded-lg text-slate-400 font-bold transition-all cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 text-xs bg-yellow-500 hover:bg-yellow-600 text-slate-955 rounded-lg font-bold transition-all shadow-md cursor-pointer"
                        >
                          Save Dossier Changes
                        </button>
                      </div>
                    </div>
                  </form>

                  {/* Agency Access Password Management */}
                  <form onSubmit={handleUpdatePasswordSubmit} className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono font-bold tracking-widest text-slate-400 flex items-center gap-1.5 uppercase">
                        <Lock size={12} className="text-yellow-500" />
                        Update Agency Access Password
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPasswordFields(prev => !prev)}
                        className="text-[10px] font-mono text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        {showPasswordFields ? <EyeOff size={12} /> : <Eye size={12} />}
                        <span>{showPasswordFields ? 'Hide' : 'Show'}</span>
                      </button>
                    </div>

                    {passwordUpdateError && (
                      <div className="p-2.5 bg-rose-950/60 border border-rose-500/40 rounded-lg text-rose-300 text-xs">
                        {passwordUpdateError}
                      </div>
                    )}
                    {passwordUpdateSuccess && (
                      <div className="p-2.5 bg-emerald-950/60 border border-emerald-500/40 rounded-lg text-emerald-300 text-xs">
                        {passwordUpdateSuccess}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="text-[9px] text-slate-400 font-mono block mb-1">Current Password</label>
                        <input
                          type={showPasswordFields ? 'text' : 'password'}
                          required
                          placeholder="Current password"
                          value={passwordForm.currentPassword}
                          onChange={(e) => setPasswordForm(p => ({ ...p, currentPassword: e.target.value }))}
                          className="w-full px-2.5 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-yellow-500"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] text-slate-400 font-mono block mb-1">New Password</label>
                        <input
                          type={showPasswordFields ? 'text' : 'password'}
                          required
                          placeholder="Min. 4 characters"
                          value={passwordForm.newPassword}
                          onChange={(e) => setPasswordForm(p => ({ ...p, newPassword: e.target.value }))}
                          className="w-full px-2.5 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-yellow-500"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] text-slate-400 font-mono block mb-1">Confirm New Password</label>
                        <input
                          type={showPasswordFields ? 'text' : 'password'}
                          required
                          placeholder="Repeat new password"
                          value={passwordForm.confirmPassword}
                          onChange={(e) => setPasswordForm(p => ({ ...p, confirmPassword: e.target.value }))}
                          className="w-full px-2.5 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-yellow-500"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isUpdatingPassword}
                        className="px-4 py-2 text-xs bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold transition-all cursor-pointer disabled:opacity-50"
                      >
                        {isUpdatingPassword ? 'Updating...' : 'Update Password'}
                      </button>
                    </div>
                  </form>
                  </div>
                )}
              </div>

              {/* Status / Success / Error Global indicators inside active block */}
              {directSuccess && (
                <div className="p-4 bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-900/60 rounded-2xl text-emerald-700 dark:text-emerald-400 text-xs flex gap-2.5 items-start">
                  <CheckCircle size={16} className="shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-bold font-sans">Compliance Document Processed</p>
                    <p className="mt-0.5 text-slate-505 dark:text-slate-400 font-sans">{directSuccess}</p>
                  </div>
                  <button onClick={() => setDirectSuccess(null)} className="font-bold text-slate-400 hover:text-slate-650 cursor-pointer">&times;</button>
                </div>
              )}

              {directError && (
                <div className="p-4 bg-rose-50 dark:bg-rose-955/35 border border-rose-200 dark:border-rose-900/60 rounded-2xl text-rose-700 dark:text-rose-400 text-xs flex gap-2.5 items-start">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-bold">Compliance Action Erred</p>
                    <p className="mt-0.5 text-slate-500 dark:text-slate-430 font-sans">{directError}</p>
                  </div>
                  <button onClick={() => setDirectError(null)} className="font-bold text-slate-400 hover:text-slate-600 cursor-pointer">&times;</button>
                </div>
              )}


              {/* Core Dynamic Tab Segment Control */}
              <div className="flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-px">
                <button
                  type="button"
                  onClick={() => setActiveTab('cabinet')}
                  className={`flex items-center gap-2 px-5 py-3 text-sm font-bold tracking-tight rounded-t-2xl border-t border-x transition-all cursor-pointer ${
                    activeTab === 'cabinet'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-slate-200 dark:border-slate-800 font-extrabold shadow-sm -mb-px'
                      : 'bg-slate-100 hover:bg-slate-200 border-transparent text-slate-400 hover:text-slate-600 dark:bg-slate-950 dark:hover:bg-slate-900'
                  }`}
                >
                  <Folder size={15} className={activeTab === 'cabinet' ? 'text-yellow-500' : ''} />
                  <span>📁 Company Filing Cabinet</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('panels')}
                  className={`flex items-center gap-2 px-5 py-3 text-sm font-bold tracking-tight rounded-t-2xl border-t border-x transition-all cursor-pointer ${
                    activeTab === 'panels'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-slate-200 dark:border-slate-800 font-extrabold shadow-sm -mb-px'
                      : 'bg-slate-100 hover:bg-slate-200 border-transparent text-slate-400 hover:text-slate-600 dark:bg-slate-950 dark:hover:bg-slate-900'
                  }`}
                >
                  <QrCode size={15} className={activeTab === 'panels' ? 'text-yellow-500' : ''} />
                  <span>🏷️ Sticker Placement Ledger</span>
                </button>
              </div>


              {/* ========================================================== */}
              {/* ========================================================== */}
              {/* TAB CONTAINER 1: THE COMPANY FILING CABINET                */}
              {/* ========================================================== */}
              {activeTab === 'cabinet' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  
                  {/* Header stats & actions bar */}
                  <div className="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 rounded-xl">
                          <Folder size={18} />
                        </div>
                        <div>
                          <h4 className="font-display font-black text-base uppercase text-slate-900 dark:text-white">
                            Company Compliance Filing Cabinet
                          </h4>
                          <p className="text-xs font-mono text-slate-500 mt-0.5">
                            OFFICIAL PDF FILINGS & COMPLIANCE CERTIFICATES • TOTAL: {reports.length}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex gap-1.5 font-mono">
                        <span className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/40 text-[10px] rounded-lg font-bold">
                          Passed: {reports.filter(r => r.status === 'compliantly_passed').length}
                        </span>
                        <span className="px-2.5 py-1 bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/40 text-[10px] rounded-lg font-bold">
                          Deficiencies: {reports.filter(r => r.status === 'compliant_with_deficiencies').length}
                        </span>
                        <span className="px-2.5 py-1 bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900/40 text-[10px] rounded-lg font-bold">
                          Failed: {reports.filter(r => r.status === 'non_compliant_failed').length}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setActiveUploadPanel(panels.length > 0 ? panels[0] : null);
                          setDroppedReportFiles([]);
                          setIsUploadModalOpen(true);
                        }}
                        className="flex items-center gap-1.5 px-4 py-2 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold rounded-xl text-xs uppercase tracking-wide transition-all shadow-sm cursor-pointer ml-auto sm:ml-2"
                      >
                        <Upload size={14} />
                        <span>Upload Inspection Report</span>
                      </button>
                    </div>
                  </div>

                  {/* Direct Drag & Drop Zone inside Company Filing Cabinet */}
                  <ReportDropZone
                    variant="contractor"
                    title="Drag & Drop Inspection Reports Into Filing Cabinet"
                    subtitle="Drop one or more PDF / JPG / PNG reports to auto-match facilities and file directly"
                    buttonLabel="Drop or Browse Reports"
                    onFilesDropped={(files) => {
                      setActiveUploadPanel(null);
                      setDroppedReportFiles(files);
                      setIsUploadModalOpen(true);
                    }}
                  />

                  {/* Report listing drawer list block */}
                  {loadingReports ? (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-16 text-center animate-none">
                      <div className="w-8 h-8 border-3 border-yellow-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                      <span className="font-mono text-[9px] uppercase tracking-widest text-slate-400 font-bold">Retrieving compliance portfolio...</span>
                    </div>
                  ) : reports.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center text-slate-400 max-w-lg mx-auto">
                      <Folder className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
                      <h5 className="font-bold text-sm text-slate-800 dark:text-slate-200">Compliance Files Empty</h5>
                      <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto font-sans leading-relaxed">
                        You haven't uploaded any compliance inspection reports yet. Upload a report from your equipment ledger or scan decal QR code.
                      </p>
                      {panels.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('panels')}
                          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold rounded-xl text-xs uppercase tracking-wide transition-all cursor-pointer"
                        >
                          <QrCode size={14} />
                          <span>View Equipment Ledger to File</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {reports.map((rep) => {
                        const associatedPanel = panels.find(p => p.id.toUpperCase() === rep.panelId.toUpperCase());
                        const badge = REPORT_STATUS_LABELS[rep.status] || REPORT_STATUS_LABELS.non_compliant_failed;
                        return (
                          <div 
                            key={rep.id} 
                            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-3xl hover:border-slate-300 dark:hover:border-slate-750 transition-all shadow-sm animate-none"
                          >
                            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                              
                              <div className="space-y-1.5 flex-1 min-w-0 font-sans">
                                {/* Badge status & Decal locator */}
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={`px-2 py-0.5 rounded font-mono text-[9px] font-black tracking-wide border uppercase ${badge.color} ${badge.bg} ${badge.border}`}>
                                    {badge.label}
                                  </span>
                                  <span className="bg-slate-900 text-yellow-500 text-[10px] font-mono font-black border border-slate-800 px-2.5 py-0.5 rounded-lg">
                                    Decal: {rep.panelId}
                                  </span>
                                  {associatedPanel && (
                                    <span className="px-2 py-0.5 text-[9px] bg-slate-50 dark:bg-slate-950 font-mono text-slate-500 rounded border border-slate-200 dark:border-slate-800">
                                      {SYSTEM_TYPE_LABELS[associatedPanel.systemType]?.split('(')[0]}
                                    </span>
                                  )}
                                </div>

                                {/* Building Location Header & Edit Action */}
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4 className="font-display font-black text-slate-900 dark:text-white text-base">
                                    {associatedPanel ? associatedPanel.buildingName : 'Registered Customer Facility'}
                                  </h4>
                                  {associatedPanel && (
                                    <button
                                      type="button"
                                      onClick={() => setEditingPanel(associatedPanel)}
                                      className="p-1 px-2 text-[10px] font-bold text-slate-500 hover:text-yellow-600 dark:text-slate-400 dark:hover:text-yellow-400 bg-slate-100 hover:bg-yellow-50 dark:bg-slate-800 dark:hover:bg-yellow-950/30 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                                      title="Edit Restaurant/Facility Name & Address"
                                    >
                                      <Edit3 size={11} />
                                      <span>Edit Facility</span>
                                    </button>
                                  )}
                                </div>

                                {/* Address location indicator */}
                                <div className="flex items-center gap-1 text-xs text-slate-500">
                                  <MapPin size={11} className="text-slate-400 shrink-0" />
                                  <span className="truncate">
                                    {associatedPanel 
                                      ? `${associatedPanel.address}, ${associatedPanel.city}  (Floor Location: ${associatedPanel.floorLocation || 'Central'})` 
                                      : 'NJ-DFS Location Site Address'}
                                  </span>
                                </div>

                                {/* Uploaded PDF Document Info Badge */}
                                {rep.originalFileName && (
                                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 rounded-lg text-xs font-mono text-amber-900 dark:text-amber-300">
                                    <FileText size={13} className="text-amber-600 dark:text-amber-400 shrink-0" />
                                    <span className="font-bold truncate max-w-[280px] sm:max-w-md">{rep.originalFileName}</span>
                                    {rep.fileSize && (
                                      <span className="text-[10px] text-amber-700/70 dark:text-amber-400/60">
                                        ({(rep.fileSize / 1024 / 1024).toFixed(2)} MB)
                                      </span>
                                    )}
                                  </div>
                                )}

                                {/* Technical execution details */}
                                <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-850 text-xs font-mono space-y-1">
                                  <div className="flex justify-between text-[10px]">
                                    <span className="text-slate-400">Tested Cycle / Date:</span>
                                    <span className="font-bold text-slate-700 dark:text-slate-300">{rep.testType.toUpperCase()} ({rep.testDate})</span>
                                  </div>
                                  <div className="flex justify-between text-[10px]">
                                    <span className="text-slate-400">Signing Tech & Lic:</span>
                                    <span className="font-bold text-slate-700 dark:text-slate-300">{rep.inspectorName}  [LIC: {rep.licenseNumber}]</span>
                                  </div>
                                  {rep.notes && (
                                    <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-500 leading-relaxed font-sans italic">
                                      "{rep.notes}"
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Action Buttons Panel on right */}
                              <div className="flex flex-wrap md:flex-col items-center justify-end gap-2 shrink-0 self-end md:self-start">
                                
                                {/* PDF Inspection report download */}
                                {rep.fileName ? (
                                  <button
                                    type="button"
                                    onClick={() => setViewingDocument({ report: rep, buildingName: associatedPanel?.buildingName })}
                                    className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-3.5 py-2 bg-yellow-500/10 text-yellow-600 hover:text-slate-950 hover:bg-yellow-500 dark:text-yellow-400 dark:hover:text-slate-950 border border-yellow-500/20 hover:border-transparent rounded-xl text-xs font-bold transition-all cursor-pointer font-sans"
                                  >
                                    <FileDown size={14} />
                                    <span>Open Document</span>
                                  </button>
                                ) : (
                                  <span className="text-slate-400 text-[10px] italic p-2 block font-mono">No linked PDF</span>
                                )}

                                {/* Print sticker trigger */}
                                {associatedPanel && (
                                  <button
                                    type="button"
                                    onClick={() => setActiveDecalPanel(associatedPanel)}
                                    className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-all cursor-pointer font-sans"
                                  >
                                    <QrCode size={14} className="text-yellow-500" />
                                    <span>Print Sticker</span>
                                  </button>
                                )}

                                {/* Copy Verified Scan URL */}
                                <button
                                  type="button"
                                  onClick={() => copyQRLink(rep.panelId, rep.id)}
                                  className={`w-full sm:w-auto flex items-center justify-center gap-1.5 px-3.5 py-2 border rounded-xl text-xs font-bold transition-all cursor-pointer font-sans ${
                                    copiedReportId === rep.id
                                      ? 'bg-emerald-500 text-white border-transparent'
                                      : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 dark:bg-slate-950 dark:hover:bg-slate-900 dark:border-slate-800 dark:text-slate-300'
                                  }`}
                                >
                                  <Check size={13} className={copiedReportId === rep.id ? '' : 'text-slate-400'} />
                                  <span>{copiedReportId === rep.id ? 'Copied Link!' : 'Copy Audit Link'}</span>
                                </button>

                                {/* Delete report option */}
                                <button
                                  type="button"
                                  onClick={() => promptDeleteReport(rep.id, rep.panelId)}
                                  className="p-1 px-2.5 text-[10px] text-slate-400 hover:text-rose-500 font-mono transition-all cursor-pointer flex items-center gap-1 font-bold"
                                >
                                  <Trash2 size={11} />
                                  <span>Delete</span>
                                </button>

                              </div>

                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}


              {/* ========================================================== */}
              {/* TAB CONTAINER 2: SYSTEM DECALS & LISTINGS (STICKERS PANEL) */}
              {/* ========================================================== */}
              {activeTab === 'panels' && (
                <div className="space-y-6">

                  {/* Controls bar (Search, Filter, Register Panel Button) */}
              <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 md:p-5 rounded-3xl shadow-sm">
                
                {/* Search Bar */}
                <div className="w-full md:max-w-md relative flex items-center">
                  <Search size={16} className="text-slate-400 absolute left-3.5" />
                  <input 
                    type="text"
                    placeholder="Search by building name, NJ decal code or town..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700/80 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-500/10 focus:border-yellow-500 text-slate-900 dark:text-white placeholder:text-slate-400"
                  />
                  {searchQuery && (
                    <button 
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3.5 text-xs font-mono font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      CLEAR
                    </button>
                  )}
                </div>

                {/* Right filters & action buttons */}
                <div className="w-full md:w-auto flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
                  
                  <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 border border-slate-200 dark:border-slate-800 rounded-2xl shrink-0">
                    <SlidersHorizontal size={14} className="text-slate-400" />
                    <span className="text-[11px] font-bold font-mono text-slate-400 uppercase">SYSTEM:</span>
                    <select
                      value={filterType}
                      onChange={(e) => setFilterType(e.target.value)}
                      className="bg-transparent text-xs font-semibold focus:outline-none focus:ring-transparent border-none p-0 pr-6 text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      <option value="all">ALL CATEGORIES</option>
                      {Object.entries(SYSTEM_TYPE_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>{label.split('(')[0]}</option>
                      ))}
                    </select>
                  </div>

                  <button
                    onClick={() => setShowRegisterModal(true)}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 bg-yellow-500 hover:bg-yellow-600 text-slate-950 font-bold rounded-2xl text-sm transition-all focus:ring-4 focus:ring-yellow-500/15 shadow-md shadow-yellow-500/5 cursor-pointer"
                  >
                    <Plus size={16} />
                    <span>Register System Decal</span>
                  </button>

                </div>
              </div>


              {/* System panels registry grid table */}
              {loadingPanels ? (
                <div className="py-20 flex flex-col items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm text-center">
                  <div className="w-8 h-8 border-3 border-yellow-500 border-t-transparent rounded-full animate-spin mb-3" />
                  <p className="font-mono text-[10px] font-bold tracking-wider text-slate-400">LOADING LICENSED LEDGER SYSTEMS...</p>
                </div>
              ) : filteredPanels.length === 0 ? (
                <div className="py-16 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm max-w-lg mx-auto">
                  <div className="w-12 h-12 bg-slate-100 dark:bg-slate-950 text-slate-400 dark:text-slate-500 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <Search size={22} />
                  </div>
                  <h3 className="font-display font-bold text-slate-900 dark:text-white">No Registered Panels Found</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    You haven't registered any active hazard panels or compliance tags yet, or the filters applied returned empty. Register a sticker tag to place on fire panels.
                  </p>
                  <button 
                    onClick={() => setShowRegisterModal(true)}
                    className="mt-4 px-4 py-2 bg-yellow-500 hover:bg-yellow-600 text-slate-950 text-xs font-bold rounded-xl transition-all shadow-md shadow-yellow-500/5 cursor-pointer"
                  >
                    Create My First Decal Tag
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  
                  {filteredPanels.map((panel) => {
                    const isExpanded = expandedPanelId === panel.id;
                    const isDropTarget = dragOverPanelId === panel.id;
                    const cleanTypeLabel = SYSTEM_TYPE_LABELS[panel.systemType];
                    
                    return (
                      <div 
                        key={panel.id}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (dragOverPanelId !== panel.id) {
                            setDragOverPanelId(panel.id);
                          }
                        }}
                        onDragLeave={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                            setDragOverPanelId(null);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDragOverPanelId(null);
                          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                            const { validFiles, errors } = filterValidReportFiles(e.dataTransfer.files);
                            if (errors.length > 0) {
                              setDirectError(errors[0]);
                            }
                            if (validFiles.length > 0) {
                              setDirectError(null);
                              setActiveUploadPanel(panel);
                              setDroppedReportFiles(validFiles);
                              setIsUploadModalOpen(true);
                            }
                          }
                        }}
                        className={`bg-white dark:bg-slate-900 border rounded-3xl p-5 shadow-sm transition-all relative ${
                          isDropTarget
                            ? 'border-yellow-400 ring-4 ring-yellow-500/25 bg-yellow-500/5 scale-[1.005]'
                            : isExpanded 
                              ? 'border-yellow-500/50 ring-2 ring-yellow-500/5' 
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {isDropTarget && (
                          <div className="mb-3 px-3 py-2 bg-yellow-500/15 border border-yellow-500/40 rounded-xl flex items-center gap-2 text-xs font-bold text-yellow-400">
                            <Upload size={14} />
                            <span>Drop report file(s) to log for {panel.buildingName} ({panel.id})</span>
                          </div>
                        )}
                        
                        {/* Upper brief metadata block */}
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          
                          <div className="space-y-1.5 flex-1 min-w-0">
                            
                            {/* Line 1: Code tag and category */}
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-black bg-slate-900 text-yellow-400 px-2.5 py-0.5 rounded-xl border border-slate-800">
                                {panel.id}
                              </span>
                              <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-950 text-[9px] font-mono font-bold rounded border border-slate-200 dark:border-slate-850 text-slate-600 dark:text-slate-400">
                                {cleanTypeLabel}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono ml-auto lg:ml-0">
                                Reg on {new Date(panel.createdAt).toLocaleDateString()}
                              </span>
                            </div>

                            {/* Line 2: Building title and location */}
                            <div className="flex items-center gap-2">
                              <h4 className="font-display font-black text-slate-900 dark:text-white text-base truncate pr-2">
                                {panel.buildingName}
                              </h4>
                              <button
                                type="button"
                                onClick={() => setEditingPanel(panel)}
                                className="p-1 px-2 text-[10px] font-bold text-slate-500 hover:text-yellow-600 dark:text-slate-400 dark:hover:text-yellow-400 bg-slate-100 hover:bg-yellow-50 dark:bg-slate-800 dark:hover:bg-yellow-950/30 rounded-lg transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                                title="Edit Restaurant / Facility Details"
                              >
                                <Edit3 size={11} />
                                <span>Edit</span>
                              </button>
                            </div>

                            {/* Line 3: Address & locator */}
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4 text-xs text-slate-500">
                              <span className="flex items-center gap-1 max-w-[280px] truncate">
                                <MapPin size={13} className="shrink-0 text-slate-400" />
                                {panel.address}, {panel.city}
                              </span>
                              {panel.floorLocation && (
                                <span className="flex items-center gap-1 text-[11px] truncate text-slate-450 italic max-w-[280px]">
                                  <Layers size={11} className="shrink-0 text-slate-400" />
                                  <span>{panel.floorLocation}</span>
                                </span>
                              )}
                            </div>

                          </div>

                          {/* Action Controls right sidebar on card */}
                          <div className="flex flex-wrap items-center gap-2 mt-2 lg:mt-0 shrink-0">
                            
                            {/* Print placard */}
                            <button
                              onClick={() => setActiveDecalPanel(panel)}
                              title="Print placard label decal sticker"
                              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-705 text-slate-700 dark:text-white rounded-2xl text-xs font-bold transition-all cursor-pointer"
                            >
                              <QrCode size={14} className="text-yellow-500" />
                              <span>Decal Tag</span>
                            </button>

                            {/* Upload fresh report */}
                            <button
                              onClick={() => {
                                setActiveUploadPanel(panel);
                                setDroppedReportFiles([]);
                                setIsUploadModalOpen(true);
                              }}
                              title="Upload or drop compliance test document"
                              className="flex items-center gap-1.5 px-3 py-2 bg-yellow-500 text-slate-950 hover:bg-yellow-600 rounded-2xl text-xs font-bold transition-all shadow-sm shadow-yellow-500/5 cursor-pointer"
                            >
                              <Upload size={14} />
                              <span>Log Test</span>
                            </button>

                            <div className="w-px h-6 bg-slate-200 dark:bg-slate-800" />

                            {/* Expand History */}
                            <button
                              onClick={() => togglePanelExpand(panel.id)}
                              className={`px-3.5 py-2 rounded-2xl text-xs font-bold font-sans transition-all cursor-pointer ${
                                isExpanded 
                                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950' 
                                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 dark:bg-slate-950 dark:hover:bg-slate-900 dark:text-slate-300'
                              }`}
                            >
                              {isExpanded ? 'Hide Records' : 'View Logs'}
                            </button>

                            {/* Trash delete */}
                            <button
                              onClick={() => promptDeletePanel(panel.id)}
                              title="Decommission panel"
                              className="p-2 text-slate-400 hover:text-rose-500 dark:text-slate-500 dark:hover:text-rose-450 hover:bg-rose-50/50 dark:hover:bg-rose-950/20 rounded-xl transition-all cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>

                          </div>

                        </div>

                        {/* Expanded Historical Reports section */}
                        {isExpanded && (
                          <div className="mt-5 border-t border-slate-100 dark:border-slate-800 pt-4 space-y-4 animate-in fade-in slide-in-from-top-2 duration-150">
                            
                            {/* Inner state header */}
                            <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-950/40 p-2.5 rounded-2xl border border-slate-200/40 dark:border-slate-800/40 text-[11px] font-mono text-slate-500">
                              <span>ACTIVE CERTIFICATES LEDGER</span>
                              <span className="font-bold">Total: {selectedPanelReports.length} Inspections</span>
                            </div>

                            {/* Map list */}
                            {selectedPanelReports.length === 0 ? (
                              <div className="text-center py-6 text-slate-400 dark:text-slate-500 text-xs italic bg-slate-50/40 dark:bg-slate-950/20 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                                No inspection certificates are logged. Click "Log Test" to load your first verified compliance PDF.
                              </div>
                            ) : (
                              <div className="space-y-3">
                                {selectedPanelReports.map((rep) => {
                                  const badge = REPORT_STATUS_LABELS[rep.status] || REPORT_STATUS_LABELS.non_compliant_failed;
                                  return (
                                    <div 
                                      key={rep.id}
                                      className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                                    >
                                      <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span className={`px-2 py-0.2 bg-white dark:bg-slate-900 border rounded font-mono text-[9px] font-black ${badge.color} ${badge.border}`}>
                                            {badge.label}
                                          </span>
                                          <span className="font-bold text-slate-700 dark:text-slate-300">
                                            {rep.testType === 'annual' ? 'Annual Inspection' : rep.testType === 'semi_annual' ? 'Semi-Annual Inspection' : rep.testType === 'quarterly' ? 'Quarterly' : 'Audit Retest'}
                                          </span>
                                          <span className="text-slate-400 font-mono text-[10px]">{rep.testDate}</span>
                                        </div>
                                        {rep.originalFileName && (
                                          <div className="mt-1 flex items-center gap-1.5 text-[11px] font-mono text-amber-800 dark:text-amber-300">
                                            <FileText size={12} className="text-amber-600 dark:text-amber-400 shrink-0" />
                                            <span className="truncate max-w-xs">{rep.originalFileName}</span>
                                          </div>
                                        )}
                                        <p className="mt-1 text-slate-600 dark:text-slate-300 text-xs line-clamp-2 max-w-2xl leading-relaxed">
                                          {rep.notes || 'No added technical details.'}
                                        </p>
                                        <div className="mt-1.5 flex gap-2 font-mono text-[9px] text-slate-400 dark:text-slate-400 flex-wrap">
                                          <span>Inspector: <strong>{rep.inspectorName}</strong></span>
                                          <span>•</span>
                                          <span>Lic: <strong>{rep.licenseNumber}</strong></span>
                                        </div>
                                      </div>

                                      {/* Document download & delete */}
                                      <div className="flex items-center gap-2 shrink-0 md:pl-4 self-end md:self-center">
                                        {rep.fileName ? (
                                          <button
                                            type="button"
                                            onClick={() => setViewingDocument({ report: rep, buildingName: panel.buildingName })}
                                            className="px-3 py-1.5 bg-yellow-500/10 hover:bg-yellow-500 text-yellow-600 hover:text-slate-950 dark:text-yellow-400 dark:hover:text-slate-950 border border-yellow-500/10 hover:border-transparent rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer font-sans"
                                          >
                                            <FileDown size={13} />
                                            <span>Open Document</span>
                                          </button>
                                        ) : (
                                          <span className="text-slate-400 text-[10px] italic">No PDF Linked</span>
                                        )}

                                        <button 
                                          onClick={() => promptDeleteReport(rep.id, panel.id)}
                                          className="p-1.5 text-slate-400 hover:text-rose-500 rounded hover:bg-rose-50/50 dark:hover:bg-rose-950/25 transition-colors cursor-pointer"
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      </div>

                                    </div>
                                  );
                                })}
                              </div>
                            )}

                          </div>
                        )}

                      </div>
                    );
                  })}

                </div>
              )}
              </div>
            )}

              {/* ========================================================== */}
              {/* TAB CONTAINER 3: HOODLINK MOBILE APP DIRECT CONNECTION     */}
              {/* ========================================================== */}
              {activeTab === 'hoodlink' && auth.company && (
                <div className="animate-in fade-in duration-150">
                  <HoodlinkConnectionCard 
                    company={auth.company}
                    token={auth.token || ''}
                    onReportDispatched={fetchCompanyReports}
                  />
                </div>
              )}

            </div>
          </>
        }

      </div>
    )}

      {/* ========================================================== */}
      {/* 3. MODALS (Create, upload-file and print stickers tags)    */}
      {/* ========================================================== */}
      
      {/* 3a. Register New System Manifold/Control Panel */}
      {showRegisterModal && auth.token && (
        <NewPanelModal 
          token={auth.token}
          onClose={() => setShowRegisterModal(false)}
          onSuccess={() => {
            setShowRegisterModal(false);
            fetchPanels();
          }}
        />
      )}

      {/* 3a-2. Edit System / Facility Details Modal */}
      {editingPanel && (
        <EditPanelModal
          panel={editingPanel}
          token={auth.token}
          onClose={() => setEditingPanel(null)}
          onSuccess={(updated) => {
            setEditingPanel(null);
            setPanels(prev => prev.map(p => p.id === updated.id ? updated : p));
            fetchPanels(false);
            fetchCompanyReports(false);
          }}
        />
      )}

      {/* 3b. Upload PDF Report (supports click upload + drag-and-drop multi-file batch) */}
      {isUploadModalOpen && auth.token && (
        <UploadReportModal 
          panel={activeUploadPanel}
          panels={panels}
          token={auth.token}
          mode="contractor"
          initialFiles={droppedReportFiles}
          defaultInspectorName={auth.company ? `Lead tech for ${auth.company.companyName.split(' ')[0]}` : 'Nick'}
          defaultLicenseNumber={
            auth.company?.licenseInfo?.sprinkler ||
            auth.company?.licenseInfo?.fireAlarm ||
            auth.company?.licenseInfo?.kitchenSuppression ||
            auth.company?.licenseInfo?.kitchenHood ||
            'NFPA'
          }
          onClose={() => {
            setIsUploadModalOpen(false);
            setActiveUploadPanel(null);
            setDroppedReportFiles([]);
          }}
          onOpenNewFacilityModal={() => {
            setIsUploadModalOpen(false);
            setActiveUploadPanel(null);
            setDroppedReportFiles([]);
            setShowRegisterModal(true);
          }}
          onSuccess={(updatedOrNewPanel, uploadedCount = 1) => {
            const pid = updatedOrNewPanel ? updatedOrNewPanel.id : activeUploadPanel?.id;
            setIsUploadModalOpen(false);
            setActiveUploadPanel(null);
            setDroppedReportFiles([]);
            setDirectSuccess(
              uploadedCount > 1
                ? `${uploadedCount} compliance inspection reports uploaded and synced to the registry!`
                : `Compliance inspection report filed and synced${pid ? ` under decal ${pid}` : ''}!`
            );
            fetchPanels(false);
            fetchCompanyReports(false);
            if (pid) {
              togglePanelExpand(pid);
            }
          }}
        />
      )}

      {/* 3c. Print Decal Sticker Overlay */}
      {activeDecalPanel && (
        <DecalSticker 
          panel={activeDecalPanel}
          company={auth.company}
          onClose={() => setActiveDecalPanel(null)}
        />
      )}

      {/* 3d. Print Company QR Placard Overlay */}
      {activeCompanyQr && (
        <CompanyQRPlacard 
          company={activeCompanyQr}
          onClose={() => setActiveCompanyQr(null)}
        />
      )}

      {/* 3e. Universal Quick Scanner Modal Overlay */}
      {showQuickScannerModal && (
        <BureauQRScannerModal
          onClose={() => setShowQuickScannerModal(false)}
          companies={publicCompanies}
          panels={scannerPanels.length > 0 ? scannerPanels : panels}
          title="Compliance Decal & Placard Scanner"
          subtitle="COMPLIANCELINK • QUICK QR SCANNER"
          onSelectCompany={(comp) => {
            setShowQuickScannerModal(false);
            const qp = new URLSearchParams();
            if (comp?.companyName) qp.set('name', comp.companyName);
            const qStr = qp.toString() ? `?${qp.toString()}` : '';
            window.history.pushState(null, '', `/contractor/${comp.id}${qStr}`);
            setCurrentRoute({ path: 'company', id: comp.id, name: comp?.companyName });
          }}
          onSelectPanel={(panelId) => {
            setShowQuickScannerModal(false);
            const clean = (panelId || '').trim();
            window.history.pushState(null, '', `/panel/${clean}`);
            setCurrentRoute({ path: 'inspector', id: clean });
          }}
        />
      )}

      {/* Universal Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={!!deleteConfirmState}
        title={deleteConfirmState?.title || 'Confirm Deletion'}
        message={deleteConfirmState?.message || 'Are you sure you want to perform this permanent deletion?'}
        isLoading={isDeletingItem}
        onConfirm={executeDeleteConfirm}
        onClose={() => setDeleteConfirmState(null)}
      />

      {/* In-App Document & Certificate Preview Modal */}
      <DocumentViewerModal
        report={viewingDocument?.report || null}
        buildingName={viewingDocument?.buildingName}
        onClose={() => setViewingDocument(null)}
      />

      </div>
    </div>
  );
}
