import { useEffect, useState } from 'react';
import { X, Download, ExternalLink, FileText, AlertCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { InspectionReport, REPORT_STATUS_LABELS } from '../types';

interface DocumentViewerModalProps {
  report: InspectionReport | null;
  buildingName?: string;
  onClose: () => void;
}

export default function DocumentViewerModal({ report, buildingName, onClose }: DocumentViewerModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [contentType, setContentType] = useState<string>('application/pdf');
  const [docSource, setDocSource] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!report) {
      setBlobUrl(null);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;

    async function loadDocument() {
      setLoading(true);
      setError(null);
      setBlobUrl(null);
      setDocSource(null);

      try {
        const res = await fetch(`/api/reports/download/${encodeURIComponent(report!.id)}`);
        if (!res.ok) {
          let errMsg = `Could not load document (HTTP ${res.status}).`;
          try {
            const errJson = await res.json();
            if (errJson?.error) errMsg = errJson.error;
          } catch {}
          throw new Error(errMsg);
        }

        const headerType = (res.headers.get('content-type') || 'application/pdf').split(';')[0].trim().toLowerCase();
        const headerSource = res.headers.get('x-document-source');
        if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(headerType)) {
          throw new Error('The server did not return a supported inspection document. Check the API deployment or re-upload the original file.');
        }
        const blob = await res.blob();
        if (!blob.size) throw new Error('The attachment is empty. Please re-upload the original report.');
        if (cancelled) return;

        objectUrl = URL.createObjectURL(blob);
        setContentType(headerType || blob.type || 'application/pdf');
        setDocSource(headerSource);
        setBlobUrl(objectUrl);
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || 'Unable to load the requested compliance document.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadDocument();

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [report?.id, reloadTick]);

  if (!report) return null;

  const isImage = contentType.startsWith('image/');
  const downloadFileName =
    docSource === 'generated-certificate'
      ? `${(report.originalFileName || report.panelId || 'Compliance_Report').replace(/\.[^.]+$/, '')}.pdf`
      : report.originalFileName || report.fileName || `${report.panelId}_report.pdf`;
  const badge = REPORT_STATUS_LABELS[report.status] || REPORT_STATUS_LABELS.non_compliant_failed;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-800/90 border-b border-slate-700 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-amber-500/15 border border-amber-500/30 rounded-xl text-amber-400 shrink-0">
              <FileText size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate">
                {report.originalFileName || `Inspection Certificate (${report.panelId})`}
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400 mt-0.5">
                {buildingName && <span className="text-slate-300 font-semibold">{buildingName}</span>}
                <span>Tag: {report.panelId}</span>
                <span>•</span>
                <span>Date: {report.testDate}</span>
                <span>•</span>
                <span className={`font-bold ${badge.color}`}>{badge.label}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {blobUrl && (
              <>
                <a
                  href={blobUrl}
                  download={downloadFileName}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  <Download size={14} />
                  <span>Download</span>
                </a>
                <a
                  href={`/api/reports/download/${encodeURIComponent(report.id)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  <ExternalLink size={13} />
                  <span className="hidden sm:inline">New Tab</span>
                </a>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-slate-700 transition-colors cursor-pointer"
              aria-label="Close document viewer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Info banner if regenerated digital compliance certificate */}
        {docSource === 'generated-certificate' && (
          <div className="px-5 py-2 bg-blue-950/60 border-b border-blue-800/50 text-[11px] text-blue-200 flex items-center gap-2 shrink-0">
            <ShieldCheck size={14} className="text-blue-400 shrink-0" />
            <span>
              Displaying a generated record summary, not the original inspection attachment.
            </span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-auto p-4 sm:p-5 bg-slate-950/80">
          {loading && (
            <div className="flex flex-col items-center justify-center h-[55vh] text-slate-400 gap-3">
              <RefreshCw size={24} className="animate-spin text-amber-400" />
              <p className="text-xs font-mono uppercase tracking-wider">Loading compliance document...</p>
            </div>
          )}

          {!loading && error && (
            <div className="flex flex-col items-center justify-center h-[45vh] text-center gap-3 p-6">
              <div className="p-3 bg-red-950/60 border border-red-500/40 rounded-2xl text-red-300 max-w-md space-y-2">
                <div className="flex items-center justify-center gap-2 font-bold text-sm">
                  <AlertCircle size={18} className="text-red-400" />
                  <span>Could Not Open Document</span>
                </div>
                <p className="text-xs text-red-200/90">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => setReloadTick(t => t + 1)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <RefreshCw size={13} />
                <span>Retry</span>
              </button>
            </div>
          )}

          {!loading && !error && blobUrl && (
            <div className="space-y-3">
              {isImage ? (
                <div className="flex items-center justify-center bg-slate-900 rounded-2xl border border-slate-800 p-3">
                  <img
                    src={blobUrl}
                    alt={report.originalFileName || 'Inspection Attachment'}
                    className="max-h-[65vh] w-auto max-w-full rounded-xl object-contain shadow-lg"
                  />
                </div>
              ) : (
                <object
                  data={blobUrl}
                  type="application/pdf"
                  className="w-full h-[64vh] rounded-2xl border border-slate-800 bg-white"
                >
                  <iframe
                    src={blobUrl}
                    title={report.originalFileName || 'Compliance PDF Document'}
                    className="w-full h-[64vh] rounded-2xl border border-slate-800 bg-white"
                  />
                  <div className="p-6 text-center space-y-3 text-slate-300">
                    <p className="text-xs">Inline PDF preview is not supported by this browser view.</p>
                    <a
                      href={blobUrl}
                      download={downloadFileName}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold"
                    >
                      <Download size={14} />
                      <span>Download PDF Document</span>
                    </a>
                  </div>
                </object>
              )}

              <p className="text-xs text-slate-400 text-center">If the preview is blank, use New Tab or Download to open the original document directly.</p>
              {/* Record Details Footer Strip */}
              <div className="p-3.5 bg-slate-900 border border-slate-800 rounded-2xl text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
                  <span>
                    Inspector: <strong className="text-white">{report.inspectorName}</strong>
                  </span>
                  <span className="text-slate-600">|</span>
                  <span>
                    License: <strong className="text-white">{report.licenseNumber}</strong>
                  </span>
                </div>
                {report.notes && (
                  <p className="text-slate-400 text-[11px] italic w-full sm:w-auto">
                    "{report.notes}"
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
