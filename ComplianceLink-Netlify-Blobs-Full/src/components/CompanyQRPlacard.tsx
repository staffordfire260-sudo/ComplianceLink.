import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { 
  Printer, 
  Download, 
  Copy, 
  Check, 
  ExternalLink, 
  ShieldCheck, 
  Globe, 
  Building2, 
  Phone, 
  Award,
  X
} from 'lucide-react';
import { FireCompany } from '../types';
import ComplianceLinkLogo from './ComplianceLinkLogo';
import { buildContractorScanUrl, SHARED_APP_URL } from '../utils/qrCodeHelper';

interface CompanyQRPlacardProps {
  company: FireCompany;
  onClose?: () => void;
}

/**
 * Official ComplianceLink Contractor QR Decal Placard
 * Standardized single-version physical placard for agency vehicles, dispatch offices, and inspection dossiers.
 */
export default function CompanyQRPlacard({ company, onClose }: CompanyQRPlacardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Agency data
  const [agencyName, setAgencyName] = useState(company.companyName);
  const [agencyPhone, setAgencyPhone] = useState(company.phone || '(609) 597-1000');
  const [agencyLic, setAgencyLic] = useState('NFPA 96 Compliance');

  // Scan URL embedding active agency name from placard
  const scanUrl = buildContractorScanUrl(company.id, agencyName || company.companyName);

  // Draw QR code onto canvas
  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(
        canvasRef.current,
        scanUrl,
        {
          width: 140,
          margin: 1,
          errorCorrectionLevel: 'H',
          color: {
            dark: '#0a0f1d',
            light: '#ffffff',
          },
        },
        (error) => {
          if (error) console.error('Failed to draw QR code canvas:', error);
        }
      );
    }
  }, [company.id, scanUrl]);

  const handlePrint = () => {
    window.print();
  };

  const copyDossierLink = () => {
    navigator.clipboard.writeText(scanUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // High-Resolution PNG download
  const handleDownloadPNG = () => {
    const tempCanvas = document.createElement('canvas');
    const width = 1200;
    const height = 1200;
    tempCanvas.width = width;
    tempCanvas.height = height;
    const ctx = tempCanvas.getContext('2d');
    if (!ctx) return;

    // Helper: Rounded Rectangle
    const drawRoundedRect = (
      x: number, 
      y: number, 
      w: number, 
      h: number, 
      r: number, 
      fill?: string | CanvasGradient, 
      stroke?: string, 
      lineWidth = 1
    ) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    };

    // 1. Decal Outer Border
    drawRoundedRect(30, 30, 1140, 1140, 60, '#f8fafc', '#1d4ed8', 22);
    drawRoundedRect(44, 44, 1112, 1112, 50, '#f1f5f9', '#cbd5e1', 4);

    // 2. Center Brushed Metallic Gradient Plate
    const plateGrad = ctx.createLinearGradient(0, 50, 0, 1000);
    plateGrad.addColorStop(0, '#f8fafc');
    plateGrad.addColorStop(0.3, '#edf2f7');
    plateGrad.addColorStop(0.7, '#e2e8f0');
    plateGrad.addColorStop(1, '#cbd5e1');
    drawRoundedRect(50, 50, 1100, 930, 44, plateGrad);

    // 3. Top Header: Shield Logo
    ctx.save();
    ctx.translate(100, 90);
    
    // Shield Outline
    ctx.beginPath();
    ctx.moveTo(60, 10);
    ctx.lineTo(106, 26);
    ctx.bezierCurveTo(106, 80, 60, 116, 60, 116);
    ctx.bezierCurveTo(60, 116, 14, 80, 14, 26);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Blue Circle Ring
    ctx.beginPath();
    ctx.arc(70, 68, 22, 0, Math.PI * 2);
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Flame
    ctx.beginPath();
    ctx.moveTo(50, 32);
    ctx.bezierCurveTo(50, 32, 64, 50, 56, 64);
    ctx.bezierCurveTo(50, 72, 40, 78, 40, 90);
    ctx.bezierCurveTo(40, 102, 52, 108, 60, 108);
    ctx.bezierCurveTo(50, 102, 49, 92, 53, 84);
    ctx.bezierCurveTo(58, 74, 68, 68, 68, 52);
    ctx.bezierCurveTo(68, 40, 58, 34, 50, 32);
    ctx.fillStyle = '#ea580c';
    ctx.fill();

    // Inner Flame
    ctx.beginPath();
    ctx.moveTo(51, 46);
    ctx.bezierCurveTo(51, 46, 59, 56, 55, 66);
    ctx.bezierCurveTo(51, 74, 46, 78, 46, 86);
    ctx.bezierCurveTo(46, 94, 53, 98, 57, 98);
    ctx.bezierCurveTo(52, 94, 51, 88, 53, 82);
    ctx.bezierCurveTo(56, 76, 61, 72, 61, 60);
    ctx.bezierCurveTo(61, 50, 55, 46, 51, 46);
    ctx.fillStyle = '#fef08a';
    ctx.fill();
    ctx.restore();

    // 4. Header Text
    ctx.fillStyle = '#090d16';
    ctx.font = '900 68px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('COMPLIANCE', 240, 160);

    ctx.fillStyle = '#1d4ed8';
    ctx.fillText('LINK', 720, 160);

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 24px system-ui, -apple-system, sans-serif';
    ctx.letterSpacing = '5px';
    ctx.fillText('FIRE PROTECTION  •  INSPECTION  •  SAFETY', 244, 205);

    // Blue horizontal divider
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(100, 235);
    ctx.lineTo(1100, 235);
    ctx.stroke();

    // 5. Center QR Code
    if (canvasRef.current) {
      drawRoundedRect(100, 275, 400, 400, 24, '#ffffff', '#0f172a', 5);
      ctx.drawImage(canvasRef.current, 120, 295, 360, 360);
      
      ctx.fillStyle = '#1d4ed8';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('REGISTERED CONTRACTOR QR', 300, 715);
      ctx.fillStyle = '#475569';
      ctx.font = '16px monospace';
      ctx.fillText('SCAN WITH CAMERA TO AUDIT CREDENTIALS', 300, 740);
    }

    // 6. Right Side Agency Data
    ctx.textAlign = 'left';
    drawRoundedRect(530, 275, 570, 110, 16, '#0f172a');
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('OFFICIAL REGISTRY AGENCY ID:', 555, 312);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 36px monospace';
    ctx.fillText(company.id.toUpperCase(), 555, 358);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('FIRE PROTECTION CONTRACTOR:', 535, 430);
    ctx.fillStyle = '#090d16';
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.fillText(agencyName.toUpperCase(), 535, 470);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('NFPA COMPLIANCE & CONTACT:', 535, 530);
    ctx.fillStyle = '#1d4ed8';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(agencyLic || 'NFPA 96 Compliance', 535, 565);
    ctx.fillStyle = '#090d16';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`TEL: ${agencyPhone}`, 535, 600);

    // Footnote Card
    drawRoundedRect(100, 770, 1000, 175, 18, '#ffffff', '#94a3b8', 2);
    ctx.fillStyle = '#1d4ed8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('CERTIFIED REGISTRY INTERMEDIARY:', 130, 805);
    ctx.fillStyle = '#090d16';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText(agencyName.toUpperCase(), 130, 845);
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`VERIFIED UNDER N.J.A.C. 5:70 UNIFORM FIRE SAFETY ACT`, 130, 890);
    ctx.fillStyle = '#64748b';
    ctx.font = '16px monospace';
    ctx.fillText(`DIGITAL QR CODE ISSUED VIA COMPLIANCELINK STATE REGISTRY INTERFACE`, 130, 920);

    // 7. Bottom Royal Blue Banner
    const footerGrad = ctx.createLinearGradient(0, 980, 0, 1140);
    footerGrad.addColorStop(0, '#1e3a8a');
    footerGrad.addColorStop(0.5, '#1d4ed8');
    footerGrad.addColorStop(1, '#1e3a8a');

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(50, 980);
    ctx.lineTo(1150, 980);
    ctx.lineTo(1150, 1106);
    ctx.quadraticCurveTo(1150, 1150, 1106, 1150);
    ctx.lineTo(94, 1150);
    ctx.quadraticCurveTo(50, 1150, 50, 1106);
    ctx.closePath();
    ctx.fillStyle = footerGrad;
    ctx.fill();

    // Left Shield Check
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(140, 1065, 32, 0, Math.PI * 2);
    ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(128, 1065);
    ctx.lineTo(137, 1074);
    ctx.lineTo(153, 1056);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('YOUR SAFETY', 190, 1055);
    ctx.fillText('OUR PRIORITY', 190, 1085);

    // Divider
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(580, 1015);
    ctx.lineTo(580, 1115);
    ctx.stroke();

    // Right Globe + Domain
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(660, 1065, 32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(660, 1065, 14, 32, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(628, 1065);
    ctx.lineTo(692, 1065);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.letterSpacing = '2px';
    ctx.fillText('COMPLIANCELINK.COM', 715, 1075);
    ctx.restore();

    // Trigger Download
    const dataUrl = tempCanvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `contractor-decal-${company.id}.png`;
    link.href = dataUrl;
    link.click();
  };

  return (
    <div className="bg-slate-950/85 backdrop-blur-md fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto" id="company-qr-placard-modal">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden text-slate-800 dark:text-slate-100 flex flex-col lg:flex-row max-h-[96vh]">
        
        {/* Left Side: Placard Preview (Printable Unit) */}
        <div className="p-4 sm:p-6 lg:p-7 flex flex-col items-center justify-between bg-slate-100 dark:bg-slate-950/90 lg:w-[480px] border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-y-auto">
          
          <div className="w-full flex items-center justify-between mb-3">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Contractor QR Decal
            </span>
            <span className="text-[10px] font-mono bg-blue-100 dark:bg-blue-950 text-[#1d4ed8] dark:text-blue-300 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded font-bold">
              Official Placard
            </span>
          </div>

          {/* Printable Decal Placard Container */}
          <div 
            id="printable-decal"
            className="w-full max-w-[370px] bg-slate-100 text-slate-950 border-[6px] border-[#1d4ed8] rounded-3xl shadow-2xl font-sans relative flex flex-col justify-between aspect-square select-none shrink-0 transition-all overflow-hidden p-0"
          >
            {/* Fine Inner Chrome Bevel */}
            <div className="absolute inset-0 border-2 border-slate-300 pointer-events-none rounded-[20px]" />

            {/* Placard Body */}
            <div className="p-4 flex-1 flex flex-col justify-between bg-gradient-to-b from-slate-50 via-slate-100 to-slate-200">
              
              {/* Header */}
              <div className="flex items-center gap-3 border-b-2 border-[#1d4ed8] pb-2">
                <ComplianceLinkLogo size="sm" layout="horizontal" showText={false} />
                
                <div className="flex flex-col text-left leading-none">
                  <div className="font-display font-black text-xl sm:text-2xl tracking-tight uppercase">
                    <span className="text-slate-950">COMPLIANCE </span>
                    <span className="text-[#1d4ed8]">LINK</span>
                  </div>
                  <span className="text-[7.5px] sm:text-[8px] font-black tracking-widest uppercase font-sans text-slate-900 mt-0.5">
                    FIRE PROTECTION • INSPECTION • SAFETY
                  </span>
                </div>
              </div>

              {/* Middle Section */}
              <div className="flex gap-3 py-2.5 items-center justify-between">
                <div className="bg-white p-2 border-2 border-slate-950 rounded-xl shadow-md shrink-0 flex flex-col items-center justify-center">
                  <canvas ref={canvasRef} className="w-[100px] h-[100px] sm:w-[110px] sm:h-[110px]" />
                  <span className="text-[6.5px] font-mono font-bold text-slate-600 uppercase mt-0.5">
                    SCAN TO VERIFY
                  </span>
                </div>

                <div className="flex-1 font-mono text-[8.5px] leading-tight flex flex-col gap-1 overflow-hidden">
                  <div>
                    <span className="font-extrabold text-[7px] text-slate-500 uppercase">AGENCY ID:</span>
                    <div className="bg-slate-950 text-sky-400 px-1.5 py-0.5 rounded font-black text-[9px] font-mono truncate mt-0.5">
                      {company.id.toUpperCase()}
                    </div>
                  </div>

                  <div>
                    <span className="font-extrabold text-[7px] text-slate-500 uppercase">REGISTERED CONTRACTOR:</span>
                    <div className="font-black text-slate-900 text-[9px] truncate uppercase leading-tight mt-0.5">
                      {agencyName}
                    </div>
                  </div>

                  <div>
                    <span className="font-extrabold text-[7px] text-slate-500 uppercase">NFPA COMPLIANCE:</span>
                    <div className="font-bold text-[#1d4ed8] text-[8px] truncate">
                      {agencyLic || 'NFPA 96 Compliance'}
                    </div>
                  </div>

                  <div className="border-t border-slate-400/60 pt-0.5 mt-0.5 text-[7px] font-bold text-slate-700">
                    <span>TEL: {agencyPhone}</span>
                  </div>
                </div>
              </div>

              {/* Footnote */}
              <div className="bg-white/90 border border-slate-300 p-1.5 rounded-lg text-[7px] font-mono leading-tight text-center">
                <span className="font-bold text-slate-800">
                  OFFICIAL INTERMEDIARY DOSSIER • VALIDATED N.J.A.C. 5:70
                </span>
              </div>
            </div>

            {/* Bottom Royal Blue Bar */}
            <div className="bg-gradient-to-r from-[#1e3a8a] via-[#1d4ed8] to-[#1e3a8a] text-white px-3.5 py-2 flex items-center justify-between border-t border-blue-400/30">
              <div className="flex items-center gap-1.5">
                <div className="w-5 h-5 rounded-full border border-sky-300/80 flex items-center justify-center">
                  <ShieldCheck size={11} className="text-sky-300" />
                </div>
                <div className="flex flex-col text-[7px] sm:text-[7.5px] font-black uppercase tracking-tight leading-none text-left">
                  <span>YOUR SAFETY</span>
                  <span className="text-sky-200">OUR PRIORITY</span>
                </div>
              </div>

              <div className="h-5 w-[1px] bg-blue-300/40" />

              <div className="flex items-center gap-1.5">
                <Globe size={13} className="text-sky-300" />
                <span className="text-[8.5px] sm:text-[9.5px] font-black tracking-wider uppercase">
                  COMPLIANCELINK.COM
                </span>
              </div>
            </div>

          </div>

          {/* Quick Buttons */}
          <div className="w-full mt-4 flex items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
            <button
              onClick={handleDownloadPNG}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-200 transition-all cursor-pointer shadow-sm text-xs"
            >
              <Download size={14} className="text-[#1d4ed8]" />
              <span>Download Decal (PNG)</span>
            </button>

            <button
              onClick={handlePrint}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#1d4ed8] hover:bg-blue-700 text-white rounded-xl font-black transition-all cursor-pointer shadow-md shadow-blue-600/30 text-xs"
            >
              <Printer size={14} />
              <span>Print Placard</span>
            </button>
          </div>
        </div>

        {/* Right Side: Contractor Details & Direct Verification Link */}
        <div className="flex-1 flex flex-col justify-between p-4 sm:p-6 lg:p-7 bg-white dark:bg-slate-900 overflow-y-auto">
          <div>
            <div className="flex justify-between items-start mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-950 text-[#1d4ed8] dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1">
                    <Award size={11} /> Registered Intermediary Placard
                  </span>
                </div>
                <h3 className="font-display font-black text-xl text-slate-900 dark:text-white uppercase tracking-tight">
                  Contractor Official Decal
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Official ComplianceLink contractor QR placard for service fleet vehicles, office identification, and certificate packages.
                </p>
              </div>

              {onClose && (
                <button 
                  onClick={onClose}
                  className="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-xl transition-colors cursor-pointer"
                  title="Close modal"
                >
                  <X size={18} />
                </button>
              )}
            </div>

            {/* Agency Dossier Overview */}
            <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 mb-4">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs font-mono font-bold uppercase text-slate-600 dark:text-slate-300">
                  Agency Name:
                </span>
                <span className="font-bold text-xs text-slate-900 dark:text-white">
                  {agencyName}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 block uppercase">
                    Official Registry ID
                  </span>
                  <span className="font-mono font-bold text-[#1d4ed8] dark:text-blue-400 block mt-0.5">
                    {company.id.toUpperCase()}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 block uppercase">
                    NFPA Compliance Standard
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white block mt-0.5">
                    {agencyLic || 'NFPA 96 Compliance'}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 block uppercase">
                    Contact Phone
                  </span>
                  <span className="font-mono font-medium text-slate-800 dark:text-slate-200 block mt-0.5">
                    {agencyPhone}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 block uppercase">
                    Compliance Status
                  </span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 block mt-0.5">
                    Active & Verified
                  </span>
                </div>
              </div>
            </div>

            {/* Direct Verification URL */}
            <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex justify-between items-center text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="font-bold text-slate-700 dark:text-slate-300">Direct Contractor Verification Link:</span>
                </div>
                <button
                  onClick={copyDossierLink}
                  className="text-[11px] text-[#1d4ed8] hover:underline font-mono font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedLink ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                  <span>{copiedLink ? 'Copied Link' : 'Copy'}</span>
                </button>
              </div>

              {/* Public Smartphone Scannable Badge */}
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800/40">
                <ShieldCheck size={13} className="shrink-0" />
                <span>
                  <strong>Publicly Accessible:</strong> Directs to the public preview URL so external phones and inspectors can scan without Google 404 &quot;Page not found&quot; errors.
                </span>
              </div>

              <p className="text-[11px] font-mono text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 break-all select-all font-medium">
                {scanUrl}
              </p>

              <a
                href={scanUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all w-full text-center cursor-pointer shadow-sm"
              >
                <ExternalLink size={13} />
                <span>Open Contractor Dossier in New Tab</span>
              </a>
            </div>

          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-between gap-2 mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 shrink-0 w-full">
            <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 font-bold">
              Weather-Proof Vinyl & Decal Format
            </span>

            <div className="flex items-center gap-2">
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2.5 px-4 rounded-xl font-bold text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs transition-colors cursor-pointer"
                >
                  Close
                </button>
              )}

              <button
                onClick={handlePrint}
                className="flex items-center justify-center gap-1.5 py-2.5 px-5 rounded-xl font-black bg-[#1d4ed8] hover:bg-blue-700 text-white text-xs transition-all cursor-pointer shadow-lg shadow-blue-600/25"
              >
                <Printer size={14} />
                <span>Print Placard</span>
              </button>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
