import { useState, useEffect, FormEvent } from 'react';
import { 
  Building, 
  Search, 
  FileText, 
  Download, 
  CheckCircle, 
  AlertTriangle, 
  AlertCircle, 
  ArrowLeft, 
  RefreshCw, 
  ShieldCheck, 
  Calendar, 
  Clock, 
  X, 
  Mail, 
  Phone, 
  MapPin, 
  Award, 
  ExternalLink,
  ChevronRight,
  Info,
  Layers,
  FileDown,
  QrCode,
  Trash2,
  Plus,
  UserPlus,
  Check,
  Copy,
  Link,
  Settings,
  Lock,
  Upload,
  KeyRound,
  Eye,
  EyeOff
} from 'lucide-react';
import CompanyQRPlacard from './CompanyQRPlacard';
import ContractorQRCodeCard from './ContractorQRCodeCard';
import ConfirmDeleteModal from './ConfirmDeleteModal';
import BureauQRScannerModal from './BureauQRScannerModal';
import ReportDropZone from './ReportDropZone';
import UploadReportModal from './UploadReportModal';
import DocumentViewerModal from './DocumentViewerModal';
import { filterValidReportFiles } from '../utils/reportDropHelper';
import { AlarmPanelActive, InspectionReport, SystemType, TestType, ReportStatus, SYSTEM_TYPE_LABELS, REPORT_STATUS_LABELS, TEST_TYPE_LABELS } from '../types';

interface FirePreventionPortalProps {
  onBackToHub: () => void;
}

