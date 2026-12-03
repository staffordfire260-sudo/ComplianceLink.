import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode, Copy, Check, Printer, Download, ExternalLink, ShieldCheck } from 'lucide-react';
import { FireCompany } from '../types';
import { buildContractorScanUrl } from '../utils/qrCodeHelper';

interface ContractorQRCodeCardProps {
  company: FireCompany;
  onOpenPlacardModal?: () => void;
  className?: string;
  compact?: boolean;
}

export default function ContractorQRCodeCard({ company, onOpenPlacardModal, className = '', compact = false }: ContractorQRCodeCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [qrLoaded, setQrLoaded] = useState(false);

  // Construct official scan URL using robust public preview URL resolver embedding company name
  const scanUrl = buildContractorScanUrl(company.id, company.companyName);

  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(
        canvasRef.current,
        scanUrl,
        {
          width: compact ? 110 : 130,
          margin: 1,
          color: {
            dark: '#0f172a', // Slate 900
            light: '#ffffff',
          },
        },
        (error) => {
          if (error) console.error('Failed to generate contractor QR code:', error);
          else setQrLoaded(true);
        }
      );
    }
  }, [company.id, scanUrl, compact]);

  const copyScanUrl = () => {
    navigator.clipboard.writeText(scanUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleDownloadPNG = () => {
    if (canvasRef.current) {
      const url = canvasRef.current.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `contractor-qr-${company.id}.png`;
      link.href = url;
      link.click();
    }
  };

  return (
    <div className={`bg-slate-950/80 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4 text-white shadow-xl relative overflow-hidden font-sans ${className}`}>
      
      {/* QR Canvas Frame */}
      <div className="relative p-2 bg-white rounded-xl border-2 border-yellow-500/80 shadow-md shrink-0 group flex items-center justify-center">
        <canvas ref={canvasRef} className="rounded" />
        <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl flex items-center justify-center gap-1 pointer-events-none">
          <QrCode size={20} className="text-yellow-400 animate-pulse" />
        </div>
      </div>

      {/* Info & Action Column */}
      <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
        <div className="flex items-center justify-center sm:justify-start gap-1.5">
          <span className="px-2 py-0.5 bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 text-[9px] font-mono font-bold uppercase rounded tracking-wider flex items-center gap-1">
            <ShieldCheck size={11} /> UNIQUE CONTRACTOR QR CODE
          </span>
        </div>

        <div>
          <h4 className="text-xs font-bold text-slate-200 line-clamp-1">{company.companyName}</h4>
          <p className="text-[10px] font-mono text-slate-400 mt-0.5">
            ID: <span className="text-yellow-400 font-bold">{company.id}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
          <button
            type="button"
            onClick={copyScanUrl}
            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 rounded-lg text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1"
          >
            {copiedLink ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
            <span>{copiedLink ? 'Copied' : 'Copy URL'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPNG}
            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 rounded-lg text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1"
          >
            <Download size={12} />
            <span>Download PNG</span>
          </button>

          {onOpenPlacardModal && (
            <button
              type="button"
              onClick={onOpenPlacardModal}
              className="px-2.5 py-1 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-black rounded-lg text-[10px] transition-all cursor-pointer flex items-center gap-1 shadow-sm shadow-yellow-500/20"
            >
              <Printer size={12} />
              <span>🎨 Custom Decal & Placard</span>
            </button>
          )}
        </div>
      </div>

    </div>
  );
}
