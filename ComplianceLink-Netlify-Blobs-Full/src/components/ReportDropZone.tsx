import { useState, useRef, DragEvent, ChangeEvent } from 'react';
import { Upload, FileText, AlertCircle } from 'lucide-react';
import { filterValidReportFiles } from '../utils/reportDropHelper';

interface ReportDropZoneProps {
  onFilesDropped: (files: File[]) => void;
  variant?: 'contractor' | 'bureau';
  compact?: boolean;
  title?: string;
  subtitle?: string;
  buttonLabel?: string;
}

export default function ReportDropZone({
  onFilesDropped,
  variant = 'contractor',
  compact = false,
  title = 'Drag & Drop Inspection Reports Here',
  subtitle = 'Drop one or multiple PDF, JPG, PNG, or WEBP compliance reports (up to 50MB each)',
  buttonLabel = 'Browse Files'
}: ReportDropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [dropError, setDropError] = useState<string | null>(null);
  const dragDepthRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const { validFiles, errors } = filterValidReportFiles(fileList);
    if (errors.length > 0) {
      setDropError(errors[0]);
    } else {
      setDropError(null);
    }
    if (validFiles.length > 0) {
      onFilesDropped(validFiles);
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
    handleFiles(e.dataTransfer.files);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFiles(e.target.files);
    if (e.target) {
      e.target.value = '';
    }
  };

  const isBureau = variant === 'bureau';

  const containerClasses = isBureau
    ? isDragging
      ? 'border-blue-400 bg-blue-500/15 ring-4 ring-blue-500/20 scale-[1.005]'
      : 'border-blue-500/35 bg-slate-900/80 hover:border-blue-400/70 hover:bg-slate-900/95'
    : isDragging
      ? 'border-yellow-400 bg-yellow-500/15 ring-4 ring-yellow-500/20 scale-[1.005]'
      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 hover:border-yellow-500 dark:hover:border-yellow-500/70';

  const iconWrapClasses = isBureau
    ? isDragging
      ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30'
      : 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
    : isDragging
      ? 'bg-yellow-500 text-slate-950 shadow-lg shadow-yellow-500/30'
      : 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border border-yellow-500/20';

  const buttonClasses = isBureau
    ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-950/30'
    : 'bg-yellow-500 hover:bg-yellow-400 text-slate-950 shadow-sm';

  return (
    <div className="space-y-2">
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl transition-all cursor-pointer select-none ${
          compact ? 'px-4 py-3.5' : 'px-5 py-5'
        } ${containerClasses}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
          onChange={handleInputChange}
          className="hidden"
        />

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3.5 text-center sm:text-left">
          <div className="flex flex-col sm:flex-row items-center gap-3.5 min-w-0">
            <div className={`p-3 rounded-xl transition-transform shrink-0 ${isDragging ? 'scale-110' : ''} ${iconWrapClasses}`}>
              {isDragging ? <FileText size={20} /> : <Upload size={20} />}
            </div>
            <div className="min-w-0">
              <p className={`font-display font-bold text-xs sm:text-sm ${isBureau ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                {isDragging ? 'Release to Stage Reports for Filing' : title}
              </p>
              <p className={`text-[11px] mt-0.5 font-mono ${isBureau ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>
                {subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${buttonClasses}`}
          >
            <Upload size={13} />
            <span>{buttonLabel}</span>
          </button>
        </div>
      </div>

      {dropError && (
        <div className="px-3.5 py-2 bg-rose-950/40 border border-rose-800/60 rounded-xl text-rose-300 text-xs flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertCircle size={14} className="shrink-0 text-rose-400" />
            <span>{dropError}</span>
          </span>
          <button
            type="button"
            onClick={() => setDropError(null)}
            className="text-rose-400 hover:text-white font-bold cursor-pointer px-1"
          >
            &times;
          </button>
        </div>
      )}
    </div>
  );
}
