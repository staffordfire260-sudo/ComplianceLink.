import { uploadReport } from '../utils/chunkedReports';
import { useState, useRef, DragEvent, ChangeEvent, FormEvent, useEffect } from 'react';
import {
  Upload,
  X,
  FileText,
  CheckCircle,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  Link2,
  Zap,
  ShieldCheck,
  Building2,
  MapPin,
  Plus,
  Check,
  Briefcase
} from 'lucide-react';
import {
  AlarmPanelActive,
  FireCompany,
  TestType,
  TEST_TYPE_LABELS,
  ReportStatus,
  REPORT_STATUS_LABELS,
  SystemType,
  SYSTEM_TYPE_LABELS
} from '../types';
import { filterValidReportFiles, parseReportHintsFromFilename } from '../utils/reportDropHelper';

interface UploadReportModalProps {
  panel?: AlarmPanelActive | null;
  panels: AlarmPanelActive[];
  token?: string;
  mode?: 'contractor' | 'bureau';
  company?: FireCompany | null;
  companies?: FireCompany[];
  initialFiles?: File[];
  defaultInspectorName?: string;
  defaultLicenseNumber?: string;
  onClose: () => void;
  onSuccess: (selectedOrUpdatedPanel?: AlarmPanelActive, uploadedCount?: number) => void;
  onOpenNewFacilityModal?: () => void;
}