export default function FirePreventionPortal({ onBackToHub }: FirePreventionPortalProps) {
  // Data State loaded from full-stack API
  const [panels, setPanels] = useState<AlarmPanelActive[]>([]);
  const [reports, setReports] = useState<InspectionReport[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Bureau viewing company state
  const [viewingCompany, setViewingCompany] = useState<any | null>(null);
  const [activeCompanyQr, setActiveCompanyQr] = useState<any | null>(null);
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [viewingDocument, setViewingDocument] = useState<{ report: InspectionReport; buildingName?: string } | null>(null);

  // Bureau drag-and-drop report upload state
  const [showBureauUploadModal, setShowBureauUploadModal] = useState(false);
  const [bureauDroppedFiles, setBureauDroppedFiles] = useState<File[]>([]);
  const [bureauUploadTargetCompany, setBureauUploadTargetCompany] = useState<any | null>(null);
  const [bureauUploadTargetPanel, setBureauUploadTargetPanel] = useState<AlarmPanelActive | null>(null);
  const [dragOverCompanyId, setDragOverCompanyId] = useState<string | null>(null);
  const [dragOverSystemId, setDragOverSystemId] = useState<string | null>(null);
  const [bureauUploadToast, setBureauUploadToast] = useState<string | null>(null);
  const [bureauDropError, setBureauDropError] = useState<string | null>(null);
  
  // Deletion modal state
  const [deleteTargetCompany, setDeleteTargetCompany] = useState<{ id: string; name: string } | null>(null);
  const [isDeletingCompany, setIsDeletingCompany] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Contractor agency password reset modal state
  const [resetPasswordCompany, setResetPasswordCompany] = useState<any | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [resetPasswordError, setResetPasswordError] = useState<string | null>(null);
  const [resetPasswordSuccess, setResetPasswordSuccess] = useState<string | null>(null);

  // Add Contractor modal state
  const [showAddContractorModal, setShowAddContractorModal] = useState(false);
  const [isSubmittingContractor, setIsSubmittingContractor] = useState(false);
  const [addContractorError, setAddContractorError] = useState<string | null>(null);
  const [addContractorSuccess, setAddContractorSuccess] = useState<string | null>(null);
  const [addContractorForm, setAddContractorForm] = useState({
    companyName: '',
    email: '',
    password: 'password123',
    phone: '',
    address: '',
    licenseAlarm: '',
    licenseSprinkler: '',
    licenseKitchenSuppression: '',
    licenseKitchenHood: ''
  });

  // Official identity & Admin Email state
  const [officerName, setOfficerName] = useState(() => {
    return localStorage.getItem('nj_bureau_officer_name') || 'Chief Frank Stafford';
  });
  const [departmentName, setDepartmentName] = useState(() => {
    return localStorage.getItem('nj_bureau_department_name') || 'Stafford Township Bureau of Fire Prevention';
  });
  const [officerTitle, setOfficerTitle] = useState(() => {
    return localStorage.getItem('nj_bureau_title') || 'Fire Official';
  });
  const [jurisdictionCode, setJurisdictionCode] = useState(() => {
    return localStorage.getItem('nj_bureau_badge_id') || 'NJ-DFS-1530';
  });
  const [adminEmail, setAdminEmail] = useState(() => {
    return localStorage.getItem('nj_bureau_admin_email') || 'staffordfire260@gmail.com';
  });
  const [adminPhone, setAdminPhone] = useState(() => {
    return localStorage.getItem('nj_bureau_phone') || '(609) 597-1000';
  });

  // Admin Profile Modal state
  const [showAdminProfileModal, setShowAdminProfileModal] = useState(false);
  const [isSavingAdminProfile, setIsSavingAdminProfile] = useState(false);
  const [adminProfileSuccess, setAdminProfileSuccess] = useState<string | null>(null);
  const [adminProfileError, setAdminProfileError] = useState<string | null>(null);
  const [adminForm, setAdminForm] = useState({
    adminEmail: 'staffordfire260@gmail.com',
    officerName: 'Chief Frank Stafford',
    departmentName: 'Stafford Township Bureau of Fire Prevention',
    officerTitle: 'Fire Official',
    jurisdictionCode: 'NJ-DFS-1530',
    phone: '(609) 597-1000'
  });

  // Admin Password change state
  const [adminTab, setAdminTab] = useState<'profile' | 'password'>('profile');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Search and filter states for inside the company page
  const [copiedCompanyId, setCopiedCompanyId] = useState<string | null>(null);
  const [companySearchQuery, setCompanySearchQuery] = useState('');

  const handleCopyCompanyPageLink = (companyId: string) => {
    const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'https://compliance-link.nj.gov';
    const fullLink = `${origin}/company/${encodeURIComponent(companyId)}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(fullLink);
    }
    setCopiedCompanyId(companyId);
    setTimeout(() => {
      setCopiedCompanyId(null);
    }, 2500);
  };
  const [companySystemFilter, setCompanySystemFilter] = useState('all');
  const [companyActiveTab, setCompanyActiveTab] = useState<'panels' | 'reports'>('panels');
  const [selectedPanel, setSelectedPanel] = useState<AlarmPanelActive | null>(null);

  // Load All Portal Data
  const fetchData = async (isInitial = false) => {
    if (isInitial && panels.length === 0 && reports.length === 0) {
      setLoading(true);
    }
    try {
      const [panelsRes, reportsRes, companiesRes] = await Promise.all([
        fetch('/api/fire-prev/panels'),
        fetch('/api/fire-prev/reports'),
        fetch('/api/public/companies')
      ]);
      if (panelsRes.ok && reportsRes.ok) {
        const panelsData = await panelsRes.json();
        const reportsData = await reportsRes.json();
        setPanels(panelsData.panels || []);
        setReports(reportsData.reports || []);
      }
      if (companiesRes && companiesRes.ok) {
        const companiesData = await companiesRes.json();
        setCompanies(companiesData.companies || []);
      }
    } catch (e) {
      console.error('Failed to reload Fire Prevention Portal dataset:', e);
    } finally {
      if (isInitial) {
        setLoading(false);
      }
    }
  };

  const fetchBureauProfile = async () => {
    try {
      const res = await fetch('/api/bureau/profile');
      if (res.ok) {
        const data = await res.json();
        if (data.official) {
          const off = data.official;
          if (off.email) {
            setAdminEmail(off.email);
            localStorage.setItem('nj_bureau_admin_email', off.email);
          }
          if (off.officerName) {
            setOfficerName(off.officerName);
            localStorage.setItem('nj_bureau_officer_name', off.officerName);
          }
          if (off.departmentName) {
            setDepartmentName(off.departmentName);
            localStorage.setItem('nj_bureau_department_name', off.departmentName);
          }
          if (off.title) {
            setOfficerTitle(off.title);
            localStorage.setItem('nj_bureau_title', off.title);
          }
          if (off.jurisdictionCode) {
            setJurisdictionCode(off.jurisdictionCode);
            localStorage.setItem('nj_bureau_badge_id', off.jurisdictionCode);
          }
          if (off.phone) {
            setAdminPhone(off.phone);
            localStorage.setItem('nj_bureau_phone', off.phone);
          }
          setAdminForm({
            adminEmail: off.email || 'staffordfire260@gmail.com',
            officerName: off.officerName || 'Chief Frank Stafford',
            departmentName: off.departmentName || 'Stafford Township Bureau of Fire Prevention',
            officerTitle: off.title || 'Fire Official',
            jurisdictionCode: off.jurisdictionCode || 'NJ-DFS-1530',
            phone: off.phone || '(609) 597-1000'
          });
        }
      }
    } catch (e) {
      console.warn('Could not load bureau profile from server, using local cache:', e);
    }
  };

  const handleSaveAdminProfile = async (e: FormEvent) => {
    e.preventDefault();
    setIsSavingAdminProfile(true);
    setAdminProfileError(null);
    setAdminProfileSuccess(null);

    const cleanEmail = adminForm.adminEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setAdminProfileError('Please enter a valid administrative contact email address.');
      setIsSavingAdminProfile(false);
      return;
    }

    try {
      const res = await fetch('/api/bureau/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          officerName: adminForm.officerName.trim(),
          departmentName: adminForm.departmentName.trim(),
          title: adminForm.officerTitle.trim(),
          jurisdictionCode: adminForm.jurisdictionCode.trim(),
          phone: adminForm.phone.trim()
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save admin profile.');
      }

      setAdminEmail(cleanEmail);
      localStorage.setItem('nj_bureau_admin_email', cleanEmail);
      setOfficerName(adminForm.officerName.trim());
      localStorage.setItem('nj_bureau_officer_name', adminForm.officerName.trim());
      setDepartmentName(adminForm.departmentName.trim());
      localStorage.setItem('nj_bureau_department_name', adminForm.departmentName.trim());
      setOfficerTitle(adminForm.officerTitle.trim());
      localStorage.setItem('nj_bureau_title', adminForm.officerTitle.trim());
      setJurisdictionCode(adminForm.jurisdictionCode.trim());
      localStorage.setItem('nj_bureau_badge_id', adminForm.jurisdictionCode.trim());
      setAdminPhone(adminForm.phone.trim());
      localStorage.setItem('nj_bureau_phone', adminForm.phone.trim());

      setAdminProfileSuccess('Official administrative email & bureau profile saved and synced to cloud registry!');
      setTimeout(() => {
        setShowAdminProfileModal(false);
        setAdminProfileSuccess(null);
      }, 1400);
    } catch (err: any) {
      setAdminProfileError(err.message || 'Error updating administrative profile.');
    } finally {
      setIsSavingAdminProfile(false);
    }
  };

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    const pwd = newAdminPassword.trim();
    if (!pwd || pwd.length < 6) {
      setPasswordError('Password must be at least 6 characters long.');
      return;
    }
    if (pwd !== confirmAdminPassword.trim()) {
      setPasswordError('Passwords do not match. Please verify.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const res = await fetch('/api/bureau/password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: adminEmail,
          newPassword: pwd
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update administrative password.');
      }
      setPasswordSuccess('Security password updated successfully! You can now use this password to sign into the AHJ Bureau Portal.');
      setNewAdminPassword('');
      setConfirmAdminPassword('');
    } catch (err: any) {
      setPasswordError(err.message || 'Error updating password.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  useEffect(() => {
    fetchData(true);
    fetchBureauProfile();
    const interval = setInterval(() => fetchData(false), 10000);
    return () => clearInterval(interval);
  }, []);

  const promptDeleteCompany = (companyId: string, companyName: string) => {
    setDeleteError(null);
    setDeleteTargetCompany({ id: companyId, name: companyName });
  };

  const executeDeleteCompany = async () => {
    if (!deleteTargetCompany) return;
    setIsDeletingCompany(true);
    setDeleteError(null);

    try {
      const res = await fetch(`/api/companies/${deleteTargetCompany.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const deletedId = deleteTargetCompany.id;
        setCompanies(prev => prev.filter(c => c.id !== deletedId));
        if (viewingCompany && viewingCompany.id === deletedId) {
          setViewingCompany(null);
        }
        setDeleteTargetCompany(null);
      } else {
        setDeleteError(data.error || 'Failed to delete contractor account.');
      }
    } catch (err: any) {
      setDeleteError(err.message || 'Error deleting contractor account.');
    } finally {
      setIsDeletingCompany(false);
    }
  };

  const handleAddContractorSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmittingContractor(true);
    setAddContractorError(null);
    setAddContractorSuccess(null);

    if (!addContractorForm.companyName.trim()) {
      setAddContractorError('Company / Agency Name is required.');
      setIsSubmittingContractor(false);
      return;
    }
    if (!addContractorForm.email.trim()) {
      setAddContractorError('Contact Email address is required.');
      setIsSubmittingContractor(false);
      return;
    }
    if (!addContractorForm.phone.trim()) {
      setAddContractorError('Phone number is required.');
      setIsSubmittingContractor(false);
      return;
    }
    if (!addContractorForm.address.trim()) {
      setAddContractorError('Office address is required.');
      setIsSubmittingContractor(false);
      return;
    }

    try {
      const licenseInfo: any = {};
      if (addContractorForm.licenseAlarm.trim()) licenseInfo.fireAlarm = addContractorForm.licenseAlarm.trim();
      if (addContractorForm.licenseSprinkler.trim()) licenseInfo.sprinkler = addContractorForm.licenseSprinkler.trim();
      if (addContractorForm.licenseKitchenSuppression.trim()) licenseInfo.kitchenSuppression = addContractorForm.licenseKitchenSuppression.trim();
      if (addContractorForm.licenseKitchenHood.trim()) licenseInfo.kitchenHood = addContractorForm.licenseKitchenHood.trim();

      const payload = {
        companyName: addContractorForm.companyName.trim(),
        email: addContractorForm.email.trim(),
        password: addContractorForm.password.trim() || 'password123',
        phone: addContractorForm.phone.trim(),
        address: addContractorForm.address.trim(),
        licenseInfo
      };

      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to register contractor company.');
      }

      await fetchData();

      setAddContractorSuccess(`Contractor "${data.company?.companyName || addContractorForm.companyName}" successfully registered!`);
      setTimeout(() => {
        setShowAddContractorModal(false);
        setAddContractorSuccess(null);
        setAddContractorForm({
          companyName: '',
          email: '',
          password: 'password123',
          phone: '',
          address: '',
          licenseAlarm: '',
          licenseSprinkler: '',
          licenseKitchenSuppression: '',
          licenseKitchenHood: ''
        });
      }, 1100);
    } catch (err: any) {
      setAddContractorError(err.message || 'An error occurred while adding contractor.');
    } finally {
      setIsSubmittingContractor(false);
    }
  };

  // Handle Reset Contractor Agency Password
  const handleResetContractorPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetPasswordCompany) return;

    const cleanPassword = resetPasswordValue.trim();
    if (cleanPassword.length < 6) {
      setResetPasswordError('Agency password must be at least 6 characters long.');
      return;
    }

    setIsResettingPassword(true);
    setResetPasswordError(null);
    setResetPasswordSuccess(null);

    try {
      const bureauToken = localStorage.getItem('nj_bureau_token') || '';
      const res = await fetch(`/api/companies/${encodeURIComponent(resetPasswordCompany.id)}/password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${bureauToken}`
        },
        body: JSON.stringify({ newPassword: cleanPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update contractor password.');
      }

      setResetPasswordSuccess(`Password updated for "${resetPasswordCompany.companyName}".`);
      setTimeout(() => {
        setResetPasswordCompany(null);
        setResetPasswordValue('');
        setResetPasswordSuccess(null);
      }, 1200);
    } catch (err: any) {
      setResetPasswordError(err.message || 'Could not update agency password.');
    } finally {
      setIsResettingPassword(false);
    }
  };

  // Calculate status of any panel based on latest uploaded inspection
  const getLatestReportStatus = (panelId: string): ReportStatus | 'untested' => {
    const panelReports = reports.filter(r => r.panelId === panelId);
    if (panelReports.length === 0) return 'untested';
    const sorted = [...panelReports].sort((a, b) => new Date(b.testDate).getTime() - new Date(a.testDate).getTime());
    return sorted[0].status;
  };

  // Filter companies based on search
  const filteredCompanies = companies.filter(c => {
    const query = searchQuery.toLowerCase();
    return (
      c.companyName.toLowerCase().includes(query) ||
      c.email.toLowerCase().includes(query) ||
      c.address.toLowerCase().includes(query) ||
      (c.phone && c.phone.toLowerCase().includes(query)) ||
      (c.licenseInfo?.fireAlarm && c.licenseInfo.fireAlarm.toLowerCase().includes(query)) ||
      (c.licenseInfo?.sprinkler && c.licenseInfo.sprinkler.toLowerCase().includes(query))
    );
  });

  // Helper to match company panels and reports flexibly
  const getCompanyDataMatch = (targetCompId: string, companyObj?: any) => {
    const comp = companyObj || companies.find(c => c.id === targetCompId);
    const cid = (targetCompId || '').toLowerCase();
    const cname = (comp?.companyName || '').toLowerCase();
    const cidNorm = cid.replace(/[^a-z0-9]/g, '');
    const cnameNorm = cname.replace(/[^a-z0-9]/g, '');

    const cPanels = panels.filter(p => {
      if (!p) return false;
      const pid = (p.createdByCompanyId || '').toLowerCase();
      const pName = (p.createdByCompanyName || '').toLowerCase();
      const pidNorm = pid.replace(/[^a-z0-9]/g, '');
      const pNameNorm = pName.replace(/[^a-z0-9]/g, '');

      return (
        pid === cid || pid === cname ||
        (pName && (pName === cname || pName === cid)) ||
        (pidNorm && cidNorm && pidNorm === cidNorm) ||
        (pNameNorm && cnameNorm && pNameNorm === cnameNorm) ||
        (cnameNorm && cnameNorm.length >= 3 && (pidNorm.includes(cnameNorm) || pNameNorm.includes(cnameNorm)))
      );
    });

    const cReports = reports.filter(r => {
      if (!r) return false;
      const rComp = (r.companyId || '').toLowerCase();
      const rCompNorm = rComp.replace(/[^a-z0-9]/g, '');
      const matchesComp = (
        rComp === cid || rComp === cname ||
        (rCompNorm && cidNorm && rCompNorm === cidNorm) ||
        (rCompNorm && cnameNorm && rCompNorm === cnameNorm) ||
        (cnameNorm && cnameNorm.length >= 3 && rCompNorm.includes(cnameNorm))
      );
      if (matchesComp) return true;

      const panelMatch = cPanels.some(p => p.id === r.panelId);
      if (panelMatch) return true;

      if (cname && cname.length >= 3) {
        if (r.notes && r.notes.toLowerCase().includes(cname)) return true;
        if (r.inspectorName && r.inspectorName.toLowerCase().includes(cname)) return true;
      }

      return false;
    });

    return { companyPanels: cPanels, companyReports: cReports };
  };

  // Calculate stats for each company
  const getCompanyStats = (companyId: string) => {
    const { companyPanels, companyReports } = getCompanyDataMatch(companyId);
    const passed = companyPanels.filter(p => getLatestReportStatus(p.id) === 'compliantly_passed').length;
    const deficient = companyPanels.filter(p => getLatestReportStatus(p.id) === 'compliant_with_deficiencies').length;
    const failed = companyPanels.filter(p => getLatestReportStatus(p.id) === 'non_compliant_failed').length;
    
    return {
      panelsCount: companyPanels.length,
      reportsCount: companyReports.length,
      passed,
      deficient,
      failed,
      complianceRate: companyPanels.length > 0 
        ? Math.round(((passed + deficient) / companyPanels.length) * 100) 
        : 100
    };
  };

  // Filter panels inside a selected company page
  const { companyPanels, companyReports } = viewingCompany ? getCompanyDataMatch(viewingCompany.id, viewingCompany) : { companyPanels: [], companyReports: [] };

  const filteredCompanyPanels = companyPanels.filter(panel => {
    const matchesSearch = 
      panel.buildingName.toLowerCase().includes(companySearchQuery.toLowerCase()) ||
      panel.address.toLowerCase().includes(companySearchQuery.toLowerCase()) ||
      panel.id.toLowerCase().includes(companySearchQuery.toLowerCase());
    const matchesType = companySystemFilter === 'all' || panel.systemType === companySystemFilter;
    return matchesSearch && matchesType;
  });

  const filteredCompanyReports = companyReports.filter(rep => {
    const matchedPanel = panels.find(p => p.id === rep.panelId);
    const buildingName = matchedPanel ? matchedPanel.buildingName : 'Unknown Premises';
    const address = matchedPanel ? matchedPanel.address : '';
    
    const matchesSearch = 
      buildingName.toLowerCase().includes(companySearchQuery.toLowerCase()) ||
      address.toLowerCase().includes(companySearchQuery.toLowerCase()) ||
      rep.inspectorName.toLowerCase().includes(companySearchQuery.toLowerCase()) ||
      rep.panelId.toLowerCase().includes(companySearchQuery.toLowerCase());
    
    const matchesType = companySystemFilter === 'all' || (matchedPanel && matchedPanel.systemType === companySystemFilter);
    return matchesSearch && matchesType;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 md:py-8" id="bfp-portal-root">
      
      {/* ------------------------------------------------------------- */}
      {/* VIEWING SELECTED COMPANY PORTAL PAGE                          */}
      {/* ------------------------------------------------------------- */}
      {viewingCompany ? (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-350">
          
          {/* Company Back & Profile Navigation Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <button
              onClick={() => {
                setViewingCompany(null);
                setCompanySearchQuery('');
                setCompanySystemFilter('all');
                setSelectedPanel(null);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 transition-all cursor-pointer self-start"
            >
              <ArrowLeft size={13} />
              <span>Back to Registered Companies</span>
            </button>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-mono font-bold bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30 px-2.5 py-1 rounded-full uppercase flex items-center gap-1">
                <CheckCircle size={10} /> Active Compliance Contractor
              </span>
              <button
                type="button"
                onClick={() => {
                  setBureauUploadTargetCompany(viewingCompany);
                  setBureauUploadTargetPanel(null);
                  setBureauDroppedFiles([]);
                  setShowBureauUploadModal(true);
                }}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Upload size={13} />
                <span>Drop / File Report</span>
              </button>
              <button
                onClick={() => promptDeleteCompany(viewingCompany.id, viewingCompany.companyName)}
                className="px-3 py-1.5 bg-red-600/20 hover:bg-red-600/40 text-red-300 border border-red-500/30 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ml-auto"
                title="Delete contractor account record"
              >
                <Trash2 size={13} />
                <span>Delete Account</span>
              </button>
            </div>
          </div>

          {bureauUploadToast && (
            <div className="p-3.5 bg-emerald-950/50 border border-emerald-500/40 rounded-2xl text-emerald-300 text-xs flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold">
                <CheckCircle size={16} className="text-emerald-400 shrink-0" />
                <span>{bureauUploadToast}</span>
              </span>
              <button onClick={() => setBureauUploadToast(null)} className="text-emerald-400 hover:text-white font-bold cursor-pointer px-1">&times;</button>
            </div>
          )}

          {bureauDropError && (
            <div className="p-3.5 bg-rose-950/50 border border-rose-500/40 rounded-2xl text-rose-300 text-xs flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold">
                <AlertCircle size={16} className="text-rose-400 shrink-0" />
                <span>{bureauDropError}</span>
              </span>
              <button onClick={() => setBureauDropError(null)} className="text-rose-400 hover:text-white font-bold cursor-pointer px-1">&times;</button>
            </div>
          )}

          {/* Company Detailed Banner / Profile Details */}
          <div className="bg-slate-900 text-white rounded-3xl p-6 md:p-8 border border-slate-800 shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 p-32 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
            
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 relative z-10">
              <div className="space-y-4 max-w-2xl">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-red-600 rounded-xl text-white">
                    <Award size={20} />
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-bold">REGISTERED AGENCY PROFILE</span>
                </div>
                <div>
                  <h2 className="text-2xl md:text-3xl font-display font-black tracking-tight uppercase">
                    {viewingCompany.companyName}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1 font-mono">
                    ID: {viewingCompany.id} • Registered Compliance System Service Provider
                  </p>
                </div>

                {/* Company contact list */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <Mail size={14} className="text-red-400 shrink-0" />
                    <span className="truncate">{viewingCompany.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone size={14} className="text-red-400 shrink-0" />
                    <span>{viewingCompany.phone || 'No phone'}</span>
                  </div>
                  <div className="flex items-center gap-2 col-span-1 sm:col-span-3 lg:col-span-1">
                    <MapPin size={14} className="text-red-400 shrink-0" />
                    <span className="truncate" title={viewingCompany.address}>{viewingCompany.address}</span>
                  </div>
                </div>
              </div>

              {/* State Licenses Pills Card */}
              <div className="bg-slate-950/55 border border-slate-800 rounded-2xl p-4 min-w-[240px] space-y-2.5 self-stretch md:self-auto flex flex-col justify-center">
                <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-slate-450 block border-b border-slate-800 pb-1.5">
                  NJ State Fire Certification Licenses
                </span>
                <div className="space-y-1.5 text-[11px] font-mono">
                  {viewingCompany.licenseInfo?.fireAlarm && (
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-400">Alarm System:</span>
                      <span className="font-bold text-red-400">{viewingCompany.licenseInfo.fireAlarm}</span>
                    </div>
                  )}
                  {viewingCompany.licenseInfo?.sprinkler && (
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-400">Sprinkler/Supp:</span>
                      <span className="font-bold text-red-400">{viewingCompany.licenseInfo.sprinkler}</span>
                    </div>
                  )}
                  {viewingCompany.licenseInfo?.kitchenHood && (
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-400">Exhaust Hood:</span>
                      <span className="font-bold text-red-400">{viewingCompany.licenseInfo.kitchenHood}</span>
                    </div>
                  )}
                  {viewingCompany.licenseInfo?.kitchenSuppression && (
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-400">Hood Suppr:</span>
                      <span className="font-bold text-red-400">{viewingCompany.licenseInfo.kitchenSuppression}</span>
                    </div>
                  )}
                  {!viewingCompany.licenseInfo?.fireAlarm && !viewingCompany.licenseInfo?.sprinkler && !viewingCompany.licenseInfo?.kitchenHood && !viewingCompany.licenseInfo?.kitchenSuppression && (
                    <span className="text-slate-500 italic">No specific licenses indexed</span>
                  )}
                </div>
              </div>
            </div>

            {/* Unique Contractor QR Code Card */}
            <div className="mt-6 pt-6 border-t border-slate-800/80">
              <ContractorQRCodeCard company={viewingCompany} onOpenPlacardModal={() => setActiveCompanyQr(viewingCompany)} />
            </div>
          </div>

          {/* Company Portlet Dashboard Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Quick Audit Metrics Box */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-850 p-5 rounded-2xl shadow-xs space-y-4">
              <h3 className="font-display font-bold text-xs text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-red-500" /> Agency Performance Audit
              </h3>

              <div className="space-y-3.5">
                <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2">
                  <span className="text-xs text-slate-500 dark:text-slate-450">Decal Systems Registered:</span>
                  <span className="font-mono font-black text-sm text-slate-800 dark:text-white">{getCompanyStats(viewingCompany.id).panelsCount}</span>
                </div>
                
                <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2">
                  <span className="text-xs text-slate-500 dark:text-slate-450">Filing Compliance Submissions:</span>
                  <span className="font-mono font-black text-sm text-slate-800 dark:text-white">{getCompanyStats(viewingCompany.id).reportsCount}</span>
                </div>

                <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2">
                  <span className="text-xs text-slate-500 dark:text-slate-450">Compliantly Passed:</span>
                  <span className="font-mono font-bold text-xs text-emerald-600">{getCompanyStats(viewingCompany.id).passed}</span>
                </div>

                <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2">
                  <span className="text-xs text-slate-500 dark:text-slate-450">With Deficiencies:</span>
                  <span className="font-mono font-bold text-xs text-amber-600">{getCompanyStats(viewingCompany.id).deficient}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-500 dark:text-slate-450">Critical Non-Compliant (Failed):</span>
                  <span className="font-mono font-bold text-xs text-rose-600">{getCompanyStats(viewingCompany.id).failed}</span>
                </div>
              </div>

              {/* Compliance Rating Circle */}
              <div className="pt-2">
                <div className="bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 p-4 rounded-xl flex items-center justify-between gap-4">
                  <div>
                    <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Compliance Track Rating</span>
                    <p className="text-[11px] text-slate-500 mt-1">Based on certified systems and active compliance logs</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                      {getCompanyStats(viewingCompany.id).complianceRate}%
                    </span>
                    <span className="text-[8px] font-mono font-bold block text-slate-400">PASSED RATE</span>
                  </div>
                </div>
              </div>

            </div>

            {/* Main Interactive Table Panel (Cols Span 2) */}
            <div className="md:col-span-2 space-y-4">
              
              {/* Table Controls / Filters */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-850 p-4 rounded-2xl shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                
                {/* Search in Selected Company */}
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-2.5 text-slate-400" size={15} />
                  <input 
                    type="text" 
                    placeholder={companyActiveTab === 'panels' ? "Search registered system assets, address, decal..." : "Search filed documents, building, inspector..."}
                    value={companySearchQuery}
                    onChange={(e) => setCompanySearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-red-500/10 focus:border-red-500 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="flex gap-2 shrink-0">
                  <select
                    value={companySystemFilter}
                    onChange={(e) => setCompanySystemFilter(e.target.value)}
                    className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-red-500/10"
                  >
                    <option value="all">All Systems</option>
                    {Object.entries(SYSTEM_TYPE_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>{label.split(' ')[0]} Systems</option>
                    ))}
                  </select>

                  {/* Sub-tab Switches */}
                  <div className="bg-slate-100 dark:bg-slate-950 p-0.5 rounded-xl border border-slate-200 dark:border-slate-800 flex">
                    <button
                      onClick={() => { setCompanyActiveTab('panels'); setCompanySearchQuery(''); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${companyActiveTab === 'panels' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 dark:text-slate-400'}`}
                    >
                      Systems ({filteredCompanyPanels.length})
                    </button>
                    <button
                      onClick={() => { setCompanyActiveTab('reports'); setCompanySearchQuery(''); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${companyActiveTab === 'reports' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 dark:text-slate-400'}`}
                    >
                      Reports ({filteredCompanyReports.length})
                    </button>
                  </div>
                </div>

              </div>

              {/* Direct Drag & Drop Zone inside Company Compliance Page */}
              <ReportDropZone
                variant="bureau"
                compact={true}
                title={`Drag & Drop Reports for ${viewingCompany.companyName}`}
                subtitle="Drop PDF/image files here or onto any system row below to attach to their compliance record"
                buttonLabel="Drop or Browse"
                onFilesDropped={(files) => {
                  setBureauUploadTargetCompany(viewingCompany);
                  setBureauUploadTargetPanel(null);
                  setBureauDroppedFiles(files);
                  setShowBureauUploadModal(true);
                }}
              />

              {/* Dynamic Content Table Panel */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-850 rounded-2xl shadow-xs overflow-hidden">
                
                {companyActiveTab === 'panels' ? (
                  // Panels Table view
                  <div>
                    {filteredCompanyPanels.length === 0 ? (
                      <div className="p-16 text-center text-slate-400 font-mono text-xs">
                        <Building size={32} className="mx-auto text-slate-300 mb-3 animate-pulse" />
                        <p>NO SYSTEMS/DECALS REGISTERED FOR THIS COMPANY</p>
                        <p className="font-sans text-[11px] text-slate-500 mt-1">Or no matching search criteria were found.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-mono text-[10px] font-bold uppercase border-b border-slate-200 dark:border-slate-800">
                              <th className="py-3 px-4 font-bold">Premises Location</th>
                              <th className="py-3 px-4 font-bold">System Category</th>
                              <th className="py-3 px-4 font-bold">Decal QR Code</th>
                              <th className="py-3 px-4 font-bold">Status</th>
                              <th className="py-3 px-4 font-bold text-right">Details</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                            {filteredCompanyPanels.map((panel) => {
                              const statusKey = getLatestReportStatus(panel.id);
                              let badge = (
                                <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold tracking-wider px-2 py-0.5 rounded bg-slate-50 text-slate-400 dark:bg-slate-950 dark:text-slate-500 border border-slate-150 dark:border-slate-850">
                                  UNTESTED
                                </span>
                              );
                              if (statusKey === 'compliantly_passed') {
                                badge = (
                                  <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold tracking-wider px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40">
                                    PASSED
                                  </span>
                                );
                              } else if (statusKey === 'compliant_with_deficiencies') {
                                badge = (
                                  <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold tracking-wider px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40">
                                    DEFICIENCIES
                                  </span>
                                );
                              } else if (statusKey === 'non_compliant_failed') {
                                badge = (
                                  <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold tracking-wider px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40">
                                    NON-COMPLIANT
                                  </span>
                                );
                              }

                              const isSystemDropTarget = dragOverSystemId === panel.id;

                              return (
                                <tr 
                                  key={panel.id}
                                  onClick={() => setSelectedPanel(panel)}
                                  onDragOver={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    if (dragOverSystemId !== panel.id) {
                                      setDragOverSystemId(panel.id);
                                    }
                                  }}
                                  onDragLeave={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                                      setDragOverSystemId(null);
                                    }
                                  }}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setDragOverSystemId(null);
                                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                                      const { validFiles, errors } = filterValidReportFiles(e.dataTransfer.files);
                                      if (errors.length > 0) setBureauDropError(errors[0]);
                                      if (validFiles.length > 0) {
                                        setBureauDropError(null);
                                        setBureauUploadTargetCompany(viewingCompany);
                                        setBureauUploadTargetPanel(panel);
                                        setBureauDroppedFiles(validFiles);
                                        setShowBureauUploadModal(true);
                                      }
                                    }
                                  }}
                                  className={`transition-colors cursor-pointer ${
                                    isSystemDropTarget
                                      ? 'bg-blue-500/20 ring-2 ring-inset ring-blue-400'
                                      : 'hover:bg-slate-50/65 dark:hover:bg-slate-900/40'
                                  }`}
                                >
                                  <td className="py-3 px-4">
                                    <div>
                                      <span className="font-semibold text-slate-900 dark:text-white block">
                                        {panel.buildingName}
                                        {isSystemDropTarget && (
                                          <span className="ml-2 text-[10px] font-mono text-blue-400 uppercase font-bold">
                                            (Drop report here)
                                          </span>
                                        )}
                                      </span>
                                      <span className="text-slate-400 text-[10px] block mt-0.5">{panel.address}, {panel.city}</span>
                                    </div>
                                  </td>
                                  <td className="py-3 px-4">
                                    <span className="font-medium text-slate-700 dark:text-slate-300">
                                      {SYSTEM_TYPE_LABELS[panel.systemType]?.split(' ')[0]}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 font-mono text-[10px] font-bold text-red-500">
                                    {panel.id}
                                  </td>
                                  <td className="py-3 px-4">
                                    {badge}
                                  </td>
                                  <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                                    <button 
                                      onClick={() => setSelectedPanel(panel)}
                                      className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                                    >
                                      <Info size={14} />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ) : (
                  // Reports list view
                  <div>
                    {filteredCompanyReports.length === 0 ? (
                      <div className="p-16 text-center text-slate-400 font-mono text-xs">
                        <FileText size={32} className="mx-auto text-slate-300 mb-3 animate-pulse" />
                        <p>NO COMPLIANCE REPORTS SUBMITTED BY THIS COMPANY</p>
                        <p className="font-sans text-[11px] text-slate-500 mt-1">Or no matching search criteria were found.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-mono text-[10px] font-bold uppercase border-b border-slate-200 dark:border-slate-800">
                              <th className="py-3 px-4 font-bold">Filing Date</th>
                              <th className="py-3 px-4 font-bold">Premises Location</th>
                              <th className="py-3 px-4 font-bold">Type</th>
                              <th className="py-3 px-4 font-bold">Inspector License</th>
                              <th className="py-3 px-4 font-bold">Status</th>
                              <th className="py-3 px-4 font-bold text-right">PDF File</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                            {filteredCompanyReports.map((rep) => {
                              const matchedPanel = panels.find(p => p.id === rep.panelId);
                              const bName = matchedPanel ? matchedPanel.buildingName : 'Unknown Premises';
                              const bAddr = matchedPanel ? matchedPanel.address : 'N/A';
                              const statusStyles = REPORT_STATUS_LABELS[rep.status as ReportStatus] || REPORT_STATUS_LABELS.non_compliant_failed;

                              return (
                                <tr key={rep.id} className="hover:bg-slate-50/65 dark:hover:bg-slate-900/40 transition-colors">
                                  <td className="py-3 px-4 font-mono text-[11px] text-slate-650 dark:text-slate-400">
                                    {rep.testDate}
                                  </td>
                                  <td className="py-3 px-4">
                                    <div>
                                      <span className="font-semibold text-slate-900 dark:text-white block">{bName}</span>
                                      <span className="text-slate-450 text-[10px] block mt-0.5">{bAddr}</span>
                                    </div>
                                  </td>
                                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400 font-medium">
                                    {TEST_TYPE_LABELS[rep.testType]?.split(' ')[0] || rep.testType}
                                  </td>
                                  <td className="py-3 px-4">
                                    <div>
                                      <span className="font-medium text-slate-800 dark:text-slate-200 block">{rep.inspectorName}</span>
                                      <span className="font-mono text-[9px] text-slate-400 block mt-0.5">{rep.licenseNumber}</span>
                                    </div>
                                  </td>
                                  <td className="py-3 px-4">
                                    <span className={`inline-flex items-center gap-1 font-mono text-[9px] font-black uppercase px-2 py-0.5 rounded ${statusStyles.color} ${statusStyles.bg} border ${statusStyles.border}`}>
                                      {rep.status === 'compliantly_passed' ? 'PASS' : rep.status === 'compliant_with_deficiencies' ? 'WARNING' : 'FAILED'}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 text-right">
                                    {rep.fileName ? (
                                      <button
                                        type="button"
                                        onClick={() => setViewingDocument({ report: rep, buildingName: matchedPanel?.buildingName })}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 rounded-lg text-[10px] font-mono font-bold transition-all cursor-pointer shadow-xs border border-slate-200 dark:border-slate-700"
                                      >
                                        <Download size={11} />
                                        <span>Open</span>
                                      </button>
                                    ) : (
                                      <span className="text-slate-400 italic text-[10px]">No file</span>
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
                )}

              </div>

            </div>

          </div>

        </div>
      ) : (
        // -------------------------------------------------------------
        // COMPANIES DIRECTORY VIEW (MAIN LANDING)                      //
        // -------------------------------------------------------------
        <div className="space-y-6 animate-in fade-in duration-200">
                   {/* Header section with identity */}
          <div className="bg-slate-900/90 backdrop-blur-2xl border border-blue-500/30 p-5 md:p-6 rounded-2xl shadow-xl relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-5 group">
            <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-blue-600 via-[#2563eb] to-indigo-600 opacity-100" />
            <div className="absolute top-0 right-0 p-24 bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />
            
            <div className="flex items-start gap-3.5 relative z-10 max-w-2xl">
              <div className="p-3 bg-[#2563eb]/20 border border-[#2563eb]/40 text-blue-400 rounded-xl shadow-lg shadow-[#2563eb]/10 shrink-0">
                <ShieldCheck size={24} className="stroke-[2.2]" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="text-[9px] font-mono font-bold uppercase tracking-wider bg-[#2563eb]/15 text-blue-300 border border-[#2563eb]/30 px-2 py-0.5 rounded-md">
                    AHJ WORKSPACE
                  </span>
                  <span className="text-slate-600 text-xs">•</span>
                  <span className="text-blue-300 text-xs font-mono font-bold tracking-wide uppercase">
                    {departmentName}
                  </span>
                  <span className="text-slate-600 text-xs">•</span>
                  <span className="text-slate-300 text-xs font-mono tracking-wide">
                    {officerTitle}: {officerName} ({jurisdictionCode})
                  </span>
                  <span className="text-slate-600 text-xs">•</span>
                  <span className="text-blue-400 text-xs font-mono font-semibold flex items-center gap-1 bg-blue-950/60 px-2 py-0.5 rounded border border-blue-800/50">
                    <Mail size={12} className="text-blue-400" />
                    {adminEmail}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white font-display uppercase">
                  Compliance Agencies Directory
                </h1>
                <p className="text-xs text-slate-300 font-mono mt-0.5 leading-relaxed">
                  Official filing track database of registered fire protection contractors, test reports, and compliance records.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 z-10 flex-wrap sm:flex-nowrap">
              <button
                onClick={() => {
                  setAdminProfileError(null);
                  setAdminProfileSuccess(null);
                  setAdminForm({
                    adminEmail,
                    officerName,
                    departmentName,
                    officerTitle,
                    jurisdictionCode,
                    phone: adminPhone
                  });
                  setShowAdminProfileModal(true);
                }}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-blue-600/30 hover:bg-blue-600/40 text-blue-200 border border-blue-500/40 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-md shadow-blue-950/20 active:scale-[0.98]"
                title="Configure Official Administrative Email and Bureau Profile"
              >
                <Settings size={15} className="text-blue-400" />
                <span>Admin Email</span>
              </button>

              <button
                onClick={() => {
                  setBureauUploadTargetCompany(null);
                  setBureauUploadTargetPanel(null);
                  setBureauDroppedFiles([]);
                  setShowBureauUploadModal(true);
                }}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-md shadow-amber-950/30 active:scale-[0.98]"
                title="Drop or upload inspection reports directly into the Bureau registry"
              >
                <Upload size={15} />
                <span>Drop Reports</span>
              </button>

              <button
                onClick={() => {
                  setAddContractorError(null);
                  setAddContractorSuccess(null);
                  setShowAddContractorModal(true);
                }}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-md shadow-emerald-950/30 active:scale-[0.98]"
              >
                <Plus size={15} />
                <span>Add Contractor</span>
              </button>

              <button
                onClick={() => setShowScannerModal(true)}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-gradient-to-r from-[#2563eb] via-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-md shadow-[#2563eb]/25 active:scale-[0.98]"
              >
                <QrCode size={15} />
                <span>Scan Contractor QR</span>
              </button>

              <button
                onClick={onBackToHub}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 border border-slate-700 hover:border-slate-600 bg-slate-800/80 hover:bg-slate-800 rounded-xl text-xs font-bold text-slate-200 transition-all cursor-pointer shrink-0 shadow-sm active:scale-[0.98]"
              >
                <ArrowLeft size={14} />
                <span>Back to Hub Gateway</span>
              </button>
            </div>
          </div>

          {bureauUploadToast && (
            <div className="p-3.5 bg-emerald-950/50 border border-emerald-500/40 rounded-2xl text-emerald-300 text-xs flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold">
                <CheckCircle size={16} className="text-emerald-400 shrink-0" />
                <span>{bureauUploadToast}</span>
              </span>
              <button onClick={() => setBureauUploadToast(null)} className="text-emerald-400 hover:text-white font-bold cursor-pointer px-1">&times;</button>
            </div>
          )}

          {bureauDropError && (
            <div className="p-3.5 bg-rose-950/50 border border-rose-500/40 rounded-2xl text-rose-300 text-xs flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold">
                <AlertCircle size={16} className="text-rose-400 shrink-0" />
                <span>{bureauDropError}</span>
              </span>
              <button onClick={() => setBureauDropError(null)} className="text-rose-400 hover:text-white font-bold cursor-pointer px-1">&times;</button>
            </div>
          )}

          {/* Direct Bureau Report Dropzone */}
          <ReportDropZone
            variant="bureau"
            compact={true}
            title="Drag & Drop Inspection Reports Here"
            subtitle="Drop PDF, JPG, PNG, or WEBP reports anywhere here — or drop directly onto a contractor card below"
            buttonLabel="Drop or Browse Files"
            onFilesDropped={(files) => {
              setBureauUploadTargetCompany(null);
              setBureauUploadTargetPanel(null);
              setBureauDroppedFiles(files);
              setShowBureauUploadModal(true);
            }}
          />

          {/* Central Controls: Search Registered Contractors */}
          <div className="bg-slate-900/90 backdrop-blur-2xl border border-slate-800 p-3 rounded-xl shadow-lg">
            <div className="relative">
              <Search className="absolute left-3.5 top-3 text-blue-400 shrink-0" size={16} />
              <input 
                type="text" 
                placeholder="Search registered fire protection contractors by company name, license serial, or email address..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-slate-700/80 bg-slate-950/80 focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/20 text-xs text-white rounded-lg font-mono placeholder:text-slate-500 focus:outline-none transition-all shadow-inner"
              />
            </div>
          </div>

          {/* Core Contractors Grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[...Array(2)].map((_, i) => (
                <div key={i} className="bg-slate-900 border border-slate-800 p-6 rounded-2xl animate-pulse space-y-4">
                  <div className="flex gap-3">
                    <div className="h-10 w-10 bg-slate-800 rounded-xl shrink-0" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 w-3/5 bg-slate-800 rounded" />
                      <div className="h-3 w-2/5 bg-slate-800 rounded" />
                    </div>
                  </div>
                  <div className="space-y-1.5 pt-2">
                    <div className="h-3 w-5/6 bg-slate-800 rounded" />
                    <div className="h-3 w-4/6 bg-slate-800 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredCompanies.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 p-16 rounded-2xl text-center text-slate-400 font-mono text-xs">
              <Building size={36} className="mx-auto text-slate-500 mb-3" />
              <p>NO REGISTERED CONTRACTORS IN PORTAL ENFORCEMENT ARCHIVE</p>
              <p className="font-sans text-[11px] text-slate-500 mt-1">Check search query spelling or request contractors register on Compliance Link.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
              {filteredCompanies.map((comp) => {
                const cStats = getCompanyStats(comp.id);
                const isCompDropTarget = dragOverCompanyId === comp.id;
                return (
                  <div 
                    key={comp.id}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (dragOverCompanyId !== comp.id) {
                        setDragOverCompanyId(comp.id);
                      }
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        setDragOverCompanyId(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDragOverCompanyId(null);
                      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                        const { validFiles, errors } = filterValidReportFiles(e.dataTransfer.files);
                        if (errors.length > 0) setBureauDropError(errors[0]);
                        if (validFiles.length > 0) {
                          setBureauDropError(null);
                          setBureauUploadTargetCompany(comp);
                          setBureauUploadTargetPanel(null);
                          setBureauDroppedFiles(validFiles);
                          setShowBureauUploadModal(true);
                        }
                      }
                    }}
                    className={`bg-slate-900/90 backdrop-blur-2xl border rounded-2xl p-5 sm:p-6 shadow-xl transition-all duration-300 flex flex-col justify-between gap-5 relative overflow-hidden group ${
                      isCompDropTarget
                        ? 'border-blue-400 ring-4 ring-blue-500/30 bg-blue-950/30 scale-[1.01]'
                        : 'border-blue-500/20 hover:border-[#2563eb]/60'
                    }`}
                  >
                    <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-blue-600 via-[#2563eb] to-indigo-600 opacity-60 group-hover:opacity-100 transition-opacity" />

                    {isCompDropTarget && (
                      <div className="px-3 py-2 bg-blue-500/20 border border-blue-400/50 rounded-xl flex items-center gap-2 text-xs font-bold text-blue-200">
                        <Upload size={14} className="text-blue-300" />
                        <span>Drop report file(s) to file under {comp.companyName}</span>
                      </div>
                    )}

                    {/* Top Segment: Brand and State Licenses */}
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 bg-[#2563eb]/15 border border-[#2563eb]/30 text-blue-400 rounded-xl flex items-center justify-center font-black text-sm shrink-0 shadow-inner">
                            {comp.companyName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h3 className="font-display font-extrabold text-sm sm:text-base text-white uppercase tracking-tight group-hover:text-blue-300 transition-colors">
                              {comp.companyName}
                            </h3>
                            <span className="text-[10px] text-slate-400 font-mono tracking-wider block mt-0.5">Agency ID: {comp.id}</span>
                          </div>
                        </div>
                        
                        <span className="font-mono text-[9px] font-bold tracking-wider px-2.5 py-1 rounded-md bg-[#2563eb]/15 border border-[#2563eb]/30 text-blue-300 uppercase shrink-0 shadow-sm">
                          Licensed Agency
                        </span>
                      </div>

                      {/* License Badges */}
                      <div className="flex flex-wrap gap-1.5">
                        {comp.licenseInfo?.fireAlarm && (
                          <span className="text-[10px] font-mono bg-slate-950 border border-slate-800 text-slate-200 px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 shadow-inner">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />
                            Alarm: <span className="text-blue-300">{comp.licenseInfo.fireAlarm}</span>
                          </span>
                        )}
                        {comp.licenseInfo?.sprinkler && (
                          <span className="text-[10px] font-mono bg-slate-950 border border-slate-800 text-slate-200 px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 shadow-inner">
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                            Sprinkler: <span className="text-blue-300">{comp.licenseInfo.sprinkler}</span>
                          </span>
                        )}
                        {comp.licenseInfo?.kitchenHood && (
                          <span className="text-[10px] font-mono bg-slate-950 border border-slate-800 text-slate-200 px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 shadow-inner">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                            Hood: <span className="text-blue-300">{comp.licenseInfo.kitchenHood}</span>
                          </span>
                        )}
                        {comp.licenseInfo?.kitchenSuppression && (
                          <span className="text-[10px] font-mono bg-slate-950 border border-slate-800 text-slate-200 px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 shadow-inner">
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                            Suppression: <span className="text-blue-300">{comp.licenseInfo.kitchenSuppression}</span>
                          </span>
                        )}
                      </div>

                      {/* Contact metadata */}
                      <div className="space-y-1.5 pt-2 text-xs text-slate-300 font-sans border-t border-slate-800/80">
                        <div className="flex items-center gap-2">
                          <Mail size={13} className="text-blue-400 shrink-0" />
                          <span className="truncate">{comp.email}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Phone size={13} className="text-blue-400 shrink-0" />
                          <span>{comp.phone || 'N/A'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin size={13} className="text-blue-400 shrink-0" />
                          <span className="truncate" title={comp.address}>{comp.address}</span>
                        </div>
                      </div>

                      {/* Direct Page Link & Account Linking Box */}
                      <div className="bg-slate-950/90 border border-slate-800/90 rounded-xl p-2.5 flex items-center justify-between gap-2.5 shadow-inner mt-2">
                        <div className="flex items-center gap-2 min-w-0 overflow-hidden">
                          <Link size={13} className="text-blue-400 shrink-0" />
                          <div className="min-w-0">
                            <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-slate-400 block leading-tight">
                              Contractor Page & Account Link URL
                            </span>
                            <span className="text-[11px] font-mono text-slate-300 truncate block select-all">
                              {typeof window !== 'undefined' && window.location?.origin
                                ? `${window.location.origin}/contractor/${comp.id}`
                                : `/contractor/${comp.id}`}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyCompanyPageLink(comp.id)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all shrink-0 cursor-pointer ${
                            copiedCompanyId === comp.id
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : 'bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 hover:border-blue-400/50 active:scale-95'
                          }`}
                          title="Copy contractor page link to connect hood & suppression accounts"
                        >
                          {copiedCompanyId === comp.id ? (
                            <>
                              <Check size={13} className="text-white" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy size={13} />
                              <span>Copy Link</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Bottom Segment: Statistics Counters & Page Accessor */}
                    <div className="bg-slate-950/80 border border-slate-800/80 p-3 sm:p-3.5 rounded-xl flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
                      
                      {/* Left: Stats Count */}
                      <div className="flex items-center gap-4 sm:gap-5 text-center sm:text-left font-mono">
                        <div>
                          <span className="text-[8px] font-bold text-slate-400 block uppercase tracking-wider">SYSTEMS</span>
                          <span className="text-sm font-black text-white">{cStats.panelsCount}</span>
                        </div>
                        <div className="h-6 w-px bg-slate-800 shrink-0" />
                        <div>
                          <span className="text-[8px] font-bold text-slate-400 block uppercase tracking-wider">REPORTS</span>
                          <span className="text-sm font-black text-white">{cStats.reportsCount}</span>
                        </div>
                        <div className="h-6 w-px bg-slate-800 shrink-0" />
                        <div>
                          <span className="text-[8px] font-bold text-slate-400 block uppercase tracking-wider">COMPLIANCE</span>
                          <span className="text-sm font-black text-emerald-400">{cStats.complianceRate}%</span>
                        </div>
                      </div>

                      {/* Right: Portal Access & QR Placard Buttons */}
                      <div className="flex gap-2 shrink-0 ml-auto">
                        <button
                          onClick={() => handleCopyCompanyPageLink(comp.id)}
                          className={`flex items-center justify-center p-2 rounded-lg transition-all cursor-pointer shadow-sm active:scale-95 border ${
                            copiedCompanyId === comp.id
                              ? 'bg-emerald-600 border-emerald-500 text-white'
                              : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-blue-300'
                          }`}
                          title="Copy Contractor Page URL"
                        >
                          {copiedCompanyId === comp.id ? <Check size={14} /> : <Copy size={14} className="text-blue-400" />}
                        </button>

                        <button
                          onClick={() => setActiveCompanyQr(comp)}
                          className="flex items-center justify-center p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-blue-300 rounded-lg transition-all cursor-pointer shadow-sm active:scale-95"
                          title="Generate Company QR Placard"
                        >
                          <QrCode size={14} className="text-blue-400" />
                        </button>

                        <button
                          onClick={() => {
                            setResetPasswordCompany(comp);
                            setResetPasswordValue('');
                            setResetPasswordError(null);
                            setResetPasswordSuccess(null);
                            setShowResetPassword(false);
                          }}
                          className="flex items-center justify-center p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 rounded-lg transition-all cursor-pointer shadow-sm active:scale-95"
                          title="Set or Reset Agency Password"
                        >
                          <KeyRound size={14} />
                        </button>

                        <button
                          onClick={() => setViewingCompany(comp)}
                          className="flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-[#2563eb] to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-md shadow-[#2563eb]/20 active:scale-[0.98]"
                        >
                          <span>Access Page</span>
                          <ChevronRight size={13} />
                        </button>

                        <button
                          onClick={() => promptDeleteCompany(comp.id, comp.companyName)}
                          className="flex items-center gap-1 px-2.5 py-2 bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 rounded-lg border border-rose-800/50 hover:border-rose-700/60 text-xs font-bold transition-all cursor-pointer active:scale-[0.98]"
                          title="Delete contractor account record"
                        >
                          <Trash2 size={13} />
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
      {/* REGISTERED SYSTEM PANEL SPECIFICATIONS DETAIL MODAL        */}
      {/* ========================================================== */}
      {selectedPanel && (
        <div className="bg-slate-950/60 backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden text-slate-800 dark:text-slate-100 flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
            
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <Building className="text-red-500" size={16} />
                <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white uppercase tracking-tight">
                  Safety Asset Dossier
                </h3>
              </div>
              <button 
                onClick={() => setSelectedPanel(null)}
                className="p-1 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 rounded-lg transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              
              {/* Fake Physical Compliance Decal sticker replica */}
              <div className="bg-red-650 text-white p-5 rounded-2xl border-4 border-red-800 shadow-md relative overflow-hidden font-mono select-none">
                <div className="absolute top-0 right-0 p-8 bg-white/5 rounded-full blur-xl pointer-events-none" />
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[9px] font-bold block uppercase tracking-wider opacity-90">STAFFORD TOWNSHIP</span>
                    <span className="text-[7px] block uppercase opacity-75">BUREAU OF FIRE PREVENTION</span>
                  </div>
                  <ShieldCheck size={24} className="opacity-90 fill-current text-white" />
                </div>
                
                <div className="border-t border-white/20 my-3" />
                
                <div className="space-y-1">
                  <span className="text-[8px] opacity-75 uppercase">Decal Compliance Sticker Code</span>
                  <span className="text-lg font-black tracking-widest block text-yellow-300">{selectedPanel.id}</span>
                </div>

                <div className="grid grid-cols-2 gap-4 mt-3 text-[9px] uppercase">
                  <div>
                    <span className="opacity-75 block text-[7px]">System Category</span>
                    <span className="font-bold text-white block">{selectedPanel.systemType.replace('_', ' ')}</span>
                  </div>
                  <div>
                    <span className="opacity-75 block text-[7px]">Registered By</span>
                    <span className="font-bold text-white block truncate">{selectedPanel.createdByCompanyName}</span>
                  </div>
                </div>
              </div>

              {/* Technical Specifications details */}
              <div className="space-y-3.5">
                <h4 className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800/60 pb-1.5">
                  Technical Specifications
                </h4>

                <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Building Premises</span>
                    <span className="font-semibold text-slate-900 dark:text-white block mt-0.5">{selectedPanel.buildingName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Street Address</span>
                    <span className="font-semibold text-slate-900 dark:text-white block mt-0.5">
                      {selectedPanel.address}, {selectedPanel.city}, NJ {selectedPanel.postalCode}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Manufacturer</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block mt-0.5">{selectedPanel.manufacturer || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Model / Assembly No.</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block mt-0.5 font-mono">{selectedPanel.modelNumber || 'N/A'}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400 block text-[10px]">Specific System Location Description</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block mt-0.5 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-150 dark:border-slate-850">
                      {selectedPanel.floorLocation || 'No physical description logged.'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Panel inspection logs history */}
              <div className="space-y-3">
                <h4 className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800/60 pb-1.5">
                  Historical Filing Archive ({reports.filter(r => r.panelId === selectedPanel.id).length})
                </h4>

                {reports.filter(r => r.panelId === selectedPanel.id).length === 0 ? (
                  <p className="p-4 bg-slate-50 dark:bg-slate-950/40 border border-slate-200 rounded-xl text-center text-slate-400 italic">
                    No inspection filing documents have been uploaded for this system.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                    {reports
                      .filter(r => r.panelId === selectedPanel.id)
                      .sort((a, b) => new Date(b.testDate).getTime() - new Date(a.testDate).getTime())
                      .map((rep) => {
                        const statusStyles = REPORT_STATUS_LABELS[rep.status as ReportStatus] || REPORT_STATUS_LABELS.non_compliant_failed;
                        return (
                          <div 
                            key={rep.id}
                            className="p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200/50 dark:border-slate-850 rounded-xl flex items-center justify-between gap-3 text-[11px]"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-slate-450">{rep.testDate}</span>
                                <span className={`font-mono text-[8px] font-black uppercase px-1 rounded ${statusStyles.color} ${statusStyles.bg}`}>
                                  {rep.status === 'compliantly_passed' ? 'PASS' : rep.status === 'compliant_with_deficiencies' ? 'WARN' : 'FAIL'}
                                </span>
                              </div>
                              <p className="font-medium text-slate-700 dark:text-slate-300 truncate mt-0.5">{rep.inspectorName} ({rep.licenseNumber})</p>
                            </div>

                            {rep.fileName && (
                              <button
                                type="button"
                                onClick={() => setViewingDocument({ report: rep, buildingName: selectedPanel?.buildingName })}
                                className="p-1.5 hover:text-red-500 transition-colors cursor-pointer"
                                title="Open Compliance Document"
                              >
                                <Download size={13} />
                              </button>
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex shrink-0">
              <button
                onClick={() => setSelectedPanel(null)}
                className="w-full py-2 bg-slate-900 hover:bg-slate-850 text-white dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer text-center"
              >
                Close Asset Dossier
              </button>
            </div>

          </div>
        </div>
      )}

      {activeCompanyQr && (
        <CompanyQRPlacard 
          company={activeCompanyQr}
          onClose={() => setActiveCompanyQr(null)}
        />
      )}

      {/* Delete Contractor Company Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={!!deleteTargetCompany}
        title="Delete Contractor Account"
        message={deleteError || `Are you sure you want to delete contractor account "${deleteTargetCompany?.name}" (ID: ${deleteTargetCompany?.id})? This will permanently remove their credentials and registration from the state fire portal.`}
        isLoading={isDeletingCompany}
        onConfirm={executeDeleteCompany}
        onClose={() => { setDeleteTargetCompany(null); setDeleteError(null); }}
      />

      {/* Reset Contractor Agency Password Modal */}
      {resetPasswordCompany && (
        <div className="bg-slate-950/80 backdrop-blur-md fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700/80 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl">
            <div className="bg-slate-800/80 px-6 py-4 border-b border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-500/20 border border-amber-500/40 rounded-xl text-amber-400">
                  <KeyRound size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-tight">Set Agency Access Password</h3>
                  <p className="text-[11px] text-slate-400 truncate max-w-[260px]">{resetPasswordCompany.companyName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetPasswordCompany(null)}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-700/50 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleResetContractorPasswordSubmit} className="p-6 space-y-4">
              {resetPasswordError && (
                <div className="p-3 bg-red-950/60 border border-red-500/50 rounded-xl text-red-300 text-xs flex items-start gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5 text-red-400" />
                  <span>{resetPasswordError}</span>
                </div>
              )}

              {resetPasswordSuccess && (
                <div className="p-3 bg-emerald-950/60 border border-emerald-500/50 rounded-xl text-emerald-300 text-xs flex items-start gap-2">
                  <CheckCircle size={15} className="shrink-0 mt-0.5 text-emerald-400" />
                  <span>{resetPasswordSuccess}</span>
                </div>
              )}

              <div>
                <label className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
                  New Agency Access Password
                </label>
                <div className="relative">
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="Enter new password (min. 6 chars)"
                    value={resetPasswordValue}
                    onChange={(e) => setResetPasswordValue(e.target.value)}
                    className="w-full px-3.5 py-2.5 pr-10 bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl text-white text-xs font-mono focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword(prev => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-300 cursor-pointer"
                    title={showResetPassword ? 'Hide password' : 'Show password'}
                  >
                    {showResetPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setResetPasswordCompany(null)}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isResettingPassword}
                  className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {isResettingPassword ? 'Updating...' : 'Save Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bureau QR Scanner Modal for Bureau Officials */}
      {showScannerModal && (
        <BureauQRScannerModal
          onClose={() => setShowScannerModal(false)}
          companies={companies}
          panels={panels}
          onSelectCompany={(comp) => {
            setViewingCompany(comp);
            setShowScannerModal(false);
          }}
          onSelectPanel={async (panelId) => {
            const cleanUpper = panelId.trim().toUpperCase();
            let foundPanel = panels.find(p => p.id.toUpperCase() === cleanUpper);
            if (!foundPanel) {
              try {
                const res = await fetch(`/api/panels/qr/${encodeURIComponent(cleanUpper)}`);
                if (res.ok) {
                  const data = await res.json();
                  if (data.panel) {
                    foundPanel = data.panel;
                    await fetchData(false);
                  }
                }
              } catch (err) {
                console.warn('Failed to fetch scanned panel:', err);
              }
            }
            if (foundPanel) {
              const matchedComp = companies.find(
                c => c.id.toLowerCase() === (foundPanel!.createdByCompanyId || '').toLowerCase()
              );
              if (matchedComp) {
                setViewingCompany(matchedComp);
              }
              setSelectedPanel(foundPanel);
            }
            setShowScannerModal(false);
          }}
        />
      )}

      {/* Add Contractor Modal */}
      {showAddContractorModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 relative my-8">
            <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-emerald-500 via-teal-500 to-blue-600" />
            
            {/* Modal Header */}
            <div className="p-5 sm:p-6 bg-slate-900 border-b border-slate-800 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 rounded-xl">
                  <UserPlus size={20} />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black tracking-tight text-white uppercase font-display">
                    Register Licensed Contractor Agency
                  </h3>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">
                    Add a new fire protection service provider to the Bureau Compliance Directory.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddContractorModal(false)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body / Form */}
            <form onSubmit={handleAddContractorSubmit} className="p-5 sm:p-6 space-y-4">
              {addContractorError && (
                <div className="p-3 bg-rose-950/60 border border-rose-800/80 rounded-xl text-rose-300 text-xs font-mono flex items-center gap-2">
                  <AlertCircle size={16} className="shrink-0 text-rose-400" />
                  <span>{addContractorError}</span>
                </div>
              )}

              {addContractorSuccess && (
                <div className="p-3 bg-emerald-950/60 border border-emerald-800/80 rounded-xl text-emerald-300 text-xs font-mono flex items-center gap-2">
                  <CheckCircle size={16} className="shrink-0 text-emerald-400" />
                  <span>{addContractorSuccess}</span>
                </div>
              )}

              <div className="space-y-3 text-xs font-sans">
                {/* Company Name */}
                <div>
                  <label className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-300 block mb-1">
                    Company / Contractor Name <span className="text-emerald-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Garden State Fire Sprinkler & Alarm Co."
                    value={addContractorForm.companyName}
                    onChange={(e) => setAddContractorForm(prev => ({ ...prev, companyName: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700/80 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 rounded-xl text-white text-xs placeholder:text-slate-500 focus:outline-none transition-all font-sans"
                  />
                </div>

                {/* Email and Password Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-300 block mb-1">
                      Contact Email <span className="text-emerald-400">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="contractor@example.com"
                      value={addContractorForm.email}
                      onChange={(e) => setAddContractorForm(prev => ({ ...prev, email: e.target.value }))}
                      className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700/80 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 rounded-xl text-white text-xs placeholder:text-slate-500 focus:outline-none transition-all font-sans"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-300 block mb-1">
                      Account Password <span className="text-emerald-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="password123"
                      value={addContractorForm.password}
                      onChange={(e) => setAddContractorForm(prev => ({ ...prev, password: e.target.value }))}
                      className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700/80 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 rounded-xl text-white text-xs placeholder:text-slate-500 focus:outline-none transition-all font-mono"
                    />
                  </div>
                </div>

                {/* Phone & Address Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-300 block mb-1">
                      Phone Number <span className="text-emerald-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="(609) 555-0199"
                      value={addContractorForm.phone}
                      onChange={(e) => setAddContractorForm(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700/80 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 rounded-xl text-white text-xs placeholder:text-slate-500 focus:outline-none transition-all font-sans"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-300 block mb-1">
                      Office Address <span className="text-emerald-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="124 Commerce Way, Toms River, NJ"
                      value={addContractorForm.address}
                      onChange={(e) => setAddContractorForm(prev => ({ ...prev, address: e.target.value }))}
                      className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700/80 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 rounded-xl text-white text-xs placeholder:text-slate-500 focus:outline-none transition-all font-sans"
                    />
                  </div>
                </div>

                {/* NJ License Information */}
                <div className="bg-slate-950/80 border border-slate-800 p-3.5 rounded-xl space-y-2.5 pt-3">
                  <span className="text-[10px] font-mono font-bold tracking-wider text-slate-300 block uppercase">
                    State Fire License Credentials (Provide at least one)
                  </span>
                  
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] text-slate-400 font-mono block mb-0.5">Fire Alarm Lic #</label>
                      <input
                        type="text"
                        placeholder="NJ-FA-992104"
                        value={addContractorForm.licenseAlarm}
                        onChange={(e) => setAddContractorForm(prev => ({ ...prev, licenseAlarm: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700/80 rounded-lg text-xs text-white placeholder:text-slate-600 focus:outline-none font-mono focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 font-mono block mb-0.5">Sprinkler Lic #</label>
                      <input
                        type="text"
                        placeholder="NJ-SP-883201"
                        value={addContractorForm.licenseSprinkler}
                        onChange={(e) => setAddContractorForm(prev => ({ ...prev, licenseSprinkler: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700/80 rounded-lg text-xs text-white placeholder:text-slate-600 focus:outline-none font-mono focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 font-mono block mb-0.5">Hood Exhaust Lic #</label>
                      <input
                        type="text"
                        placeholder="NJ-KH-441209"
                        value={addContractorForm.licenseKitchenHood}
                        onChange={(e) => setAddContractorForm(prev => ({ ...prev, licenseKitchenHood: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700/80 rounded-lg text-xs text-white placeholder:text-slate-600 focus:outline-none font-mono focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 font-mono block mb-0.5">Kitchen Chem Lic #</label>
                      <input
                        type="text"
                        placeholder="NJ-KS-551108"
                        value={addContractorForm.licenseKitchenSuppression}
                        onChange={(e) => setAddContractorForm(prev => ({ ...prev, licenseKitchenSuppression: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700/80 rounded-lg text-xs text-white placeholder:text-slate-600 focus:outline-none font-mono focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>

              </div>

              {/* Modal Buttons */}
              <div className="flex items-center gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddContractorModal(false)}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold uppercase tracking-wider text-slate-200 rounded-xl transition-all cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingContractor}
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold uppercase tracking-wider text-xs rounded-xl transition-all cursor-pointer shadow-md shadow-emerald-950/40 flex items-center justify-center gap-2"
                >
                  {isSubmittingContractor ? (
                    <RefreshCw size={14} className="animate-spin" />
                  ) : (
                    <Plus size={15} />
                  )}
                  <span>{isSubmittingContractor ? 'Registering...' : 'Register Contractor'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* ADMIN EMAIL & BUREAU PROFILE CONFIGURATION MODAL             */}
      {/* ------------------------------------------------------------- */}
      {showAdminProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-blue-500/30 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl relative animate-in zoom-in-95 duration-200">
            <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-blue-600 via-[#2563eb] to-indigo-600" />
            
            {/* Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-[#2563eb]/20 text-blue-400 border border-[#2563eb]/40 rounded-xl">
                  <Settings size={20} />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-white text-base uppercase tracking-tight">
                    Admin Email & Bureau Profile
                  </h3>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">
                    Authority Having Jurisdiction (AHJ) Master Settings
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAdminProfileModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="flex border-b border-slate-800 bg-slate-950/50 px-5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setAdminTab('profile');
                  setAdminProfileError(null);
                  setAdminProfileSuccess(null);
                }}
                className={`flex items-center gap-2 pb-3 px-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                  adminTab === 'profile'
                    ? 'border-blue-500 text-blue-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Settings size={14} />
                <span>Bureau Profile & Email</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminTab('password');
                  setPasswordError(null);
                  setPasswordSuccess(null);
                }}
                className={`flex items-center gap-2 pb-3 px-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                  adminTab === 'password'
                    ? 'border-blue-500 text-blue-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Lock size={14} />
                <span>Security Password</span>
              </button>
            </div>

            {/* TAB 1: PROFILE & EMAIL */}
            {adminTab === 'profile' && (
              <form onSubmit={handleSaveAdminProfile} className="p-5 space-y-4">
                {adminProfileError && (
                  <div className="p-3 bg-rose-950/60 border border-rose-800/80 rounded-xl text-rose-300 text-xs flex items-center gap-2 font-mono">
                    <AlertCircle size={15} className="shrink-0 text-rose-400" />
                    <span>{adminProfileError}</span>
                  </div>
                )}

                {adminProfileSuccess && (
                  <div className="p-3 bg-emerald-950/60 border border-emerald-800/80 rounded-xl text-emerald-300 text-xs flex items-center gap-2 font-mono">
                    <CheckCircle size={15} className="shrink-0 text-emerald-400" />
                    <span>{adminProfileSuccess}</span>
                  </div>
                )}

                <div className="space-y-3">
                  {/* Admin Email */}
                  <div>
                    <label className="text-xs font-bold text-white font-mono uppercase tracking-wider block mb-1">
                      Administrative Contact Email <span className="text-blue-400">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 text-blue-400" size={15} />
                      <input
                        type="email"
                        required
                        placeholder="e.g. staffordfire260@gmail.com"
                        value={adminForm.adminEmail}
                        onChange={(e) => setAdminForm(prev => ({ ...prev, adminEmail: e.target.value }))}
                        className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 font-mono focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">
                      This email is registered with master administrative privileges for your local Bureau of Fire Prevention.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {/* Officer Name */}
                    <div>
                      <label className="text-[11px] font-bold text-slate-300 font-mono block mb-1">
                        Fire Official Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Chief Frank Stafford"
                        value={adminForm.officerName}
                        onChange={(e) => setAdminForm(prev => ({ ...prev, officerName: e.target.value }))}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 font-mono focus:outline-none focus:border-blue-500"
                      />
                    </div>

                    {/* Officer Title */}
                    <div>
                      <label className="text-[11px] font-bold text-slate-300 font-mono block mb-1">
                        Rank / Title
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Fire Official / Marshal"
                        value={adminForm.officerTitle}
                        onChange={(e) => setAdminForm(prev => ({ ...prev, officerTitle: e.target.value }))}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 font-mono focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  {/* Department Name */}
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 font-mono block mb-1">
                      Department / Bureau Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Stafford Township Bureau of Fire Prevention"
                      value={adminForm.departmentName}
                      onChange={(e) => setAdminForm(prev => ({ ...prev, departmentName: e.target.value }))}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 font-mono focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* DFS Jurisdiction Code */}
                    <div>
                      <label className="text-[11px] font-bold text-slate-300 font-mono block mb-1">
                        DFS Jurisdiction Code
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. NJ-DFS-1530"
                        value={adminForm.jurisdictionCode}
                        onChange={(e) => setAdminForm(prev => ({ ...prev, jurisdictionCode: e.target.value }))}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 font-mono focus:outline-none focus:border-blue-500"
                      />
                    </div>

                    {/* Phone */}
                    <div>
                      <label className="text-[11px] font-bold text-slate-300 font-mono block mb-1">
                        Department Phone
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. (609) 597-1000"
                        value={adminForm.phone}
                        onChange={(e) => setAdminForm(prev => ({ ...prev, phone: e.target.value }))}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 font-mono focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-3 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowAdminProfileModal(false)}
                    className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold uppercase tracking-wider text-slate-200 rounded-xl transition-all cursor-pointer text-center"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingAdminProfile}
                    className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold uppercase tracking-wider text-xs rounded-xl transition-all cursor-pointer shadow-md shadow-blue-950/40 flex items-center justify-center gap-2"
                  >
                    {isSavingAdminProfile ? (
                      <RefreshCw size={14} className="animate-spin" />
                    ) : (
                      <Check size={15} />
                    )}
                    <span>{isSavingAdminProfile ? 'Saving...' : 'Save & Sync Admin Email'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* TAB 2: PASSWORD CHANGE */}
            {adminTab === 'password' && (
              <form onSubmit={handleUpdatePassword} className="p-5 space-y-4">
                <div className="p-3 bg-blue-950/40 border border-blue-800/50 rounded-xl text-blue-300 text-xs flex items-start gap-2.5">
                  <Lock size={16} className="shrink-0 text-blue-400 mt-0.5" />
                  <div>
                    <span className="font-bold block">Set Your Administrative Security Password</span>
                    <span className="text-[11px] text-slate-400">
                      This password is used to sign into the AHJ Bureau Portal with <strong className="text-white font-mono">{adminEmail}</strong>.
                    </span>
                  </div>
                </div>

                {passwordError && (
                  <div className="p-3 bg-rose-950/60 border border-rose-800/80 rounded-xl text-rose-300 text-xs flex items-center gap-2 font-mono">
                    <AlertCircle size={15} className="shrink-0 text-rose-400" />
                    <span>{passwordError}</span>
                  </div>
                )}

                {passwordSuccess && (
                  <div className="p-3 bg-emerald-950/60 border border-emerald-800/80 rounded-xl text-emerald-300 text-xs flex items-center gap-2 font-mono">
                    <CheckCircle size={15} className="shrink-0 text-emerald-400" />
                    <span>{passwordSuccess}</span>
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-white font-mono uppercase tracking-wider block mb-1">
                      New Admin Password <span className="text-blue-400">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 text-slate-400" size={15} />
                      <input
                        type="password"
                        required
                        minLength={6}
                        placeholder="Enter new secure password (min 6 chars)"
                        value={newAdminPassword}
                        onChange={(e) => setNewAdminPassword(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 font-mono focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-white font-mono uppercase tracking-wider block mb-1">
                      Confirm New Password <span className="text-blue-400">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 text-slate-400" size={15} />
                      <input
                        type="password"
                        required
                        minLength={6}
                        placeholder="Re-type new password"
                        value={confirmAdminPassword}
                        onChange={(e) => setConfirmAdminPassword(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 font-mono focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowAdminProfileModal(false)}
                    className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold uppercase tracking-wider text-slate-200 rounded-xl transition-all cursor-pointer text-center"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={isUpdatingPassword || !newAdminPassword}
                    className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold uppercase tracking-wider text-xs rounded-xl transition-all cursor-pointer shadow-md shadow-blue-950/40 flex items-center justify-center gap-2"
                  >
                    {isUpdatingPassword ? (
                      <RefreshCw size={14} className="animate-spin" />
                    ) : (
                      <Lock size={15} />
                    )}
                    <span>{isUpdatingPassword ? 'Updating...' : 'Update Password'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Bureau Drag & Drop Report Staging Modal */}
      {showBureauUploadModal && (
        <UploadReportModal
          mode="bureau"
          panel={bureauUploadTargetPanel}
          panels={panels}
          company={bureauUploadTargetCompany}
          companies={companies}
          initialFiles={bureauDroppedFiles}
          defaultInspectorName={officerName}
          defaultLicenseNumber={jurisdictionCode}
          onClose={() => {
            setShowBureauUploadModal(false);
            setBureauDroppedFiles([]);
            setBureauUploadTargetCompany(null);
            setBureauUploadTargetPanel(null);
          }}
          onSuccess={(resolvedPanel, uploadedCount = 1) => {
            setShowBureauUploadModal(false);
            setBureauDroppedFiles([]);
            setBureauUploadTargetCompany(null);
            setBureauUploadTargetPanel(null);
            setBureauUploadToast(
              uploadedCount > 1
                ? `${uploadedCount} compliance inspection reports filed and synced to Cloud Registry!`
                : `Inspection report filed and synced${resolvedPanel ? ` under ${resolvedPanel.buildingName} (${resolvedPanel.id})` : ''}!`
            );
            fetchData(false);
          }}
        />
      )}

      {/* In-App Document & Certificate Preview Modal */}
      <DocumentViewerModal
        report={viewingDocument?.report || null}
        buildingName={viewingDocument?.buildingName}
        onClose={() => setViewingDocument(null)}
      />

    </div>
  );
}
