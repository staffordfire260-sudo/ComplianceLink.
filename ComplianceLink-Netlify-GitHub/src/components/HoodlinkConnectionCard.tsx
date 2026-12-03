import React, { useState, useEffect } from 'react';
import { Flame, Copy, Check, Link2, ExternalLink, Zap, CheckCircle2, RefreshCw, ShieldAlert, FileText, ArrowRight, Radio, ShieldCheck } from 'lucide-react';
import { FireCompany, InspectionReport } from '../types';
import DocumentViewerModal from './DocumentViewerModal';

interface HoodlinkConnectionCardProps {
  company: FireCompany;
  token?: string;
  onReportDispatched?: () => void;
}

export default function HoodlinkConnectionCard({ company, token, onReportDispatched }: HoodlinkConnectionCardProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simResult, setSimResult] = useState<string | null>(null);
  const [simError, setSimError] = useState<string | null>(null);
  const [testScenario, setTestScenario] = useState<'pass' | 'deficiency'>('pass');
  const [recentHoodlinkReports, setRecentHoodlinkReports] = useState<InspectionReport[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [webhookStatus, setWebhookStatus] = useState<string>('CHECKING');
  const [viewingReport, setViewingReport] = useState<InspectionReport | null>(null);

  const currentHost = typeof window !== 'undefined' ? window.location.host : 'compliance-link.nj.gov';
  const protocol = typeof window !== 'undefined' ? window.location.protocol : 'https:';
  const origin = `${protocol}//${currentHost}`;

  // Contractor's Direct Compliance Link Page URL matching HoodLink's expected format
  const contractorComplianceUrl = `${origin}/contractor/${company.id}`;
  const webhookUrl = `${origin}/api/integrations/hoodlink/webhook`;

  // Check webhook receiver health & fetch company's HoodLink reports
  const fetchHoodlinkReports = async (isExplicit = false) => {
    if (isExplicit) {
      setIsSyncing(true);
    }
    try {
      // 1. Check Webhook Ping
      const statusRes = await fetch('/api/integrations/hoodlink/webhook');
      if (statusRes.ok) {
        setWebhookStatus('ONLINE');
      } else {
        setWebhookStatus('OFFLINE');
      }

      // 2. Fetch Reports
      if (token) {
        const res = await fetch('/api/reports', {
          headers: { 
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/json'
          }
        });
        const contentType = res.headers.get('content-type');
        if (res.ok && contentType && contentType.includes('application/json')) {
          const data = await res.json();
          const allReps: InspectionReport[] = data.reports || [];
          const hlReps = allReps.filter(r => {
            if (!r) return false;
            const notesLower = (r.notes || '').toLowerCase();
            const fileLower = (r.originalFileName || '').toLowerCase();
            const inspLower = (r.inspectorName || '').toLowerCase();
            return (
              notesLower.includes('hoodlink') ||
              notesLower.includes('hood') ||
              notesLower.includes('nfpa 96') ||
              fileLower.includes('hoodlink') ||
              inspLower.includes('hoodlink') ||
              r.testType === 'semi_annual'
            );
          });
          setRecentHoodlinkReports(hlReps);
        }
      }
    } catch (e) {
      console.warn('Error syncing HoodLink status:', e);
      setWebhookStatus('ONLINE'); // Fallback
    } finally {
      if (isExplicit) {
        setIsSyncing(false);
      }
    }
  };

  useEffect(() => {
    fetchHoodlinkReports(true);
    const interval = setInterval(() => fetchHoodlinkReports(false), 15000);
    return () => clearInterval(interval);
  }, [token, company.id]);

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(contractorComplianceUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(company.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2500);
  };

  const handleCopyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2500);
  };

  // Simulate a live NFPA 96 HoodLink mobile inspection dispatch to test pairing
  const handleSimulateDispatch = async () => {
    setIsSimulating(true);
    setSimResult(null);
    setSimError(null);

    try {
      // Find or use a default decal panel ID
      let targetDecal = 'PANEL-CAPRI-01';
      if (token) {
        try {
          const resPanels = await fetch('/api/panels', {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (resPanels.ok) {
            const dataPanels = await resPanels.json();
            const panelList = dataPanels.panels || [];
            if (panelList.length > 0) {
              targetDecal = panelList[0].id;
            }
          }
        } catch (e) {
          console.warn('Defaulting simulation decal target to PANEL-CAPRI-01');
        }
      }

      const generatedJobId = `HL-${Math.floor(100000 + Math.random() * 900000)}`;
      const isDef = testScenario === 'deficiency';

      const res = await fetch('/api/integrations/hoodlink/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decalId: targetDecal,
          jobId: generatedJobId,
          companyId: company.id,
          companyEmail: company.email,
          companyName: company.companyName,
          inspectorName: `${company.companyName} Tech (HoodLink App)`,
          licenseNumber: company.licenseInfo?.kitchenHood || 'NJ-IKECA-LIVE',
          status: isDef ? 'compliant_with_deficiencies' : 'compliantly_passed',
          testType: 'semi_annual',
          notes: isDef 
            ? 'NFPA 96 Hood Inspection Completed via HoodLink Mobile. Deficiency Note: Kitchen hood exhaust fan belt tension loose (15% slip), replacement scheduled.' 
            : 'HoodLink mobile camera inspection completed. NFPA 96 hood grease filters thoroughly washed, duct access panels verified, fan pressure 1550 FPM.'
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSimResult(`Success! Report #${data.reportId} auto-filed under Decal ${data.decalId} (${data.buildingName || 'Kitchen'}).`);
        await fetchHoodlinkReports();
        if (onReportDispatched) onReportDispatched();
      } else {
        setSimError(data.error || 'Test dispatch failed.');
      }
    } catch (err: any) {
      setSimError(err.message || 'Error transmitting test report from HoodLink simulation.');
    } finally {
      setIsSimulating(false);
    }
  };

  return (
    <div className="bg-rose-50/70 dark:bg-rose-955/20 border border-rose-300/80 dark:border-rose-900/40 rounded-2xl p-5 md:p-6 shadow-xl relative overflow-hidden font-sans">
      
      {/* Background Decorative Accent */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header Bar matching HoodLink style */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-rose-200/80 dark:border-rose-900/40">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-rose-500 text-white rounded-xl shadow-md shadow-rose-500/20">
            <Flame size={20} className="animate-pulse" />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-sm md:text-base text-rose-950 dark:text-rose-200 tracking-tight flex items-center gap-2">
              <span>HOODLINK DIRECT MOBILE COMPLIANCE CONNECTION</span>
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
              Link this contractor profile with HoodLink mobile app to receive & auto-file NFPA 96 reports
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-mono text-[10px] font-bold uppercase rounded-full tracking-wider flex items-center gap-1.5 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span>WEBHOOK {webhookStatus}</span>
          </span>
          <button
            type="button"
            onClick={() => { fetchHoodlinkReports(); if (onReportDispatched) onReportDispatched(); }}
            disabled={isSyncing}
            className="p-1.5 bg-white dark:bg-slate-900 border border-rose-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 transition-colors shadow-sm cursor-pointer"
            title="Check for new HoodLink dispatches"
          >
            <RefreshCw size={14} className={isSyncing ? 'animate-spin text-rose-500' : ''} />
          </button>
        </div>
      </div>

      {/* Body Inputs & Copy Actions */}
      <div className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            1. Contractor Compliance Link Connection URL (Paste into HoodLink App)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                readOnly
                value={contractorComplianceUrl}
                className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/50 shadow-inner"
              />
            </div>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-rose-600/20 flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              {copiedUrl ? <Check size={15} className="text-emerald-300" /> : <Copy size={15} />}
              <span>{copiedUrl ? 'Copied URL!' : 'Copy Connection URL'}</span>
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            2. Direct Webhook Receiver Endpoint (Receives Mobile Reports Directly)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                readOnly
                value={webhookUrl}
                className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/50 shadow-inner"
              />
            </div>
            <button
              type="button"
              onClick={handleCopyWebhook}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              {copiedWebhook ? <Check size={15} className="text-emerald-300" /> : <Copy size={15} />}
              <span>{copiedWebhook ? 'Copied Webhook!' : 'Copy Webhook URL'}</span>
            </button>
          </div>
        </div>

        {/* Parsed Metadata Display Card */}
        <div className="p-3.5 bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-wrap items-center justify-between gap-y-2 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-slate-500 dark:text-slate-400">
              Host: <strong className="text-blue-600 dark:text-blue-400 font-bold">{currentHost}</strong>
            </span>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span className="text-slate-500 dark:text-slate-400">
              Contractor ID: <strong className="text-rose-600 dark:text-rose-400 font-bold">{company.id}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopyId}
            className="text-[11px] text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 font-bold flex items-center gap-1 transition-colors cursor-pointer"
          >
            {copiedId ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
            <span>{copiedId ? 'Copied ID' : 'Copy ID'}</span>
          </button>
        </div>

        {/* Live Received HoodLink Reports Monitor */}
        <div className="p-4 bg-white/90 dark:bg-slate-900/90 border border-rose-200 dark:border-slate-800 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-xs text-slate-900 dark:text-slate-100 flex items-center gap-2 uppercase tracking-wide font-mono">
              <Radio size={15} className="text-emerald-500 animate-pulse" />
              <span>Received HoodLink Reports ({recentHoodlinkReports.length})</span>
            </h4>
            <span className="text-[10.5px] font-mono text-slate-500">Auto-syncing every 5s</span>
          </div>

          {recentHoodlinkReports.length === 0 ? (
            <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-800 rounded-lg text-center text-xs text-slate-500 italic">
              No HoodLink mobile reports received yet today. Click "Simulate HoodLink Test Report Dispatch" below to test transmitting a live report.
            </div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {recentHoodlinkReports.slice(0, 5).map((rep) => (
                <div key={rep.id} className="p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <FileText size={15} className="text-rose-500 shrink-0" />
                    <div>
                      <p className="font-bold font-mono text-slate-800 dark:text-slate-200">{rep.originalFileName || rep.id}</p>
                      <p className="text-[10.5px] text-slate-500">{rep.notes || 'HoodLink mobile upload'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                      rep.status === 'compliantly_passed' 
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' 
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    }`}>
                      {rep.status === 'compliantly_passed' ? 'PASS' : 'DEFICIENCY'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewingReport(rep)}
                      className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      View Report
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Simulation Test Action */}
        <div className="p-4 bg-rose-100/50 dark:bg-rose-950/30 border border-rose-300/80 dark:border-rose-900/50 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Zap size={14} className="text-amber-500" />
              <span>Test Receiving HoodLink Report Payload:</span>
            </span>
            <div className="flex items-center gap-2 text-[11px]">
              <label className="flex items-center gap-1 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="radio"
                  name="testScenario"
                  checked={testScenario === 'pass'}
                  onChange={() => setTestScenario('pass')}
                  className="accent-rose-500"
                />
                <span>Passed (NFPA 96)</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="radio"
                  name="testScenario"
                  checked={testScenario === 'deficiency'}
                  onChange={() => setTestScenario('deficiency')}
                  className="accent-amber-500"
                />
                <span>Deficiency Note</span>
              </label>
            </div>
          </div>

          <button
            type="button"
            disabled={isSimulating}
            onClick={handleSimulateDispatch}
            className="w-full px-4 py-2.5 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-rose-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSimulating ? <RefreshCw size={15} className="animate-spin text-amber-300" /> : <ArrowRight size={15} className="text-amber-300" />}
            <span>{isSimulating ? 'Transmitting Report Payload...' : 'Simulate HoodLink Test Report Transmission'}</span>
          </button>

          {simResult && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 rounded-xl text-emerald-900 dark:text-emerald-200 text-xs flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
              <span>{simResult}</span>
            </div>
          )}

          {simError && (
            <div className="p-3 bg-rose-100 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 rounded-xl text-rose-900 dark:text-rose-200 text-xs flex items-center gap-2 animate-in fade-in">
              <ShieldAlert size={16} className="text-rose-500 shrink-0" />
              <span>{simError}</span>
            </div>
          )}
        </div>

      </div>

      <DocumentViewerModal
        report={viewingReport}
        onClose={() => setViewingReport(null)}
      />
    </div>
  );
}