export default function UploadReportModal({
  panel,
  panels,
  token = '',
  mode = 'contractor',
  company = null,
  companies = [],
  initialFiles = [],
  defaultInspectorName,
  defaultLicenseNumber,
  onClose,
  onSuccess
}: UploadReportModalProps) {
  const isBureau = mode === 'bureau';

  // Bureau optional contractor attribution
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(
    company?.id || panel?.createdByCompanyId || ''
  );

  // Filter panels when Bureau has picked a specific contractor (unless panel explicitly passed or all selected)
  const availablePanels = isBureau && selectedCompanyId
    ? panels.filter(p => p.createdByCompanyId === selectedCompanyId || p.id === panel?.id)
    : panels;

  // Facility mode: 'existing' | 'new'
  const [facilityMode, setFacilityMode] = useState<'existing' | 'new'>(
    panel ? 'existing' : (availablePanels.length > 0 ? 'existing' : 'new')
  );

  // Method tab: 'file' | 'hoodlink'
  const [activeTab, setActiveTab] = useState<'file' | 'hoodlink'>('file');

  // Selected existing panel ID
  const [selectedPanelId, setSelectedPanelId] = useState<string>(
    panel?.id || (availablePanels.length > 0 ? availablePanels[0].id : '')
  );

  // New facility fields
  const [newBuildingName, setNewBuildingName] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newCity, setNewCity] = useState('Manahawkin');
  const [newPostalCode, setNewPostalCode] = useState('08050');
  const [newSystemType, setNewSystemType] = useState<SystemType>('commercial_hood');
  const [newFloorLocation, setNewFloorLocation] = useState('Main Kitchen Exhaust');

  // Existing facility active details
  const selectedPanel = availablePanels.find(p => p.id === selectedPanelId) || panels.find(p => p.id === selectedPanelId) || panel || null;

  // Report fields
  const [testDate, setTestDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [testType, setTestType] = useState<TestType>('annual');
  const [status, setStatus] = useState<ReportStatus>('compliantly_passed');
  const [inspectorName, setInspectorName] = useState<string>(
    defaultInspectorName || (isBureau ? 'Chief Frank Stafford' : 'Nick')
  );
  const [licenseNumber, setLicenseNumber] = useState<string>(
    defaultLicenseNumber || (isBureau ? 'NJ-DFS-1530' : 'NFPA')
  );
  const [notes, setNotes] = useState<string>('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  // HoodLink specific state
  const [hoodlinkJobId, setHoodlinkJobId] = useState<string>('');
  const [isSyncingHoodlink, setIsSyncingHoodlink] = useState(false);
  const [hoodlinkSyncedData, setHoodlinkSyncedData] = useState<any | null>(null);

  // Flow statuses
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);

  // Apply smart filename hints on dropped files
  const applyFilesWithHints = (incomingFiles: File[], replaceExisting = false) => {
    const { validFiles, errors } = filterValidReportFiles(incomingFiles);
    if (errors.length > 0) {
      setErrorMsg(errors[0]);
    } else {
      setErrorMsg(null);
    }

    if (validFiles.length === 0) return;

    setSelectedFiles(prev => {
      const base = replaceExisting ? [] : prev;
      const merged = [...base];
      validFiles.forEach(file => {
        const duplicate = merged.some(f => f.name === file.name && f.size === file.size);
        if (!duplicate) merged.push(file);
      });
      return merged;
    });

    // Use first file for smart metadata pre-fill
    const firstFile = validFiles[0];
    const hints = parseReportHintsFromFilename(firstFile.name, availablePanels.length > 0 ? availablePanels : panels);

    if (!panel && hints.matchedPanel) {
      setFacilityMode('existing');
      setSelectedPanelId(hints.matchedPanel.id);
    } else if (facilityMode === 'new' && !newBuildingName.trim() && hints.suggestedBuildingName.length > 2) {
      setNewBuildingName(hints.suggestedBuildingName);
    }

    if (hints.suggestedTestDate) {
      setTestDate(hints.suggestedTestDate);
    }
    if (hints.suggestedStatus) {
      setStatus(hints.suggestedStatus);
    }
    if (hints.suggestedTestType) {
      setTestType(hints.suggestedTestType);
    }
  };

  // Load initialFiles passed from drag-and-drop on dashboard
  useEffect(() => {
    if (initialFiles && initialFiles.length > 0) {
      applyFilesWithHints(initialFiles, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep selectedPanelId synchronized when Bureau contractor filter changes
  useEffect(() => {
    if (panel) return;
    if (availablePanels.length === 0) {
      setSelectedPanelId('');
      setFacilityMode('new');
    } else if (!availablePanels.some(p => p.id === selectedPanelId)) {
      setSelectedPanelId(availablePanels[0].id);
      setFacilityMode('existing');
    }
  }, [selectedCompanyId, availablePanels.length]);

  const handleFetchHoodlinkJob = async (jobToFetch?: string) => {
    const idToUse = jobToFetch || hoodlinkJobId;
    if (!idToUse.trim()) {
      setErrorMsg('Please enter a valid HoodLink Job ID or Share Code.');
      return;
    }
    setErrorMsg(null);
    setIsSyncingHoodlink(true);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/integrations/hoodlink/fetch-job', {
        method: 'POST',
        headers,
        body: JSON.stringify({ jobId: idToUse.trim() })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to sync with HoodLink servers.');
      }

      setHoodlinkSyncedData(data);
      if (data.testDate) setTestDate(data.testDate);
      if (data.testType) setTestType(data.testType);
      if (data.status) setStatus(data.status);
      if (data.inspectorName) setInspectorName(data.inspectorName);
      if (data.licenseNumber) setLicenseNumber(data.licenseNumber);
      if (data.notes) setNotes(data.notes);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error connecting to HoodLink integration service.');
    } finally {
      setIsSyncingHoodlink(false);
    }
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      applyFilesWithHints(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      applyFilesWithHints(Array.from(e.target.files));
    }
    if (e.target) {
      e.target.value = '';
    }
  };

  const removeFileAt = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const clearAllFiles = () => {
    setSelectedFiles([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!inspectorName.trim() || !licenseNumber.trim()) {
      setErrorMsg('Technician inspector name and NJ safety credentials license number are required.');
      return;
    }

    if (!testDate) {
      setErrorMsg('Please specify the date of the inspection.');
      return;
    }

    if (facilityMode === 'new' && !newBuildingName.trim()) {
      setErrorMsg('Please enter the Restaurant / Facility Name (e.g. Dolce Liberta, Capri Italian Kitchen).');
      return;
    }

    if (facilityMode === 'existing' && !selectedPanelId) {
      setErrorMsg('Please select a registered facility or switch to "+ New Location".');
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    const filesQueue: (File | null)[] = selectedFiles.length > 0 ? selectedFiles : [null];
    setUploadProgress({ current: 0, total: filesQueue.length });

    try {
      let targetPanelId = selectedPanelId;
      let resolvedPanel: AlarmPanelActive | undefined = selectedPanel || undefined;
      const selectedCompanyObj = companies.find(c => c.id === selectedCompanyId) || company;

      for (let i = 0; i < filesQueue.length; i++) {
        const currentFile = filesQueue[i];
        setUploadProgress({ current: i + 1, total: filesQueue.length });

        const formData = new FormData();
        formData.append('testDate', testDate);
        formData.append('testType', testType);
        formData.append('status', status);
        formData.append('inspectorName', inspectorName.trim());
        formData.append('licenseNumber', licenseNumber.trim().toUpperCase());
        formData.append('notes', notes.trim());

        if (currentFile) {
          formData.append('reportFile', currentFile);
        }

        const headers: Record<string, string> = {};
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }

        if (facilityMode === 'new' && i === 0) {
          formData.append('buildingName', newBuildingName.trim());
          formData.append('address', newAddress.trim() || 'Main Commercial Corridor');
          formData.append('city', newCity.trim() || 'Manahawkin');
          formData.append('postalCode', newPostalCode.trim() || '08050');
          formData.append('systemType', newSystemType);
          formData.append('floorLocation', newFloorLocation.trim() || 'Main Kitchen Exhaust');

          if (isBureau) {
            if (selectedCompanyId) formData.append('companyId', selectedCompanyId);
            if (selectedCompanyObj?.companyName) formData.append('companyName', selectedCompanyObj.companyName);
          }

          const endpoint = isBureau ? '/api/fire-prev/direct-transfer' : '/api/reports/direct-transfer';
          const res = await uploadReport(endpoint, {
            method: 'POST',
            headers,
            body: formData
          });

          const returnedData = await res.json();
          if (!res.ok) {
            throw new Error(returnedData.error || 'Failed to register new facility and file report.');
          }
          if (returnedData.panel) {
            targetPanelId = returnedData.panel.id;
            resolvedPanel = returnedData.panel;
          }
        } else {
          if (isBureau) {
            formData.append('panelId', targetPanelId);
            if (selectedCompanyId) formData.append('companyId', selectedCompanyId);
            const res = await uploadReport('/api/fire-prev/upload-report', {
              method: 'POST',
              body: formData
            });
            const returnedData = await res.json();
            if (!res.ok) {
              throw new Error(returnedData.error || `Failed to upload report (${currentFile?.name || 'record'}).`);
            }
            if (returnedData.panel) {
              resolvedPanel = returnedData.panel;
            }
          } else {
            const res = await uploadReport(`/api/panels/${targetPanelId}/reports`, {
              method: 'POST',
              headers,
              body: formData
            });
            const returnedData = await res.json();
            if (!res.ok) {
              throw new Error(returnedData.error || `Failed to submit inspection report (${currentFile?.name || 'record'}).`);
            }
          }
        }
      }

      onSuccess(resolvedPanel, filesQueue.length);
    } catch (err: any) {
      setErrorMsg(err.message || 'Server error uploading report.');
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  return (
    <div className="bg-slate-900/75 backdrop-blur-sm fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto font-sans">
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden text-slate-800 dark:text-slate-100 flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150 relative"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center shrink-0">
          <div>
            <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <span>{isBureau ? 'Bureau Direct Report Filing' : 'File Inspection Report'}</span>
              {selectedFiles.length > 1 && (
                <span className="px-2 py-0.5 text-[10px] font-mono font-black rounded-full bg-yellow-500 text-slate-950">
                  {selectedFiles.length} FILES STAGED
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Drag & drop one or multiple PDF / image scans and assign to facility decal
            </p>
          </div>
          <button
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1 px-2 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 dark:text-slate-300 rounded-xl transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Form Area */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
          {errorMsg && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900 rounded-xl text-rose-600 dark:text-rose-400 text-xs flex gap-2.5 items-start">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Bureau Contractor Selector (if in bureau mode & companies provided) */}
          {isBureau && companies.length > 0 && (
            <div className="bg-blue-950/20 border border-blue-500/30 rounded-2xl p-3.5 space-y-2">
              <label className="text-[11px] font-black text-blue-300 uppercase tracking-wider flex items-center gap-1.5">
                <Briefcase size={13} className="text-blue-400" />
                <span>Submitting / Responsible Contractor Agency</span>
              </label>
              <select
                value={selectedCompanyId}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Bureau Direct Filing (All Facilities)</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 1. Facility Assignment Mode Toggle (New Location vs Existing Decal) */}
          <div className="bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 size={14} className="text-yellow-500" />
                <span>Restaurant / Facility Destination</span>
              </label>
            </div>

            {/* Mode Tabs */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-xl">
              <button
                type="button"
                onClick={() => setFacilityMode('existing')}
                disabled={availablePanels.length === 0}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  facilityMode === 'existing'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-40'
                }`}
              >
                <Building2 size={13} />
                <span>Existing Facility ({availablePanels.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setFacilityMode('new')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  facilityMode === 'new'
                    ? 'bg-yellow-500 text-slate-950 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Plus size={13} />
                <span>+ New Location</span>
              </button>
            </div>

            {/* Existing Facility Select */}
            {facilityMode === 'existing' && (
              <div className="space-y-2 pt-1 animate-in fade-in duration-150">
                <select
                  value={selectedPanelId}
                  onChange={(e) => setSelectedPanelId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                >
                  {availablePanels.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.buildingName || 'Unnamed Facility'} — {p.address}, {p.city} [{p.id}]
                    </option>
                  ))}
                </select>

                {selectedPanel && (
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-1">
                    <span className="flex items-center gap-1 truncate">
                      <MapPin size={12} className="text-yellow-600 shrink-0" />
                      {selectedPanel.address}, {selectedPanel.city}
                    </span>
                    <span className="font-mono font-bold text-[10px] bg-slate-200 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-700 dark:text-slate-300">
                      DECAL: {selectedPanel.id}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* New Facility Creation Form */}
            {facilityMode === 'new' && (
              <div className="space-y-2.5 pt-1 animate-in fade-in duration-150">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Restaurant / Facility Name *
                  </label>
                  <input
                    type="text"
                    required={facilityMode === 'new'}
                    value={newBuildingName}
                    onChange={(e) => setNewBuildingName(e.target.value)}
                    placeholder="e.g. Dolce Liberta / Stafford Diner"
                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                      Street Address
                    </label>
                    <input
                      type="text"
                      value={newAddress}
                      onChange={(e) => setNewAddress(e.target.value)}
                      placeholder="e.g. 78 Flipper Ave"
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                      City / Municipality
                    </label>
                    <input
                      type="text"
                      value={newCity}
                      onChange={(e) => setNewCity(e.target.value)}
                      placeholder="e.g. Manahawkin"
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                      System Type Category
                    </label>
                    <select
                      value={newSystemType}
                      onChange={(e) => setNewSystemType(e.target.value as SystemType)}
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    >
                      {Object.entries(SYSTEM_TYPE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>{v.split('(')[0]}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                      Riser / Hood Location
                    </label>
                    <input
                      type="text"
                      value={newFloorLocation}
                      onChange={(e) => setNewFloorLocation(e.target.value)}
                      placeholder="e.g. Main Kitchen Hood"
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. File Upload or HoodLink Sync */}
          <div className="space-y-2.5">
            {!isBureau && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => { setActiveTab('file'); setErrorMsg(null); }}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    activeTab === 'file'
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Upload size={14} />
                  <span>PDF / Scan Document</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setActiveTab('hoodlink'); setErrorMsg(null); }}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    activeTab === 'hoodlink'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/30'
                  }`}
                >
                  <Zap size={14} className="text-amber-300 animate-pulse" />
                  <span>HoodLink Direct Sync</span>
                </button>
              </div>
            )}

            {/* File drag-and-drop (Always allows dropping more files!) */}
            {activeTab === 'file' && (
              <div className="space-y-2.5">
                {selectedFiles.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Staged Report Files ({selectedFiles.length})
                      </span>
                      {selectedFiles.length > 1 && (
                        <button
                          type="button"
                          onClick={clearAllFiles}
                          className="text-[10px] font-mono font-bold text-rose-500 hover:underline cursor-pointer"
                        >
                          Clear All
                        </button>
                      )}
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {selectedFiles.map((file, idx) => (
                        <div
                          key={`${file.name}-${file.size}-${idx}`}
                          className="p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="p-1.5 bg-rose-100 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-lg shrink-0">
                              <FileText size={16} />
                            </div>
                            <div className="min-w-0 font-mono text-xs">
                              <p className="font-bold text-slate-900 dark:text-slate-100 truncate">{file.name}</p>
                              <p className="text-slate-400 text-[10px]">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFileAt(idx)}
                            className="p-1 px-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded transition-colors cursor-pointer shrink-0"
                            title="Remove file"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl ${
                    selectedFiles.length > 0 ? 'p-3.5' : 'p-5'
                  } text-center cursor-pointer transition-all flex flex-col items-center justify-center ${
                    isDragging
                      ? 'border-yellow-500 bg-yellow-500/15 ring-4 ring-yellow-500/20'
                      : 'border-slate-300 dark:border-slate-700 hover:border-yellow-500 bg-slate-50 dark:bg-slate-950/40'
                  }`}
                >
                  <input
                    type="file"
                    multiple
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                  />
                  <Upload size={selectedFiles.length > 0 ? 18 : 22} className="text-yellow-600 dark:text-yellow-400 mb-1" />
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {isDragging
                      ? 'Drop PDF / image reports to add them'
                      : selectedFiles.length > 0
                        ? 'Drag & drop more reports or click to add files'
                        : 'Drag & drop inspection reports or click to browse'}
                  </p>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                    Supports multiple PDF, JPG, PNG, WEBP files up to {isBureau ? 2 : 50}MB each
                  </p>
                </div>
              </div>
            )}

            {/* HoodLink API box */}
            {activeTab === 'hoodlink' && !isBureau && (
              <div className="p-4 bg-gradient-to-br from-blue-900/20 via-blue-950/10 to-slate-900 border border-blue-500/30 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-blue-600 text-white rounded-lg">
                      <Link2 size={16} />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-blue-900 dark:text-blue-100 uppercase tracking-wider">HoodLink NFPA 96 Auto-Bridge</h4>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400">Import job results & photo logs directly from HoodLink</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="e.g. HL-2026-9912"
                      value={hoodlinkJobId}
                      onChange={(e) => setHoodlinkJobId(e.target.value)}
                      className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={isSyncingHoodlink}
                      onClick={() => handleFetchHoodlinkJob()}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {isSyncingHoodlink ? <RefreshCw size={14} className="animate-spin" /> : <Zap size={14} />}
                      <span>Fetch</span>
                    </button>
                  </div>
                </div>

                {hoodlinkSyncedData && (
                  <div className="p-3 bg-emerald-950/40 border border-emerald-500/40 rounded-xl text-xs text-emerald-200 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                      <ShieldCheck size={16} />
                      <span>Loaded HoodLink Report: {hoodlinkSyncedData.jobId}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Inspection Date & Cycle */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">Inspection Date</label>
              <input
                type="date"
                required
                max={new Date().toISOString().split('T')[0]}
                value={testDate}
                onChange={(e) => setTestDate(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-xs focus:outline-none focus:ring-2 focus:ring-yellow-500 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">Inspection Cycle</label>
              <select
                value={testType}
                onChange={(e) => setTestType(e.target.value as TestType)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-yellow-500 text-slate-900 dark:text-white"
              >
                {Object.entries(TEST_TYPE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* 4. Compliance Status Outcome */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">Compliance Status Outcome</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {Object.entries(REPORT_STATUS_LABELS).map(([key, val]) => (
                <label
                  key={key}
                  className={`flex items-center justify-between p-2.5 border rounded-xl cursor-pointer transition-all ${
                    status === key
                      ? `${val.bg} ${val.border} ring-2 ring-yellow-500/20`
                      : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <input
                      type="radio"
                      name="reportStatus"
                      value={key}
                      checked={status === key}
                      onChange={() => setStatus(key as ReportStatus)}
                      className="text-yellow-500 focus:ring-transparent focus:ring-offset-0"
                    />
                    <span className={`text-[11px] font-bold truncate ${val.color}`}>{val.label}</span>
                  </div>
                  {key === 'compliantly_passed' && <CheckCircle size={14} className="text-emerald-500 shrink-0" />}
                  {key === 'compliant_with_deficiencies' && <AlertTriangle size={14} className="text-amber-500 shrink-0" />}
                  {key === 'non_compliant_failed' && <AlertCircle size={14} className="text-rose-500 shrink-0" />}
                </label>
              ))}
            </div>
          </div>

          {/* 5. Technician Name & Credential */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                {isBureau ? 'Inspector / Official Name' : 'Technician Name'}
              </label>
              <input
                type="text"
                required
                placeholder="Frank Harrison"
                value={inspectorName}
                onChange={(e) => setInspectorName(e.target.value)}
                className="w-full px-3.5 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-yellow-500 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">Licensing / Credential ID</label>
              <input
                type="text"
                required
                placeholder="NFPA 96 / NJ-DFS"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                className="w-full px-3.5 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-yellow-500 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* 6. Notes description */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">Inspection Notes & Remediation (Optional)</label>
            <textarea
              rows={2}
              placeholder="Record deficiency details, cleanings performed, tags applied, or parts serviced..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-yellow-500 text-slate-900 dark:text-white placeholder:text-slate-400"
            />
          </div>
        </form>

        {/* Footer actions */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex gap-3 shrink-0">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-xl font-bold text-slate-700 border border-slate-200 hover:bg-slate-100 dark:text-slate-300 dark:border-slate-800 dark:hover:bg-slate-800 text-xs transition-colors cursor-pointer text-center"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSubmit}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-bold bg-yellow-500 hover:bg-yellow-400 text-slate-950 text-xs uppercase tracking-wider transition-all focus:ring-4 focus:ring-yellow-400/35 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            {isSubmitting ? (
              <>
                <RefreshCw size={14} className="animate-spin" />
                <span>
                  {uploadProgress && uploadProgress.total > 1
                    ? `Uploading ${uploadProgress.current}/${uploadProgress.total}...`
                    : 'Uploading...'}
                </span>
              </>
            ) : (
              <>
                <Check size={14} />
                <span>
                  {selectedFiles.length > 1
                    ? `Submit ${selectedFiles.length} Reports`
                    : 'Submit to Registry'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
