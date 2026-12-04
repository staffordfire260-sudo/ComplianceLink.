import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { 
  Printer, 
  Download, 
  Check, 
  Copy, 
  ExternalLink, 
  ShieldCheck, 
  Globe, 
  Building2, 
  MapPin, 
  Calendar, 
  Hash, 
  Wrench,
  FileCheck2,
  CheckCircle,
  X
} from 'lucide-react';
import { AlarmPanelActive, FireCompany, SYSTEM_TYPE_LABELS } from '../types';
import ComplianceLinkLogo from './ComplianceLinkLogo';
import { buildPanelScanUrl, resolvePublicBaseUrl, SHARED_APP_URL } from '../utils/qrCodeHelper';

interface DecalStickerProps {
  panel: AlarmPanelActive;
  company: FireCompany | null;
  onClose?: () => void;
}

/**
 * Official ComplianceLink Hardware Decal Placard
 * Standardized single-version equipment placard for fire alarms, sprinkler risers, and kitchen hoods.
 */
export default function DecalSticker({ panel, company, onClose }: DecalStickerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showEditDetails, setShowEditDetails] = useState(false);
  const [customDomain, setCustomDomain] = useState<string>('');
  const [showUrlSettings, setShowUrlSettings] = useState<boolean>(false);

  // Editable panel & inspection values (retained for field technician accuracy)
  const [customDecalId, setCustomDecalId] = useState(panel.id);
  const [customBuilding, setCustomBuilding] = useState(panel.buildingName || 'Commercial Facility');
  const [customLocation, setCustomLocation] = useState(panel.floorLocation || 'Main Panel Room');
  const [customSystemType, setCustomSystemType] = useState(
    SYSTEM_TYPE_LABELS[panel.systemType] ? SYSTEM_TYPE_LABELS[panel.systemType].split('(')[0].trim() : panel.systemType
  );
  const [contractorName, setContractorName] = useState(
    company?.companyName || panel.createdByCompanyName || 'Stafford Fire Protection & Safety'
  );
  const [contractorPhone, setContractorPhone] = useState(company?.phone || '(609) 597-1000');
  const [contractorLicense, setContractorLicense] = useState(
    company?.licenseInfo?.fireAlarm || 
    company?.licenseInfo?.sprinkler || 
    company?.licenseInfo?.kitchenSuppression || 
    'NJ-DFS-88219'
  );

  // Current & Due Date calculation
  const currentDateStr = new Date().toISOString().split('T')[0];
  const nextYear = new Date();
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  const nextYearDateStr = nextYear.toISOString().split('T')[0];

  const [inspectDate, setInspectDate] = useState(currentDateStr);
  const [nextDueDate, setNextDueDate] = useState(nextYearDateStr);
  const [techInitials, setTechInitials] = useState('NJ-DFS');

  const [isSavingPanel, setIsSavingPanel] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSyncRegistry = async () => {
    setIsSavingPanel(true);
    setSaveSuccess(null);
    setSaveError(null);
    try {
      const cleanId = (customDecalId || panel.id).trim().toUpperCase();
      const token = localStorage.getItem('nj_fire_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`/api/fire-prev/panels/${encodeURIComponent(cleanId)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          id: cleanId,
          buildingName: customBuilding,
          floorLocation: customLocation,
          systemType: customSystemType,
          address: panel.address,
          city: panel.city,
          postalCode: panel.postalCode,
          manufacturer: panel.manufacturer || 'Standard DFS',
          modelNumber: panel.modelNumber || 'N/A',
          createdByCompanyId: company?.id || panel.createdByCompanyId,
          createdByCompanyName: contractorName || company?.companyName || panel.createdByCompanyName
        })
      });

      if (res.ok) {
        setSaveSuccess(`Decal Tag "${cleanId}" successfully updated in State Compliance Registry.`);
        setTimeout(() => setSaveSuccess(null), 4000);
      } else {
        const postRes = await fetch('/api/fire-prev/panels', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            id: cleanId,
            buildingName: customBuilding,
            floorLocation: customLocation,
            systemType: customSystemType,
            address: panel.address || '78 Flipper Ave',
            city: panel.city || 'Manahawkin',
            postalCode: panel.postalCode || '08050',
            manufacturer: panel.manufacturer || 'Standard DFS',
            modelNumber: panel.modelNumber || 'N/A',
            createdByCompanyId: company?.id || panel.createdByCompanyId || (contractorName ? `comp-${contractorName.toLowerCase().replace(/[^a-z0-9]/g, '')}` : 'comp-contractor'),
            createdByCompanyName: contractorName || company?.companyName || panel.createdByCompanyName || 'Registered Fire Protection Agency'
          })
        });
        if (postRes.ok) {
          setSaveSuccess(`Decal Tag "${cleanId}" registered as a new compliant system in State Registry!`);
          setTimeout(() => setSaveSuccess(null), 4000);
        } else {
          const d = await postRes.json();
          setSaveError(d.error || 'Failed to update registry record.');
        }
      }
    } catch (err: any) {
      setSaveError(err.message || 'Connection error syncing with registry.');
    } finally {
      setIsSavingPanel(false);
    }
  };

  // Construct official scan URL using robust public base domain resolver embedding premises and contractor names
  const scanUrl = buildPanelScanUrl(customDecalId || panel.id, customBuilding, contractorName, customDomain);

  // Generate QR Code onto canvas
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
  }, [panel.id, scanUrl]);

  const handlePrint = () => {
    window.print();
  };

  const copyPanelUrl = () => {
    navigator.clipboard.writeText(scanUrl);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // High-Resolution Decal PNG Download
  const handleDownloadQR = () => {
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

    // 1. Decal Outer Border & Gloss Rim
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
    // Shield Container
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

    // 5. Draw QR Code in Center Plate
    if (canvasRef.current) {
      // White Card for QR
      drawRoundedRect(100, 275, 400, 400, 24, '#ffffff', '#0f172a', 5);
      ctx.drawImage(canvasRef.current, 120, 295, 360, 360);
      
      // Subtext under QR
      ctx.fillStyle = '#1d4ed8';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('OFFICIAL COMPLIANCE TAG', 300, 715);
      ctx.fillStyle = '#475569';
      ctx.font = '16px monospace';
      ctx.fillText('SCAN WITH CAMERA TO VERIFY DOSSIER', 300, 740);
    }

    // 6. Right Side: Specification Grid
    ctx.textAlign = 'left';
    
    // Tag ID Box
    drawRoundedRect(530, 275, 570, 95, 16, '#0f172a');
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('SYSTEM HARDWARE DECAL ID:', 555, 310);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 36px monospace';
    ctx.fillText(customDecalId, 555, 352);

    // System Type
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('SYSTEM CLASSIFICATION:', 535, 410);
    ctx.fillStyle = '#090d16';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(customSystemType.toUpperCase(), 535, 440);

    // Premises & Location
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('PREMISES / FACILITY:', 535, 490);
    ctx.fillStyle = '#090d16';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(customBuilding.toUpperCase(), 535, 518);
    ctx.fillStyle = '#334155';
    ctx.font = '18px monospace';
    ctx.fillText(`LOC: ${customLocation}`, 535, 545);

    // Dates
    drawRoundedRect(530, 575, 570, 95, 14, '#ffffff', '#cbd5e1', 2);
    ctx.fillStyle = '#059669';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('INSPECTED DATE', 555, 608);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 22px monospace';
    ctx.fillText(inspectDate, 555, 642);

    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('NEXT ANNUAL DUE', 840, 608);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 22px monospace';
    ctx.fillText(nextDueDate, 840, 642);

    // Agency Info Box
    drawRoundedRect(100, 770, 1000, 175, 18, '#ffffff', '#94a3b8', 2);
    ctx.fillStyle = '#1d4ed8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('AUTHORIZED FIRE PROTECTION & TESTING AGENCY:', 130, 805);
    ctx.fillStyle = '#090d16';
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.fillText(contractorName.toUpperCase(), 130, 845);
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`PHONE: ${contractorPhone}   •   STATE LIC: ${contractorLicense}   •   TECH: ${techInitials}`, 130, 890);
    ctx.fillStyle = '#64748b';
    ctx.font = '16px monospace';
    ctx.fillText('STATE OF NEW JERSEY UNIFORM FIRE SAFETY CODE (N.J.A.C. 5:70) COMPLIANT TAG', 130, 920);

    // 7. Bottom Royal Blue Banner (Matching Uploaded Graphic)
    const footerGrad = ctx.createLinearGradient(0, 980, 0, 1140);
    footerGrad.addColorStop(0, '#1e3a8a');
    footerGrad.addColorStop(0.5, '#1d4ed8');
    footerGrad.addColorStop(1, '#1e3a8a');

    // Bottom banner with rounded bottom corners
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

    // Bottom Left: Shield Check + YOUR SAFETY OUR PRIORITY
    // Shield icon
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(140, 1065, 32, 0, Math.PI * 2);
    ctx.stroke();
    
    // Checkmark inside shield circle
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

    // Divider Line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(580, 1015);
    ctx.lineTo(580, 1115);
    ctx.stroke();

    // Bottom Right: Globe + COMPLIANCELINK.COM
    // Globe outline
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
    link.download = `compliancelink-decal-${panel.id}.png`;
    link.href = dataUrl;
    link.click();
  };

  return (
    <div className="bg-slate-950/85 backdrop-blur-md fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto" id="custom-decal-modal">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden text-slate-800 dark:text-slate-100 flex flex-col lg:flex-row max-h-[96vh]">
        
        {/* ========================================================= */}
        {/* LEFT COLUMN: OFFICIAL DECAL PLACARD DISPLAY & PRINT UNIT */}
        {/* ========================================================= */}
        <div className="p-4 sm:p-6 lg:p-7 flex flex-col items-center justify-between bg-slate-100 dark:bg-slate-950/90 lg:w-[480px] border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-y-auto">
          
          <div className="w-full flex items-center justify-between mb-3">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#1d4ed8] animate-pulse" />
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Official Decal Placard
              </span>
            </div>
            <span className="text-[10px] font-mono bg-blue-100 dark:bg-blue-950 text-[#1d4ed8] dark:text-blue-300 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded font-bold">
              Standard 1:1 Hardware Decal
            </span>
          </div>

          {/* ========================================================== */}
          {/* PRINTABLE DECAL PLACARD UNIT (Matches Uploaded Image) */}
          {/* ========================================================== */}
          <div 
            id="printable-decal"
            className="w-full max-w-[370px] bg-slate-100 text-slate-950 border-[6px] border-[#1d4ed8] rounded-3xl shadow-2xl font-sans relative flex flex-col justify-between aspect-square select-none shrink-0 transition-all overflow-hidden p-0"
          >
            {/* Fine Inner Chrome Bevel */}
            <div className="absolute inset-0 border-2 border-slate-300 pointer-events-none rounded-[20px]" />

            {/* Placard Top & Center Brushed Area */}
            <div className="p-4 flex-1 flex flex-col justify-between bg-gradient-to-b from-slate-50 via-slate-100 to-slate-200">
              
              {/* 1. Header (Emblem + Title + Subtitle) */}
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

              {/* 2. Middle Grid (QR Code + Panel Specifications) */}
              <div className="flex gap-3 py-2 items-center justify-between">
                
                {/* QR Code in White Rounded Badge */}
                <div className="bg-white p-2 border-2 border-slate-950 rounded-xl shadow-md shrink-0 flex flex-col items-center justify-center">
                  <canvas ref={canvasRef} className="w-[100px] h-[100px] sm:w-[110px] sm:h-[110px]" />
                  <span className="text-[6.5px] font-mono font-bold text-slate-600 uppercase mt-0.5">
                    SCAN TO AUDIT
                  </span>
                </div>

                {/* Specification Table */}
                <div className="flex-1 font-mono text-[8px] leading-tight flex flex-col gap-1 overflow-hidden">
                  <div>
                    <span className="font-extrabold text-[7.5px] text-slate-500 uppercase">DECAL ID:</span>
                    <div className="bg-slate-950 text-sky-400 px-1.5 py-0.5 rounded font-black text-[9.5px] font-mono truncate mt-0.5">
                      {customDecalId}
                    </div>
                  </div>

                  <div>
                    <span className="font-extrabold text-[7px] text-slate-500 uppercase">SYSTEM:</span>
                    <div className="font-black text-slate-900 text-[8.5px] truncate uppercase leading-none mt-0.5">
                      {customSystemType}
                    </div>
                  </div>

                  <div>
                    <span className="font-extrabold text-[7px] text-slate-500 uppercase">PREMISES:</span>
                    <div className="font-bold text-slate-800 text-[8px] truncate leading-tight">
                      {customBuilding}
                    </div>
                    <div className="text-[7px] text-slate-600 truncate">
                      LOC: {customLocation}
                    </div>
                  </div>

                  <div className="flex justify-between text-[7px] font-bold border-t border-slate-400/60 pt-0.5 mt-0.5">
                    <span className="text-emerald-700">SRV: {inspectDate}</span>
                    <span className="text-red-700 font-extrabold">DUE: {nextDueDate}</span>
                  </div>
                </div>
              </div>

              {/* 3. Contractor Certification Footnote */}
              <div className="bg-white/90 border border-slate-300 p-1.5 rounded-lg text-[7px] font-mono leading-tight">
                <div className="flex justify-between items-center text-[7.5px] font-black uppercase text-slate-900">
                  <span className="truncate">{contractorName}</span>
                  <span className="text-[#1d4ed8]">LIC: {contractorLicense}</span>
                </div>
                <div className="flex justify-between text-slate-600 text-[6.5px] mt-0.5">
                  <span>TEL: {contractorPhone}</span>
                  <span>N.J.A.C. 5:70 AUDITED</span>
                </div>
              </div>
            </div>

            {/* 4. Bottom Royal Blue Footer Bar (Exact match to graphic) */}
            <div className="bg-gradient-to-r from-[#1e3a8a] via-[#1d4ed8] to-[#1e3a8a] text-white px-3.5 py-2 flex items-center justify-between border-t border-blue-400/30">
              
              {/* Left: Shield Check */}
              <div className="flex items-center gap-1.5">
                <div className="w-5 h-5 rounded-full border border-sky-300/80 flex items-center justify-center">
                  <ShieldCheck size={11} className="text-sky-300" />
                </div>
                <div className="flex flex-col text-[7px] sm:text-[7.5px] font-black uppercase tracking-tight leading-none text-left">
                  <span>YOUR SAFETY</span>
                  <span className="text-sky-200">OUR PRIORITY</span>
                </div>
              </div>

              {/* Divider */}
              <div className="h-5 w-[1px] bg-blue-300/40" />

              {/* Right: Globe + Domain */}
              <div className="flex items-center gap-1.5">
                <Globe size={13} className="text-sky-300" />
                <span className="text-[8.5px] sm:text-[9.5px] font-black tracking-wider uppercase">
                  COMPLIANCELINK.COM
                </span>
              </div>
            </div>

          </div>

          {/* Action Buttons Under Decal */}
          <div className="w-full mt-4 flex items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
            <button
              onClick={handleDownloadQR}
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
              <span>Print Decal Sticker</span>
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* RIGHT COLUMN: EQUIPMENT & VERIFICATION CONTROLS */}
        {/* ========================================================= */}
        <div className="flex-1 flex flex-col justify-between p-4 sm:p-6 lg:p-7 bg-white dark:bg-slate-900 overflow-y-auto">
          <div>
            {/* Modal Header */}
            <div className="flex justify-between items-start mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-950 text-[#1d4ed8] dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1">
                    <FileCheck2 size={11} /> Official Decal Tag
                  </span>
                </div>
                <h3 className="font-display font-black text-xl text-slate-900 dark:text-white uppercase tracking-tight">
                  Equipment QR Decal Tag
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Standardized ComplianceLink physical decal tag. Scan redirects fire inspectors to certified live system logs.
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

            {/* Equipment Dossier Summary Card */}
            <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 mb-4">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs font-mono font-bold uppercase text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Hash size={13} className="text-[#1d4ed8]" />
                  <span>Decal Tag Identification:</span>
                </span>
                <span className="font-mono font-black text-xs text-[#1d4ed8] dark:text-blue-400 bg-blue-50 dark:bg-blue-950 px-2 py-0.5 rounded">
                  {customDecalId}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 block uppercase">
                    System Asset
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white block mt-0.5">
                    {customSystemType}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 block uppercase">
                    Premises / Building
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white block mt-0.5">
                    {customBuilding}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 block uppercase">
                    Installed Location
                  </span>
                  <span className="font-medium text-slate-800 dark:text-slate-200 block mt-0.5">
                    {customLocation}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 block uppercase">
                    Annual Inspection Due
                  </span>
                  <span className="font-black text-red-600 dark:text-red-400 block mt-0.5">
                    {nextDueDate}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center text-[11px]">
                <span className="text-slate-500 font-mono">Agency: {contractorName}</span>
                <button
                  type="button"
                  onClick={() => setShowEditDetails(!showEditDetails)}
                  className="text-xs font-bold text-[#1d4ed8] hover:underline cursor-pointer"
                >
                  {showEditDetails ? 'Hide Edit Fields' : 'Edit Tag Details'}
                </button>
              </div>
            </div>

            {/* Optional Edit Tag Details Form */}
            {showEditDetails && (
              <div className="p-4 bg-blue-50/50 dark:bg-blue-950/20 rounded-2xl border border-blue-200/60 dark:border-blue-900/40 space-y-3 mb-4 animate-in fade-in duration-200">
                <div className="text-[10px] font-mono font-bold uppercase text-[#1d4ed8]">
                  Edit Decal Placard Details
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[9px] font-mono font-bold uppercase text-slate-500 mb-0.5">
                      Decal Tag #
                    </label>
                    <input
                      type="text"
                      value={customDecalId}
                      onChange={(e) => setCustomDecalId(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-mono font-bold uppercase text-slate-500 mb-0.5">
                      Building Name
                    </label>
                    <input
                      type="text"
                      value={customBuilding}
                      onChange={(e) => setCustomBuilding(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-mono font-bold uppercase text-slate-500 mb-0.5">
                      Location / Floor
                    </label>
                    <input
                      type="text"
                      value={customLocation}
                      onChange={(e) => setCustomLocation(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-mono font-bold uppercase text-slate-500 mb-0.5">
                      Inspection Date
                    </label>
                    <input
                      type="date"
                      value={inspectDate}
                      onChange={(e) => setInspectDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-mono font-bold uppercase text-slate-500 mb-0.5">
                      Next Due Date
                    </label>
                    <input
                      type="date"
                      value={nextDueDate}
                      onChange={(e) => setNextDueDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-mono font-bold uppercase text-slate-500 mb-0.5">
                      Testing Contractor Name
                    </label>
                    <input
                      type="text"
                      value={contractorName}
                      onChange={(e) => setContractorName(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* Save and Register Decal Tag Action */}
                <div className="pt-2 border-t border-blue-200/50 dark:border-blue-900/40 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={handleSyncRegistry}
                    disabled={isSavingPanel}
                    className="w-full py-2 px-3 bg-[#2563eb] hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
                  >
                    {isSavingPanel ? (
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <CheckCircle size={14} />
                    )}
                    <span>{isSavingPanel ? 'Syncing with Registry...' : 'Save & Sync Tag to State Database'}</span>
                  </button>
                  {saveSuccess && (
                    <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 p-2 rounded-lg border border-emerald-200 dark:border-emerald-800">
                      ✓ {saveSuccess}
                    </div>
                  )}
                  {saveError && (
                    <div className="text-[11px] font-mono text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 p-2 rounded-lg border border-rose-200 dark:border-rose-800">
                      ⚠ {saveError}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Live Scan Link & Verification URL */}
            <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex justify-between items-center text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="font-bold text-slate-700 dark:text-slate-300">Live Mobile Scan Destination:</span>
                </div>
                <button
                  onClick={copyPanelUrl}
                  className="text-[11px] text-[#1d4ed8] hover:underline font-mono font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedCode ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                  <span>{copiedCode ? 'Copied Link' : 'Copy'}</span>
                </button>
              </div>

              {/* Public Smartphone Scannable Badge */}
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800/40">
                <ShieldCheck size={13} className="shrink-0" />
                <span>
                  <strong>Publicly Accessible:</strong> Directs to the public preview link so external phones and inspectors can scan without Google 404 &quot;Page not found&quot; errors.
                </span>
              </div>

              <p className="text-[11px] font-mono text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 break-all select-all font-medium">
                {scanUrl}
              </p>

              <div className="flex items-center gap-2">
                <a
                  href={scanUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all text-center cursor-pointer shadow-sm"
                >
                  <ExternalLink size={13} />
                  <span>Test Scan in New Tab</span>
                </a>

                <button
                  type="button"
                  onClick={() => setShowUrlSettings(!showUrlSettings)}
                  className="py-2 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold transition-all cursor-pointer border border-slate-200 dark:border-slate-700"
                >
                  {showUrlSettings ? 'Hide URL Config' : 'Configure Domain'}
                </button>
              </div>

              {/* Advanced Domain / Production URL Settings */}
              {showUrlSettings && (
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-mono font-bold uppercase text-slate-500">
                      Override Base Scan Domain
                    </label>
                    {customDomain && (
                      <button
                        type="button"
                        onClick={() => setCustomDomain('')}
                        className="text-[10px] text-red-500 hover:underline cursor-pointer"
                      >
                        Reset to Default
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder={resolvePublicBaseUrl()}
                    value={customDomain}
                    onChange={(e) => setCustomDomain(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-white"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setCustomDomain(resolvePublicBaseUrl())}
                      className="px-2 py-0.5 bg-blue-50 dark:bg-blue-950/40 text-[#1d4ed8] dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded text-[10px] font-mono font-bold cursor-pointer"
                    >
                      Use Current App URL
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomDomain('https://compliance-link.nj.gov')}
                      className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded text-[10px] font-mono cursor-pointer"
                    >
                      compliance-link.nj.gov
                    </button>
                  </div>
                </div>
              )}
            </div>

          </div>

          {/* Bottom Dialog Action Bar */}
          <div className="flex items-center justify-between gap-2 mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 shrink-0 w-full">
            <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 font-bold">
              Standard Avery / Thermal / Vinyl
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
                <span>Print Decal Sticker</span>
              </button>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
