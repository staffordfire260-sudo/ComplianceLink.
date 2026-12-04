import React from 'react';
import { Trash2, AlertTriangle, X, RefreshCw } from 'lucide-react';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  isLoading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export default function ConfirmDeleteModal({
  isOpen,
  title,
  message,
  confirmText = 'Delete Permanently',
  isLoading = false,
  onConfirm,
  onClose,
}: ConfirmDeleteModalProps) {
  if (!isOpen) return null;

  return (
    <div className="bg-slate-950/70 backdrop-blur-sm fixed inset-0 z-50 flex items-center justify-center p-4 font-sans animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full shadow-2xl border border-rose-500/30 dark:border-rose-900/40 overflow-hidden text-slate-800 dark:text-slate-100 animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-rose-500/10 via-rose-500/5 to-transparent border-b border-rose-100 dark:border-rose-900/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-rose-500/20 text-rose-600 dark:text-rose-400 rounded-xl border border-rose-500/30">
              <Trash2 size={20} />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">{title}</h3>
              <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold uppercase tracking-wider">IRREVERSIBLE REGISTRY ACTION</p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isLoading}
            className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 rounded-lg transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4">
          <div className="p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/40 rounded-xl flex items-start gap-3">
            <AlertTriangle size={20} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <p className="text-xs text-rose-900 dark:text-rose-200 leading-relaxed font-medium">
              {message}
            </p>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Once confirmed, this record will be permanently purged from the active state compliance database.
          </p>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200/80 dark:border-slate-800 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2.5 text-xs bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold transition-all cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className="px-5 py-2.5 text-xs bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-xl font-bold transition-all shadow-md shadow-rose-600/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isLoading ? <RefreshCw size={14} className="animate-spin" /> : <Trash2 size={14} />}
            <span>{isLoading ? 'Deleting...' : confirmText}</span>
          </button>
        </div>

      </div>
    </div>
  );
}
