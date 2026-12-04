import React, { useState, useRef, useEffect, ChangeEvent } from 'react';
import { QrCode, Camera, Upload, Search, X, AlertCircle, CheckCircle2, AlertTriangle, ShieldCheck, ExternalLink, RefreshCw } from 'lucide-react';
import jsQR from 'jsqr';
import { parseScannedQrCode } from '../utils/qrCodeHelper';

interface BureauQRScannerModalProps {
  onClose: () => void;
  onSelectCompany: (company: any) => void;
  onSelectPanel?: (panelId: string) => void;
  companies: any[];
  panels?: any[];
  title?: string;
  subtitle?: string;
}

export default function BureauQRScannerModal({
  onClose,
  onSelectCompany,
  onSelectPanel,
  companies,
  panels = [],
  title = 'Scan Contractor QR Code',
  subtitle = 'STAFFORD BUREAU OF FIRE PREVENTION • AHJ PORTAL'
}: BureauQRScannerModalProps) {
  const [activeTab, setActiveTab] = useState<'camera' | 'upload' | 'manual'>('camera');
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraPermissionError, setCameraPermissionError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanSuccess, setScanSuccess] = useState<string | null>(null);
  const [isScanningImage, setIsScanningImage] = useState(false);
  const [manualQuery, setManualQuery] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastScanTimeRef = useRef<number>(0);

  // Auto-start camera when tab is active
  useEffect(() => {
    if (activeTab === 'camera') {
      setIsCameraActive(true);
      startCamera();
    } else {
      stopCamera();
      setIsCameraActive(false);
    }
    return () => {
      stopCamera();
    };
  }, [activeTab]);

  const startCamera = async () => {
    setCameraPermissionError(null);
    setScanError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraPermissionError('Camera API is not supported in this browser context. You can upload a QR image/photo or search by Contractor ID.');
      return;
    }

    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
      });
    } catch (err: any) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      } catch (err2: any) {
        const msg = err2?.name === 'NotAllowedError' || err2?.name === 'PermissionDeniedError'
          ? 'Camera permission denied. Please grant permission or upload a photo of the contractor QR code.'
          : 'Unable to access camera lens. Try uploading a QR image instead.';
        setCameraPermissionError(msg);
        return;
      }
    }

    if (stream) {
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        try {
          await videoRef.current.play();
        } catch (e) {
          console.warn('Video play execution deferred:', e);
        }
        animationFrameRef.current = requestAnimationFrame(tickCamera);
      }
    }
  };

  const stopCamera = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const decodeQRCodeFromCanvas = async (canvas: HTMLCanvasElement): Promise<string | null> => {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    try {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'attemptBoth',
      });
      if (code && code.data) {
        return code.data;
      }
    } catch (e) {
      // ignore
    }

    // Fallback: BarcodeDetector API if available
    if ('BarcodeDetector' in window) {
      try {
        const detector = new (window as any).BarcodeDetector({ formats: ['qr_code', 'code_128', 'data_matrix'] });
        const barcodes = await detector.detect(canvas);
        if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
          return barcodes[0].rawValue;
        }
      } catch (e) {
        // ignore
      }
    }
    return null;
  };

  const tickCamera = async () => {
    if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
      const canvas = scanCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          const now = Date.now();
          if (now - lastScanTimeRef.current >= 200) {
            lastScanTimeRef.current = now;

            const maxDimension = 600;
            let width = videoRef.current.videoWidth;
            let height = videoRef.current.videoHeight;

            if (width > maxDimension || height > maxDimension) {
              if (width > height) {
                height = Math.round((height * maxDimension) / width);
                width = maxDimension;
              } else {
                width = Math.round((width * maxDimension) / height);
                height = maxDimension;
              }
            }

            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(videoRef.current, 0, 0, width, height);

            const result = await decodeQRCodeFromCanvas(canvas);
            if (result) {
              handleDecodedData(result);
              return;
            }
          }
        }
      }
    }
    animationFrameRef.current = requestAnimationFrame(tickCamera);
  };

  const handleDecodedData = (data: string) => {
    stopCamera();
    setIsCameraActive(false);
    setScanError(null);
    setScanSuccess(`CONTRACTOR QR CODE VERIFIED!`);

    setTimeout(async () => {
      setScanSuccess(null);
      let cleaned = data.trim();
      try {
        cleaned = decodeURIComponent(cleaned);
      } catch (e) {
        // ignore
      }

      // 0. Use robust parser
      const parsed = parseScannedQrCode(cleaned);
      if (parsed) {
        if (parsed.type === 'panel' && onSelectPanel) {
          onSelectPanel(parsed.id);
          onClose();
          return;
        } else if (parsed.type === 'company') {
          const comp = companies.find(c => c.id.toLowerCase() === parsed.id.toLowerCase());
          if (comp) {
            if (parsed.name) comp.companyName = parsed.name;
            onSelectCompany(comp);
            onClose();
            return;
          }
          try {
            const queryUrl = `/api/public/companies/${encodeURIComponent(parsed.id)}${parsed.name ? `?name=${encodeURIComponent(parsed.name)}` : ''}`;
            fetch(queryUrl)
              .then(res => res.json())
              .then(data => {
                if (data.associatedPanel && onSelectPanel) {
                  onSelectPanel(data.associatedPanel.id);
                  onClose();
                } else if (data.company) {
                  if (parsed.name) data.company.companyName = parsed.name;
                  onSelectCompany(data.company);
                  onClose();
                } else if (onSelectPanel) {
                  onSelectPanel(parsed.id);
                  onClose();
                }
              })
              .catch(() => {});
            return;
          } catch (e) {}
        }
      }

      const companyIdx = cleaned.toLowerCase().indexOf('/company/');
      const contractorIdx = cleaned.toLowerCase().indexOf('/contractor/');
      const panelIdx = cleaned.toLowerCase().indexOf('/panel/');

      let targetCompId = '';
      if (companyIdx !== -1) {
        targetCompId = cleaned.substring(companyIdx + 9).split('?')[0].split('#')[0].trim().replace(/\/+$/, '');
      } else if (contractorIdx !== -1) {
        targetCompId = cleaned.substring(contractorIdx + 12).split('?')[0].split('#')[0].trim().replace(/\/+$/, '');
      } else if (panelIdx !== -1 && onSelectPanel) {
        const panelId = cleaned.substring(panelIdx + 7).split('?')[0].split('#')[0].trim().replace(/\/+$/, '');
        onSelectPanel(panelId);
        onClose();
        return;
      }

      const searchKey = targetCompId || cleaned.replace(/\/+$/, '').trim();
      const searchLower = searchKey.toLowerCase();
      const searchNorm = searchLower.replace(/[^a-z0-9]/g, '');

      // 1. Search in local companies prop
      let matchedComp = companies.find(c => {
        const cid = (c.id || '').toLowerCase();
        const cname = (c.companyName || '').toLowerCase();
        return (
          cid === searchLower ||
          cname === searchLower ||
          (cid && searchNorm && cid.replace(/[^a-z0-9]/g, '') === searchNorm) ||
          (cname && searchNorm && cname.replace(/[^a-z0-9]/g, '') === searchNorm)
        );
      });

      // 2. If not found in prop, fetch live from server
      if (!matchedComp && searchKey) {
        try {
          const directRes = await fetch(`/api/public/companies/${encodeURIComponent(searchKey)}`);
          if (directRes.ok) {
            const directData = await directRes.json();
            if (directData.company) {
              matchedComp = directData.company;
            }
          }
        } catch (err) {
          // ignore
        }
      }

      const searchUpper = searchKey.toUpperCase();
      if (matchedComp) {
        onSelectCompany(matchedComp);
        onClose();
      } else if (onSelectPanel && (searchUpper.startsWith('PANEL-') || searchUpper.startsWith('NJ-') || searchUpper.startsWith('BFP-'))) {
        onSelectPanel(searchKey);
        onClose();
      } else {
        setScanError(`Unrecognized QR code or contractor record not found (${searchKey}).`);
      }
    }, 400);
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanningImage(true);
    setScanError(null);
    setScanSuccess(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        const scales = [800, 1200, 500];
        let foundResult: string | null = null;

        for (const maxDim of scales) {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) continue;

          let width = img.width;
          let height = img.height;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          canvas.width = width;
          canvas.height = height;
          ctx.drawImage(img, 0, 0, width, height);

          const res = await decodeQRCodeFromCanvas(canvas);
          if (res) {
            foundResult = res;
            break;
          }
        }

        setIsScanningImage(false);

        if (foundResult) {
          handleDecodedData(foundResult);
        } else {
          setScanError('No readable QR code found in this image. Ensure the contractor QR placard is clearly framed.');
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const filteredCompanies = companies.filter(c =>
    (c.companyName || '').toLowerCase().includes(manualQuery.toLowerCase()) ||
    (c.id || '').toLowerCase().includes(manualQuery.toLowerCase()) ||
    (c.email || '').toLowerCase().includes(manualQuery.toLowerCase())
  );

  const filteredPanels = panels.filter(p =>
    (p.id || '').toLowerCase().includes(manualQuery.toLowerCase()) ||
    (p.buildingName || '').toLowerCase().includes(manualQuery.toLowerCase()) ||
    (p.address || '').toLowerCase().includes(manualQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#0a0505] border border-red-900/40 rounded-3xl max-w-xl w-full shadow-2xl overflow-hidden relative text-slate-100 font-sans">
        
        {/* Header Bar */}
        <div className="p-5 border-b border-red-950/40 bg-gradient-to-r from-red-950/40 to-slate-950 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-red-600/20 border border-red-500/30 text-red-400 rounded-2xl">
              <QrCode size={20} className="animate-pulse" />
            </div>
            <div>
              <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-red-500">
                {subtitle}
              </span>
              <h3 className="text-base font-extrabold text-white uppercase tracking-tight flex items-center gap-2">
                <span>{title}</span>
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab Controls */}
        <div className="flex bg-slate-950 border-b border-red-950/30 p-2 gap-2">
          <button
            onClick={() => setActiveTab('camera')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'camera' ? 'bg-red-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Camera size={14} />
            <span>Live Lens</span>
          </button>
          <button
            onClick={() => setActiveTab('upload')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'upload' ? 'bg-red-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Upload size={14} />
            <span>Upload Image</span>
          </button>
          <button
            onClick={() => setActiveTab('manual')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'manual' ? 'bg-red-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Search size={14} />
            <span>Search Agency</span>
          </button>
        </div>

        {/* Notifications */}
        {scanError && (
          <div className="m-4 p-3 bg-red-950/40 border border-red-900/50 rounded-xl text-red-400 text-xs flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{scanError}</span>
          </div>
        )}

        {scanSuccess && (
          <div className="m-4 p-3 bg-emerald-950/40 border border-emerald-900/50 rounded-xl text-emerald-400 text-xs flex items-center gap-2 animate-pulse">
            <CheckCircle2 size={15} className="shrink-0" />
            <span className="font-mono font-bold">{scanSuccess}</span>
          </div>
        )}

        {/* Tab 1: Live Lens */}
        {activeTab === 'camera' && (
          <div className="p-6 text-center space-y-4">
            <p className="text-xs text-slate-400">Point your camera lens at any contractor's printed QR placard or decal sticker.</p>

            {cameraPermissionError ? (
              <div className="p-4 bg-amber-950/30 border border-amber-900/40 rounded-xl text-amber-400 text-xs space-y-2">
                <AlertTriangle size={18} className="mx-auto" />
                <p>{cameraPermissionError}</p>
              </div>
            ) : (
              <div className="relative max-w-xs mx-auto aspect-square bg-black border-2 border-red-950/60 rounded-2xl overflow-hidden shadow-2xl">
                <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" />
                <canvas ref={scanCanvasRef} className="hidden" />

                <div className="absolute inset-0 border-[20px] border-black/60 pointer-events-none flex items-center justify-center">
                  <div className="w-full h-full border-2 border-dashed border-red-500 rounded-lg relative">
                    <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-amber-400" />
                    <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-amber-400" />
                    <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-amber-400" />
                    <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-amber-400" />
                    <div className="absolute left-0 w-full h-0.5 bg-red-500 shadow-[0_0_8px_#ef4444] animate-bounce top-1/2" />
                  </div>
                </div>

                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-black/80 rounded-full text-[9px] font-mono text-red-400 font-bold">
                  SCANNING CONTRACTOR QR
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Upload Image */}
        {activeTab === 'upload' && (
          <div className="p-6 text-center space-y-4">
            <p className="text-xs text-slate-400">Select a QR placard screenshot or photo from your device.</p>

            <div className="relative border-2 border-dashed border-red-900/40 hover:border-red-500 rounded-2xl p-8 bg-slate-950/60 group transition-all cursor-pointer max-w-sm mx-auto">
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              <div className="space-y-2 flex flex-col items-center">
                <div className="w-12 h-12 rounded-2xl bg-red-950/40 border border-red-900/40 flex items-center justify-center text-red-400 group-hover:scale-105 transition-transform">
                  {isScanningImage ? <RefreshCw size={20} className="animate-spin text-amber-400" /> : <Upload size={20} />}
                </div>
                <div>
                  <span className="block text-xs font-bold text-slate-200">
                    {isScanningImage ? 'Parsing QR details...' : 'Click or drop contractor QR photo here'}
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-1">Supports PNG, JPG, or PDF Placard Screenshots</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Manual Search */}
        {activeTab === 'manual' && (
          <div className="p-5 space-y-4">
            <div className="relative">
              <Search className="absolute left-3.5 top-3 text-slate-500" size={15} />
              <input
                type="text"
                placeholder="Type contractor company name or ID..."
                value={manualQuery}
                onChange={(e) => setManualQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-red-900/40 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-red-500 font-mono"
              />
            </div>

            <div className="max-h-60 overflow-y-auto space-y-2 divide-y divide-slate-900">
              {filteredPanels.length > 0 && onSelectPanel && (
                <div className="pb-2 space-y-1.5">
                  <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-amber-400 block px-1">
                    Equipment Decal Tags
                  </span>
                  {filteredPanels.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => {
                        onSelectPanel(p.id);
                        onClose();
                      }}
                      className="p-2.5 hover:bg-slate-900 rounded-xl transition-colors cursor-pointer flex items-center justify-between"
                    >
                      <div>
                        <h4 className="text-xs font-bold text-slate-200">{p.buildingName}</h4>
                        <p className="text-[10px] text-slate-500 font-mono">Decal: {p.id}</p>
                      </div>
                      <span className="text-[10px] font-mono text-amber-400 bg-amber-950/40 border border-amber-900/40 px-2 py-0.5 rounded font-bold">
                        OPEN DECAL
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {filteredCompanies.map((c) => (
                <div
                  key={c.id}
                  onClick={() => {
                    onSelectCompany(c);
                    onClose();
                  }}
                  className="pt-2 p-3 hover:bg-slate-900 rounded-xl transition-colors cursor-pointer flex items-center justify-between"
                >
                  <div>
                    <h4 className="text-xs font-bold text-slate-200">{c.companyName}</h4>
                    <p className="text-[10px] text-slate-500 font-mono">ID: {c.id}</p>
                  </div>
                  <span className="text-[10px] font-mono text-red-400 bg-red-950/40 border border-red-900/40 px-2 py-0.5 rounded font-bold">
                    SELECT
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
