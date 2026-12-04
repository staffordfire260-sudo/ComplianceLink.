import { useState, useEffect, FormEvent, useRef, ChangeEvent } from 'react';
import { 
  Flame, 
  ShieldCheck, 
  Plus, 
  User, 
  Building, 
  ChevronDown, 
  Shield, 
  Lock, 
  Check, 
  AlertCircle,
  HelpCircle,
  Clock,
  LogIn,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  QrCode,
  Camera,
  Upload,
  Scan,
  Search,
  X,
  ExternalLink,
  Eye,
  EyeOff
} from 'lucide-react';
import jsQR from 'jsqr';
import { FireCompany, AhjOfficial } from '../types';
import fireProtectionBg from '../assets/images/fire_protection_bg_1783363682268.jpg';
import ComplianceLinkLogo from './ComplianceLinkLogo';
import { parseScannedQrCode } from '../utils/qrCodeHelper';

interface ComplianceLinkGatewayProps {
  onLoginSuccess: (company: FireCompany, token: string) => void;
  onEnterBureau: (officerName: string, badgeOrDept: string, officialProfile?: AhjOfficial) => void;
  onNavigate?: (route: { path: string; id?: string; name?: string; building?: string; contractor?: string }) => void;
}

function safeStorageSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors in restricted embedded contexts
  }
}

async function fetchJsonWithRetry(
  url: string,
  init?: RequestInit,
  retries = 2
): Promise<{ res: Response; data: any }> {
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, init);
      const rawText = await res.text();
      let parsed: any = null;

      if (rawText) {
        try {
          parsed = JSON.parse(rawText);
        } catch {
          parsed = null;
        }
      }

      const isTransientProxyStatus = res.status === 502 || res.status === 503 || res.status === 504;
      if ((isTransientProxyStatus || (!parsed && !res.ok && res.status >= 500)) && attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 900 * (attempt + 1)));
        continue;
      }

      if (!parsed) {
        parsed = {
          error: res.ok
            ? 'Received an unexpected non-JSON server response.'
            : `Service temporarily unavailable (HTTP ${res.status}). Please retry in a moment.`
        };
      }

      return { res, data: parsed };
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 900 * (attempt + 1)));
        continue;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Unable to reach server.');
}

export default function ComplianceLinkGateway({ onLoginSuccess, onEnterBureau, onNavigate }: ComplianceLinkGatewayProps) {
  // Portal select lists
  const [companies, setCompanies] = useState<FireCompany[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Contractor Portal States
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [contractorInspector, setContractorInspector] = useState<string>('');
  const [contractorLicense, setContractorLicense] = useState<string>('');
  const [contractorPassword, setContractorPassword] = useState<string>('');
  const [showContractorPassword, setShowContractorPassword] = useState(false);
  const [isContractorSubmitting, setIsContractorSubmitting] = useState(false);
  const [contractorError, setContractorError] = useState<string | null>(null);
  const [claimSetup, setClaimSetup] = useState<{
    companyId: string;
    companyName: string;
    email: string;
    password: string;
    confirmPassword: string;
    inspectorName?: string;
    licenseNumber?: string;
  } | null>(null);
  const [isClaimingPassword, setIsClaimingPassword] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [showClaimPassword, setShowClaimPassword] = useState(false);

  // Bureau / AHJ Portal States
  const [ahjEmail, setAhjEmail] = useState('');
  const [ahjPassword, setAhjPassword] = useState('');
  const [isBureauSubmitting, setIsBureauSubmitting] = useState(false);
  const [bureauError, setBureauError] = useState<string | null>(null);

  // AHJ Official Registration Modal State
  const [showAhjRegisterModal, setShowAhjRegisterModal] = useState(false);
  const [isAhjRegistering, setIsAhjRegistering] = useState(false);
  const [ahjRegisterError, setAhjRegisterError] = useState<string | null>(null);
  const [ahjRegisterSuccess, setAhjRegisterSuccess] = useState<string | null>(null);
  const [ahjRegisterForm, setAhjRegisterForm] = useState({
    departmentName: '',
    officerName: '',
    title: 'Fire Official',
    email: '',
    password: '',
    confirmPassword: '',
    jurisdictionCode: '',
    phone: ''
  });

  // Onboard Register Modal State
  const [showOnboardModal, setShowOnboardModal] = useState(false);
  const [onboardForm, setOnboardForm] = useState({
    companyName: '',
    email: '',
    password: '',
    phone: '',
    address: '',
    licenseAlarm: '',
    licenseSprinkler: '',
    licenseKitchenSuppression: '',
    licenseKitchenHood: ''
  });
  const [onboardError, setOnboardError] = useState<string | null>(null);
  const [onboardSuccess, setOnboardSuccess] = useState<string | null>(null);
  const [showOnboardPassword, setShowOnboardPassword] = useState(false);

  // Admin login dialog state
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  // QR Decal Scanner & Registry Lookup States
  const [activeScanTab, setActiveScanTab] = useState<'manual' | 'upload' | 'camera'>('manual');
  const [manualSearchQuery, setManualSearchQuery] = useState('');
  const [allPanels, setAllPanels] = useState<any[]>([]);
  const [isScanningImage, setIsScanningImage] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanSuccess, setScanSuccess] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraPermissionError, setCameraPermissionError] = useState<string | null>(null);

  // Webcam Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastScanTimeRef = useRef<number>(0);

  // Fetch registered companies and panels on load
  useEffect(() => {
    async function fetchCompanies() {
      try {
        const { res, data } = await fetchJsonWithRetry('/api/public/companies');
        if (res.ok) {
          setCompanies(data.companies || []);
        }
      } catch (err) {
        console.error('Failed to load registered companies:', err);
      } finally {
        setIsLoading(false);
      }
    }

    async function fetchPanels() {
      try {
        const { res, data } = await fetchJsonWithRetry('/api/fire-prev/panels');
        if (res.ok) {
          setAllPanels(data.panels || []);
        }
      } catch (err) {
        console.error('Failed to load panels registry:', err);
      }
    }

    fetchCompanies();
    fetchPanels();
  }, []);

  // Monitor camera activity based on tab selections
  useEffect(() => {
    if (isCameraActive && activeScanTab === 'camera') {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isCameraActive, activeScanTab]);

  // Multi-pass robust QR code decoder supporting BarcodeDetector API, jsQR, and adaptive thresholding
  const decodeQRCodeFromCanvas = async (canvas: HTMLCanvasElement): Promise<string | null> => {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    // Pass 1: Browser Native BarcodeDetector API (GPU/Hardware accelerated in Chrome/Safari/Edge)
    if ('BarcodeDetector' in window) {
      try {
        const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
        const barcodes = await detector.detect(canvas);
        if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
          return barcodes[0].rawValue;
        }
      } catch (e) {
        // Fallback to jsQR
      }
    }

    const width = canvas.width;
    const height = canvas.height;
    if (width === 0 || height === 0) return null;

    // Pass 2: Standard jsQR on raw RGBA
    try {
      const imageData = ctx.getImageData(0, 0, width, height);
      const code = jsQR(imageData.data, imageData.width, imageData.height);
      if (code && code.data) {
        return code.data;
      }

      // Pass 3: Adaptive Binarization / Contrast Boost for yellow placards & dark decals
      const binarizedData = new Uint8ClampedArray(imageData.data.length);
      const data = imageData.data;
      let totalLum = 0;
      const len = data.length;
      for (let i = 0; i < len; i += 4) {
        totalLum += (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
      }
      const avgLum = totalLum / (len / 4);

      for (let i = 0; i < len; i += 4) {
        const lum = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
        const v = lum > avgLum ? 255 : 0;
        binarizedData[i] = v;
        binarizedData[i + 1] = v;
        binarizedData[i + 2] = v;
        binarizedData[i + 3] = 255;
      }

      const binarizedCode = jsQR(binarizedData, width, height);
      if (binarizedCode && binarizedCode.data) {
        return binarizedCode.data;
      }

      // Pass 4: Inverted Binarization (light QR on dark background)
      for (let i = 0; i < len; i += 4) {
        binarizedData[i] = 255 - binarizedData[i];
        binarizedData[i + 1] = 255 - binarizedData[i + 1];
        binarizedData[i + 2] = 255 - binarizedData[i + 2];
      }

      const invertedCode = jsQR(binarizedData, width, height);
      if (invertedCode && invertedCode.data) {
        return invertedCode.data;
      }
    } catch (err) {
      console.error('Frame parsing error:', err);
    }

    return null;
  };

  const startCamera = async () => {
    setCameraPermissionError(null);
    setScanError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraPermissionError('Camera API is not supported in this browser context. You can upload a QR image/photo or search by Decal ID.');
      setIsCameraActive(false);
      return;
    }

    let stream: MediaStream | null = null;
    try {
      // 1. Try rear camera ideally first (for mobile devices)
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
    } catch (err1) {
      console.warn('Ideal environment camera request failed, trying default video source:', err1);
      try {
        // 2. Fallback to any available default camera/webcam (for laptops / desktops)
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      } catch (err2: any) {
        console.error('Camera capture activation error:', err2);
        const msg = err2?.name === 'NotAllowedError' || err2?.name === 'PermissionDeniedError'
          ? 'Camera permission denied. Please allow camera access in browser permissions or upload a QR photo/screenshot.'
          : err2?.name === 'NotFoundError' || err2?.name === 'OverconstrainedError' || err2?.message?.includes('Requested device not found')
          ? 'No active camera or webcam device detected on this hardware. You can upload a QR photo/screenshot above or search by Decal ID directly.'
          : 'Could not access camera stream. You can upload a photo/screenshot of the QR code or search by Decal ID.';
        setCameraPermissionError(msg);
        setIsCameraActive(false);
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
          console.warn('Video play execution deferred or prevented:', e);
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
    setScanSuccess(`COMPLIANCE DECAL QR VERIFIED!`);

    setTimeout(() => {
      setScanSuccess(null);
      let cleaned = data.trim();
      try {
        cleaned = decodeURIComponent(cleaned);
      } catch (e) {
        // ignore
      }

      // Robust QR Code parsing using parseScannedQrCode helper
      const parsed = parseScannedQrCode(cleaned);
      if (parsed) {
        if (parsed.type === 'panel') {
          onNavigate?.({ 
            path: 'inspector', 
            id: parsed.id, 
            building: parsed.building, 
            contractor: parsed.contractor 
          });
          return;
        } else if (parsed.type === 'company') {
          onNavigate?.({ 
            path: 'company', 
            id: parsed.id, 
            name: parsed.name || parsed.contractor 
          });
          return;
        }
      }

      // Check for /panel/, /company/, /contractor/ in any full URL or route path
      const panelIdx = cleaned.toLowerCase().indexOf('/panel/');
      const companyIdx = cleaned.toLowerCase().indexOf('/company/');
      const contractorIdx = cleaned.toLowerCase().indexOf('/contractor/');

      if (panelIdx !== -1) {
        let panelId = cleaned.substring(panelIdx + 7).split('?')[0].split('#')[0].trim();
        panelId = panelId.replace(/\/+$/, '');
        if (panelId) {
          onNavigate?.({ path: 'inspector', id: panelId });
          return;
        }
      } else if (companyIdx !== -1) {
        let companyId = cleaned.substring(companyIdx + 9).split('?')[0].split('#')[0].trim();
        companyId = companyId.replace(/\/+$/, '');
        if (companyId) {
          onNavigate?.({ path: 'company', id: companyId });
          return;
        }
      } else if (contractorIdx !== -1) {
        let companyId = cleaned.substring(contractorIdx + 12).split('?')[0].split('#')[0].trim();
        companyId = companyId.replace(/\/+$/, '');
        if (companyId) {
          onNavigate?.({ path: 'company', id: companyId });
          return;
        }
      }

      // Standalone codes without URL structure (e.g. PANEL-CAPRI-01, BFP-98214, comp-gardenstate)
      let cleanCode = cleaned.replace(/\/+$/, '').trim();
      // If full URL was passed without standard routes
      if (cleanCode.startsWith('http://') || cleanCode.startsWith('https://')) {
        try {
          const urlObj = new URL(cleanCode);
          const parts = urlObj.pathname.split('/').filter(Boolean);
          if (parts.length >= 2 && (parts[0] === 'company' || parts[0] === 'contractor')) {
            onNavigate?.({ path: 'company', id: parts[1] });
            return;
          } else if (parts.length >= 2 && parts[0] === 'panel') {
            onNavigate?.({ path: 'inspector', id: parts[1] });
            return;
          }
        } catch (e) {
          // ignore
        }
      }

      const matchedComp = companies.find(c => 
        c.id.toLowerCase() === cleanCode.toLowerCase() || 
        c.companyName.toLowerCase() === cleanCode.toLowerCase()
      );

      if (matchedComp || cleanCode.toLowerCase().startsWith('co-') || cleanCode.toLowerCase().startsWith('comp-')) {
        const compId = matchedComp ? matchedComp.id : cleanCode;
        onNavigate?.({ path: 'company', id: compId });
      } else {
        // Direct navigate to inspector panel page
        onNavigate?.({ path: 'inspector', id: cleanCode });
      }
    }, 500);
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
        // Try multiple canvas scales for maximum QR detection hit rate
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
          setScanError('No QR barcode recognized in this image. Tip: Ensure the image contains a clear QR sticker decal or company placard, or enter any Decal ID in the Manual Search tab.');
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Update contractor license auto-filled field when company is selected
  useEffect(() => {
    if (!selectedCompanyId) {
      setContractorLicense('');
      return;
    }
    const comp = companies.find(c => c.id === selectedCompanyId);
    if (comp && comp.licenseInfo) {
      // Find any active license info to display
      const lic = comp.licenseInfo.sprinkler || comp.licenseInfo.fireAlarm || comp.licenseInfo.kitchenSuppression || comp.licenseInfo.kitchenHood || 'ACTIVE STATE CREDENTIAL';
      setContractorLicense(lic);
    }
  }, [selectedCompanyId, companies]);

  // Handle Contractor Portal sign-in
  const handleContractorSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setContractorError(null);

    if (!selectedCompanyId) {
      setContractorError('Please select your licensed protection agency.');
      return;
    }
    if (!contractorInspector.trim()) {
      setContractorError('Please specify the field inspector name.');
      return;
    }

    const company = companies.find(c => c.id === selectedCompanyId);
    if (!company) {
      setContractorError('Agency record not found.');
      return;
    }

    setIsContractorSubmitting(true);
    try {
      // Authenticate with agency credentials
      const { res, data } = await fetchJsonWithRetry('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: company.id,
          email: company.email,
          password: contractorPassword.trim()
        })
      });

      if (res.status === 409 && data.needsPasswordSetup) {
        setClaimError(null);
        setClaimSetup({
          companyId: data.companyId || company.id,
          companyName: data.companyName || company.companyName,
          email: '',
          password: contractorPassword.trim(),
          confirmPassword: contractorPassword.trim(),
          inspectorName: contractorInspector.trim(),
          licenseNumber: contractorLicense
        });
        setIsContractorSubmitting(false);
        return;
      }

      if (!res.ok) {
        setContractorError(
          data.error === 'Invalid email or password.' 
            ? 'Invalid password for this contractor agency. Please check the Agency Password field.' 
            : (data.error || 'Failed to authenticate contractor agency credentials.')
        );
        setIsContractorSubmitting(false);
        return;
      }

      // Save custom inspector name to localStorage for session use
      safeStorageSet('nj_fire_inspector_name', contractorInspector.trim());
      safeStorageSet('nj_fire_inspector_license', contractorLicense);

      onLoginSuccess(data.company, data.token);
    } catch (err: any) {
      setContractorError(
        err?.message && err.message !== 'Failed to fetch'
          ? err.message
          : 'Unable to reach state certification server. Please wait a moment and try again.'
      );
    } finally {
      setIsContractorSubmitting(false);
    }
  };

  // One-time password activation for cloud-synced agency accounts
  const handleClaimPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!claimSetup) return;
    setClaimError(null);

    const cleanEmail = claimSetup.email.trim();
    const cleanPassword = claimSetup.password.trim();
    const cleanConfirm = claimSetup.confirmPassword.trim();

    if (!cleanEmail) {
      setClaimError('Please enter your registered agency email address to confirm ownership.');
      return;
    }
    if (cleanPassword.length < 4) {
      setClaimError('Access password must be at least 4 characters long.');
      return;
    }
    if (cleanPassword !== cleanConfirm) {
      setClaimError('Passwords do not match. Please verify both password fields.');
      return;
    }

    setIsClaimingPassword(true);
    try {
      const { res, data } = await fetchJsonWithRetry('/api/auth/claim-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: claimSetup.companyId,
          email: cleanEmail,
          password: cleanPassword
        })
      });
      if (!res.ok) {
        setClaimError(data.error || 'Could not activate agency password.');
        return;
      }

      if (claimSetup.inspectorName) {
        safeStorageSet('nj_fire_inspector_name', claimSetup.inspectorName);
      }
      if (claimSetup.licenseNumber) {
        safeStorageSet('nj_fire_inspector_license', claimSetup.licenseNumber);
      }
      setClaimSetup(null);
      setShowAdminLogin(false);
      onLoginSuccess(data.company, data.token);
    } catch (err) {
      setClaimError('Network error activating agency password. Please try again.');
    } finally {
      setIsClaimingPassword(false);
    }
  };

  // Handle Bureau / AHJ Login submit
  const handleBureauSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBureauError(null);

    if (!ahjEmail.trim()) {
      setBureauError('Official AHJ email address is required.');
      return;
    }
    if (!ahjPassword.trim()) {
      setBureauError('Official AHJ security password is required.');
      return;
    }

    setIsBureauSubmitting(true);
    try {
      const { res, data } = await fetchJsonWithRetry('/api/ahj/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: ahjEmail.trim(),
          password: ahjPassword.trim()
        })
      });

      if (!res.ok) {
        setBureauError(data.error || 'Failed to authenticate AHJ official credentials.');
        return;
      }

      if (data.token) {
        safeStorageSet('nj_bureau_token', data.token);
      }
      if (data.official) {
        safeStorageSet('nj_bureau_official', JSON.stringify(data.official));
        safeStorageSet('nj_bureau_officer_name', data.official.officerName);
        safeStorageSet('nj_bureau_department_name', data.official.departmentName);
        safeStorageSet('nj_bureau_title', data.official.title);
        safeStorageSet('nj_bureau_email', data.official.email);
        safeStorageSet('nj_bureau_badge_id', data.official.jurisdictionCode || 'NJ-DFS-AUTH');
      }

      onEnterBureau(
        data.official?.officerName || 'Fire Official', 
        data.official?.departmentName || 'Bureau of Fire Prevention', 
        data.official
      );
    } catch (err) {
      setBureauError('Error contacting state AHJ verification service. Please try again.');
    } finally {
      setIsBureauSubmitting(false);
    }
  };

  // Handle Official AHJ Registration submit
  const handleAhjRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAhjRegisterError(null);
    setAhjRegisterSuccess(null);

    const { departmentName, officerName, title, email, password, confirmPassword, jurisdictionCode, phone } = ahjRegisterForm;

    if (!departmentName.trim() || !officerName.trim() || !email.trim() || !password.trim()) {
      setAhjRegisterError('Please fill out all required fields: Department Name, Officer Name, Official Email, and Password.');
      return;
    }

    if (password !== confirmPassword) {
      setAhjRegisterError('Passwords do not match. Please verify.');
      return;
    }

    if (password.length < 6) {
      setAhjRegisterError('Password must be at least 6 characters.');
      return;
    }

    setIsAhjRegistering(true);
    try {
      const { res, data } = await fetchJsonWithRetry('/api/ahj/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          departmentName: departmentName.trim(),
          officerName: officerName.trim(),
          title: (title || 'Fire Official').trim(),
          email: email.trim(),
          password: password.trim(),
          jurisdictionCode: jurisdictionCode.trim() || 'NJ-DFS-AUTH',
          phone: phone.trim()
        })
      });

      if (!res.ok) {
        setAhjRegisterError(data.error || 'AHJ official registration failed.');
        return;
      }

      setAhjRegisterSuccess('Official AHJ Bureau Registered Successfully! Initializing AHJ Workspace...');
      
      if (data.token) {
        safeStorageSet('nj_bureau_token', data.token);
      }
      if (data.official) {
        safeStorageSet('nj_bureau_official', JSON.stringify(data.official));
        safeStorageSet('nj_bureau_officer_name', data.official.officerName);
        safeStorageSet('nj_bureau_department_name', data.official.departmentName);
        safeStorageSet('nj_bureau_title', data.official.title);
        safeStorageSet('nj_bureau_email', data.official.email);
        safeStorageSet('nj_bureau_badge_id', data.official.jurisdictionCode || 'NJ-DFS-AUTH');
      }

      setTimeout(() => {
        setShowAhjRegisterModal(false);
        setAhjEmail(email.trim());
        setAhjPassword(password.trim());
        onEnterBureau(
          data.official?.officerName || officerName, 
          data.official?.departmentName || departmentName, 
          data.official
        );
      }, 1000);
    } catch (err) {
      setAhjRegisterError('Network error during AHJ bureau registration.');
    } finally {
      setIsAhjRegistering(false);
    }
  };

  // Handle Onboard Agency Submit
  const handleOnboardSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setOnboardError(null);
    setOnboardSuccess(null);

    const { companyName, email, password, phone, address, licenseAlarm, licenseSprinkler, licenseKitchenSuppression, licenseKitchenHood } = onboardForm;

    if (!companyName || !email || !password || !phone || !address) {
      setOnboardError('Please fill out all required fields.');
      return;
    }

    try {
      const { res, data } = await fetchJsonWithRetry('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName,
          email,
          password,
          phone,
          address,
          licenseInfo: {
            fireAlarm: licenseAlarm,
            sprinkler: licenseSprinkler,
            kitchenSuppression: licenseKitchenSuppression,
            kitchenHood: licenseKitchenHood
          }
        })
      });

      if (!res.ok) {
        setOnboardError(data.error || 'Onboarding failed.');
        return;
      }

      setOnboardSuccess('Agency successfully onboarded! You can now select it from the dropdown to log in.');
      
      // Refresh companies list
      const { res: listRes, data: listData } = await fetchJsonWithRetry('/api/public/companies');
      if (listRes.ok) {
        setCompanies(listData.companies || []);
      }

      // Pre-select the newly registered company and set its password
      setSelectedCompanyId(data.company.id);
      setContractorPassword(password.trim());

      setTimeout(() => {
        setShowOnboardModal(false);
        setOnboardSuccess(null);
        setOnboardForm({
          companyName: '',
          email: '',
          password: '',
          phone: '',
          address: '',
          licenseAlarm: '',
          licenseSprinkler: '',
          licenseKitchenSuppression: '',
          licenseKitchenHood: ''
        });
      }, 1500);

    } catch (err) {
      setOnboardError('Error communicating with state database. Please try again.');
    }
  };

  // Custom Full Agency Admin sign-in (allows logging in directly with email and password)
  const handleAdminSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setAdminError(null);

    try {
      const { res, data } = await fetchJsonWithRetry('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, password: adminPassword })
      });

      if (res.status === 409 && data.needsPasswordSetup) {
        setShowAdminLogin(false);
        setClaimError(null);
        setClaimSetup({
          companyId: data.companyId || '',
          companyName: data.companyName || 'Contractor Agency',
          email: adminEmail.trim(),
          password: adminPassword.trim(),
          confirmPassword: adminPassword.trim()
        });
        return;
      }
      if (!res.ok) {
        setAdminError(data.error || 'Authentication failed.');
        return;
      }

      onLoginSuccess(data.company, data.token);
      setShowAdminLogin(false);
    } catch (err) {
      setAdminError('Failed to communicate with state database. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-[#080101] text-slate-100 flex flex-col justify-between relative overflow-hidden font-sans select-none selection:bg-red-600 selection:text-white">
      
      {/* Visual Background - High-fidelity Fire Protection Collage Background with Ambient Glow */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden select-none">
        {/* Full screen Background Image */}
        <div 
          className="absolute inset-0 bg-cover bg-center brightness-[0.88] contrast-[1.05] saturate-[1.15] opacity-95"
          style={{ 
            backgroundImage: `url(${fireProtectionBg})`
          }}
        />

        {/* Glow Radial Lights to highlight borders & add depth */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[500px] bg-red-950/20 rounded-full blur-[200px]" />
        <div className="absolute bottom-10 left-10 w-[500px] h-[500px] bg-red-900/10 rounded-full blur-[180px]" />
        <div className="absolute top-10 right-10 w-[500px] h-[500px] bg-red-900/10 rounded-full blur-[180px]" />

        {/* Honeycomb Honey Mesh Pattern SVG overlay with Glowing Intersection Dots */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.12]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="honey-hexagons" width="120" height="207.84" patternUnits="userSpaceOnUse">
              <path d="M60 0 L120 34.64 L120 103.92 L60 138.56 L0 103.92 L0 34.64 Z" fill="none" stroke="#2563eb" strokeWidth="1" className="opacity-40" />
              <path d="M0 207.84 L60 173.2 L120 207.84" fill="none" stroke="#2563eb" strokeWidth="1" className="opacity-40" />
              <path d="M60 138.56 L120 173.2 L120 207.84" fill="none" stroke="#2563eb" strokeWidth="1" className="opacity-40" />
              <path d="M0 207.84 L0 173.2 L60 138.56" fill="none" stroke="#2563eb" strokeWidth="1" className="opacity-40" />
              
              {/* Pulsing orange glowing vertices exactly like the image */}
              <circle cx="60" cy="0" r="2.5" fill="#f97316" className="animate-pulse" />
              <circle cx="120" cy="34.64" r="1.5" fill="#2563eb" />
              <circle cx="120" cy="103.92" r="1.5" fill="#2563eb" />
              <circle cx="60" cy="138.56" r="2.5" fill="#f97316" className="animate-pulse" />
              <circle cx="0" cy="103.92" r="1.5" fill="#2563eb" />
              <circle cx="0" cy="34.64" r="1.5" fill="#2563eb" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#honey-hexagons)" />
        </svg>

        {/* Dark elegant visual overlay gradient to guarantee readable forms and contrast */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0c101d]/30 via-[#080b14]/60 to-[#04060d]/85" />
      </div>

      {/* 1. TOP HEADER NAVIGATION STRIP */}
      <header className="relative z-10 w-full border-b border-blue-950/20 bg-transparent px-4 py-3 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2">
          {/* Status Indicators Left */}
          <div className="flex items-center gap-2.5 text-[10px] sm:text-xs font-mono tracking-wider text-blue-500/90">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10b981] animate-pulse shadow-[0_0_8px_#10b981]" />
            <span className="font-bold uppercase tracking-wider">SYSTEM ONLINE</span>
            <span className="text-slate-800">|</span>
            <span className="text-blue-500/70 font-medium">NFPA 72 • NFPA 25 • NFPA 13</span>
          </div>

          {/* Portal Version Right */}
          <div className="text-[10px] sm:text-xs font-mono tracking-widest text-blue-500/90 font-bold uppercase flex items-center gap-1">
            <span>PORTAL V3.2.1</span>
          </div>
        </div>
      </header>

      {/* 2. CENTRAL CONTAINER */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12 max-w-7xl w-full mx-auto">
        
        {/* LOGO & HERO HEADING ZONE */}
        <div className="flex flex-col items-center text-center mb-8 sm:mb-12 animate-in fade-in slide-in-from-top-4 duration-500">
          
          {/* Custom designed high-fidelity logo element */}
          <div className="relative mb-5 flex items-center justify-center">
            <ComplianceLinkLogo size="xl" />
          </div>

          {/* Compliance Link Main Title */}
          <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white font-display flex items-center gap-1">
            COMPLIANCE <span className="text-[#2563eb] tracking-tighter drop-shadow-[0_0_15px_rgba(37,99,235,0.35)]">LINK</span>
          </h1>

          {/* Subtitle tag */}
          <p className="text-[10px] sm:text-xs font-mono tracking-[0.22em] text-[#2563eb] uppercase font-bold mt-2.5">
            FIRE PROTECTION • INSPECTION • SAFETY
          </p>

          {/* Subtle separator flame icon */}
          <div className="flex items-center gap-4 w-full max-w-[200px] mt-4">
            <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-blue-900/50" />
            <Flame size={12} className="text-blue-600/60 fill-blue-950/45" />
            <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-blue-950/50" />
          </div>
        </div>

        {/* DOUBLE PANEL GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 w-full max-w-3xl">
          
          {/* ========================================================== */}
          {/* CARD A: CONTRACTOR PORTAL */}
          {/* ========================================================== */}
          <div className="bg-slate-900/90 backdrop-blur-2xl rounded-2xl border border-blue-500/30 overflow-hidden shadow-[0_20px_45px_-12px_rgba(37,99,235,0.2)] flex flex-col justify-between hover:border-[#2563eb] transition-all duration-300 p-4 sm:p-5 group relative">
            <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-blue-600 via-[#2563eb] to-indigo-600 opacity-100" />
            
            <div>
              {/* Header row */}
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#2563eb]/15 border border-[#2563eb]/40 flex items-center justify-center text-blue-400 shadow-md shadow-[#2563eb]/10">
                    <Building size={16} className="stroke-[2.2]" />
                  </div>
                  <div>
                    <span className="block text-[9px] font-mono tracking-wider text-[#2563eb] font-bold uppercase leading-none mb-0.5">
                      § 104.1 - FACILITY USER
                    </span>
                    <h3 className="text-xs sm:text-sm font-black text-white font-display uppercase tracking-tight leading-none">
                      CONTRACTOR PORTAL
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setOnboardError(null);
                    setOnboardSuccess(null);
                    setShowOnboardModal(true);
                  }}
                  className="px-2.5 py-1 bg-[#2563eb]/15 hover:bg-[#2563eb]/30 border border-[#2563eb]/40 hover:border-[#2563eb] rounded-md text-[10px] font-mono tracking-wider text-blue-300 font-bold uppercase transition-all flex items-center gap-1 cursor-pointer shadow-sm"
                >
                  <Plus size={10} />
                  <span>ONBOARD</span>
                </button>
              </div>

              {/* Description */}
              <p className="text-[11px] text-slate-300 font-medium leading-relaxed mb-4">
                Access tools for authorized fire safety agencies and inspection companies with active state credentials.
              </p>

              {contractorError && (
                <div className="p-2.5 bg-red-950/60 border border-red-500/50 rounded-lg text-red-300 text-[11px] mb-3 flex gap-1.5 items-start font-medium shadow-sm">
                  <AlertCircle size={13} className="shrink-0 mt-0.5 text-red-400" />
                  <span>{contractorError}</span>
                </div>
              )}

              {/* Interactive portal form */}
              <form onSubmit={handleContractorSubmit} className="space-y-3">
                
                {/* licensed protection agency select */}
                <div>
                  <label className="block text-[9px] font-mono font-bold uppercase tracking-wider text-slate-300 mb-1">
                    LICENSED PROTECTION AGENCY
                  </label>
                  <div className="relative">
                    <select
                      value={selectedCompanyId}
                      onChange={(e) => setSelectedCompanyId(e.target.value)}
                      required
                      className="w-full appearance-none px-3 py-2 bg-slate-950/90 border border-slate-700 focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/20 rounded-lg text-xs text-white focus:outline-none transition-all pr-8 cursor-pointer font-medium shadow-inner"
                    >
                      <option value="">Select agency...</option>
                      {companies.map(c => (
                        <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                          {c.companyName}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#2563eb] pointer-events-none" />
                  </div>
                </div>

                {/* Field inspector & license code columns */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[9px] font-mono font-bold uppercase tracking-wider text-slate-300 mb-1">
                      FIELD INSPECTOR
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Inspector name"
                        value={contractorInspector}
                        onChange={(e) => setContractorInspector(e.target.value)}
                        required
                        className="w-full px-3 py-2 bg-slate-950/90 border border-slate-700 focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/20 rounded-lg text-xs text-white focus:outline-none transition-all font-medium shadow-inner placeholder:text-slate-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[9px] font-mono font-bold uppercase tracking-wider text-slate-300 mb-1">
                      LICENSE NO.
                    </label>
                    <input
                      type="text"
                      placeholder="Auto-filled"
                      value={contractorLicense}
                      onChange={(e) => setContractorLicense(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-950/50 border border-slate-800 rounded-lg text-xs text-slate-400 focus:outline-none cursor-not-allowed font-mono shadow-inner"
                      readOnly
                    />
                  </div>
                </div>

                {/* Agency Password Input Field */}
                <div>
                  <label className="block text-[9px] font-mono font-bold uppercase tracking-wider text-slate-300 mb-1">
                    AGENCY ACCESS PASSWORD
                  </label>
                  <div className="relative">
                    <input
                      type={showContractorPassword ? 'text' : 'password'}
                      placeholder="Agency Password"
                      value={contractorPassword}
                      onChange={(e) => setContractorPassword(e.target.value)}
                      required
                      className="w-full px-3 py-2 pr-9 bg-slate-950/90 border border-slate-700 focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/20 rounded-lg text-xs text-white focus:outline-none transition-all font-mono shadow-inner placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowContractorPassword(prev => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-400 transition-colors cursor-pointer"
                      title={showContractorPassword ? 'Hide password' : 'Show password'}
                      aria-label={showContractorPassword ? 'Hide password' : 'Show password'}
                    >
                      {showContractorPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>

                {/* Submit action panel trigger */}
                <button
                  type="submit"
                  disabled={isContractorSubmitting}
                  className="w-full mt-4 flex items-center justify-between py-2.5 px-4 bg-gradient-to-r from-[#2563eb] via-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold rounded-lg text-xs uppercase tracking-wider transition-all shadow-md shadow-[#2563eb]/30 cursor-pointer active:scale-[0.99] disabled:opacity-50"
                >
                  <div className="flex items-center gap-2">
                    <Flame size={14} className="fill-white/20 text-white animate-pulse" />
                    <span>{isContractorSubmitting ? 'Verifying...' : 'ENTER CONTRACTOR SPACE'}</span>
                  </div>
                  <ChevronRight size={14} className="text-white" />
                </button>
              </form>
            </div>

            {/* Registration action */}
            <div className="mt-4 pt-3 border-t border-slate-800/80 flex justify-between items-center text-[10px] font-mono text-slate-400">
              <span>NEW PROTECTION AGENCY?</span>
              <button 
                type="button"
                onClick={() => {
                  setOnboardError(null);
                  setOnboardSuccess(null);
                  setShowOnboardModal(true);
                }}
                className="text-[#2563eb] hover:text-blue-300 font-bold hover:underline transition-all cursor-pointer flex items-center gap-1"
              >
                <Plus size={10} />
                <span>Register Agency</span>
              </button>
            </div>
          </div>

          {/* ========================================================== */}
          {/* ========================================================== */}
          {/* CARD B: AHJ PORTAL */}
          {/* ========================================================== */}
          <div className="bg-slate-900/90 backdrop-blur-2xl rounded-2xl border border-blue-500/30 overflow-hidden shadow-[0_20px_45px_-12px_rgba(37,99,235,0.2)] flex flex-col justify-between hover:border-[#2563eb] transition-all duration-300 p-4 sm:p-5 group relative">
            <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-blue-600 via-[#2563eb] to-indigo-600 opacity-100" />

            <div>
              {/* Header row */}
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#2563eb]/15 border border-[#2563eb]/40 flex items-center justify-center text-blue-400 shadow-md shadow-[#2563eb]/10">
                    <Shield size={16} className="stroke-[2.2]" />
                  </div>
                  <div>
                    <span className="block text-[9px] font-mono tracking-wider text-[#2563eb] font-bold uppercase leading-none mb-0.5">
                      § 104.2 - AHJ OFFICIAL
                    </span>
                    <h3 className="text-xs sm:text-sm font-black text-white font-display uppercase tracking-tight leading-none">
                      AHJ PORTAL
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAdminError(null);
                    setShowAdminLogin(true);
                  }}
                  className="px-2.5 py-1 bg-[#2563eb]/15 hover:bg-[#2563eb]/30 border border-[#2563eb]/40 hover:border-[#2563eb] rounded-md text-[10px] font-mono tracking-wider text-blue-300 font-bold uppercase transition-all flex items-center gap-1 cursor-pointer shadow-sm"
                >
                  <Lock size={10} />
                  <span>ADMIN</span>
                </button>
              </div>

              {/* Description */}
              <p className="text-[11px] text-slate-300 font-medium leading-relaxed mb-4">
                Authority Having Jurisdiction (AHJ) & Fire Prevention Bureau portal to audit records, inspect systems, and approve NFPA compliance filings.
              </p>

              {bureauError && (
                <div className="p-2.5 bg-red-950/60 border border-red-500/50 rounded-lg text-red-300 text-[11px] mb-3 flex gap-1.5 items-start font-medium shadow-sm">
                  <AlertCircle size={13} className="shrink-0 mt-0.5 text-red-400" />
                  <span>{bureauError}</span>
                </div>
              )}

              {/* Interactive portal form */}
              <form onSubmit={handleBureauSubmit} className="space-y-3">
                
                {/* AHJ official email input */}
                <div>
                  <label className="block text-[9px] font-mono font-bold uppercase tracking-wider text-slate-300 mb-1">
                    OFFICIAL AHJ EMAIL ADDRESS
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      placeholder="e.g. staffordfire260@gmail.com"
                      value={ahjEmail}
                      onChange={(e) => setAhjEmail(e.target.value)}
                      required
                      className="w-full px-3 py-2 bg-slate-950/90 border border-slate-700 focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/20 rounded-lg text-xs text-white focus:outline-none transition-all font-medium shadow-inner placeholder:text-slate-500"
                    />
                  </div>
                </div>

                {/* AHJ security password input */}
                <div>
                  <label className="block text-[9px] font-mono font-bold uppercase tracking-wider text-slate-300 mb-1">
                    AHJ SECURITY PASSWORD
                  </label>
                  <input
                    type="password"
                    placeholder="Enter AHJ security password"
                    value={ahjPassword}
                    onChange={(e) => setAhjPassword(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-950/90 border border-slate-700 focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/20 rounded-lg text-xs text-white focus:outline-none transition-all font-mono shadow-inner placeholder:text-slate-500"
                  />
                </div>

                {/* Restricted alert panel */}
                <div className="p-2.5 bg-blue-950/40 border border-[#2563eb]/40 rounded-lg text-[10px] leading-relaxed text-blue-200 font-medium flex gap-2 items-start mt-2">
                  <AlertTriangle size={13} className="shrink-0 mt-0.5 text-[#2563eb]" />
                  <span>Restricted access for authorized fire prevention officials. Encrypted with state-compliant credentials.</span>
                </div>

                {/* Submit action panel trigger */}
                <button
                  type="submit"
                  disabled={isBureauSubmitting}
                  className="w-full mt-4 flex items-center justify-between py-2.5 px-4 bg-gradient-to-r from-[#2563eb] via-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold rounded-lg text-xs uppercase tracking-wider transition-all shadow-md shadow-[#2563eb]/30 cursor-pointer active:scale-[0.99] disabled:opacity-50"
                >
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={14} className="text-white fill-white/20" />
                    <span>{isBureauSubmitting ? 'Authenticating...' : 'ENTER AHJ WORKSPACE'}</span>
                  </div>
                  <ChevronRight size={14} className="text-white" />
                </button>
              </form>
            </div>

            {/* AHJ Registration action */}
            <div className="mt-4 pt-3 border-t border-slate-800/80 flex justify-between items-center text-[10px] font-mono text-slate-400">
              <span>NEW JURISDICTION / AHJ?</span>
              <button 
                type="button"
                onClick={() => {
                  setAhjRegisterError(null);
                  setAhjRegisterSuccess(null);
                  setShowAhjRegisterModal(true);
                }}
                className="text-[#2563eb] hover:text-blue-300 font-bold hover:underline transition-all cursor-pointer flex items-center gap-1"
              >
                <Plus size={10} />
                <span>Register Official AHJ</span>
              </button>
            </div>
          </div>

        </div>

      </main>

      {/* 3. FOOTER COMPLIANCE VERIFICATION LIGHTS */}
      <footer className="relative z-10 w-full border-t border-red-950/15 bg-[#050000]/95 backdrop-blur-md py-4.5 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-center items-center gap-x-8 gap-y-2 text-[10px] sm:text-xs font-mono font-medium text-red-500/80">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse shadow-[0_0_5px_#dc2626]" />
            NFPA 72 - <span className="text-slate-300 font-bold uppercase">COMPLIANT</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse shadow-[0_0_5px_#dc2626]" />
            NFPA 25 - <span className="text-slate-300 font-bold uppercase">ACTIVE</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse shadow-[0_0_5px_#dc2626]" />
            AES ENCRYPTED - <span className="text-slate-300 font-bold uppercase">256-BIT</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse shadow-[0_0_5px_#dc2626]" />
            AUDIT LOG - <span className="text-slate-300 font-bold uppercase">ENABLED</span>
          </span>
        </div>
      </footer>


      {/* ========================================================== */}
      {/* ONBOARD NEW AGENCY REGISTER MODAL */}
      {/* ========================================================== */}
      {showOnboardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl relative">
            
            <div className="bg-slate-800/80 p-5 border-b border-slate-700 flex items-center gap-3">
              <div className="p-2 bg-[#2563eb] rounded-lg text-white font-bold">
                <Building size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white uppercase">Licensed Protection Agency Onboarding</h3>
                <span className="text-[10px] font-mono text-slate-400 block mt-0.5">REGISTER NEW STATE CERTIFIED TESTING INTERMEDIARY</span>
              </div>
            </div>

            <form onSubmit={handleOnboardSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              
              {onboardError && (
                <div className="p-3 bg-red-950/60 border border-red-500/50 rounded-xl text-red-300 text-xs flex gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{onboardError}</span>
                </div>
              )}

              {onboardSuccess && (
                <div className="p-3 bg-emerald-950/60 border border-emerald-500/50 rounded-xl text-emerald-300 text-xs flex gap-2">
                  <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
                  <span>{onboardSuccess}</span>
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">Company / Agency Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Garden State Fire Sprinkler Co."
                    value={onboardForm.companyName}
                    onChange={(e) => setOnboardForm(prev => ({ ...prev, companyName: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">Business Phone</label>
                    <input
                      type="tel"
                      required
                      placeholder="(609) 555-0199"
                      value={onboardForm.phone}
                      onChange={(e) => setOnboardForm(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">Office Address</label>
                    <input
                      type="text"
                      required
                      placeholder="100 Main St, Toms River, NJ"
                      value={onboardForm.address}
                      onChange={(e) => setOnboardForm(prev => ({ ...prev, address: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">Official Email</label>
                    <input
                      type="email"
                      required
                      placeholder="test@gardenstatefire.com"
                      value={onboardForm.email}
                      onChange={(e) => setOnboardForm(prev => ({ ...prev, email: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">Access Password</label>
                    <div className="relative">
                      <input
                        type={showOnboardPassword ? 'text' : 'password'}
                        required
                        placeholder="••••••••"
                        value={onboardForm.password}
                        onChange={(e) => setOnboardForm(prev => ({ ...prev, password: e.target.value }))}
                        className="w-full px-3.5 py-2.5 pr-9 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOnboardPassword(prev => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-400 transition-colors cursor-pointer"
                        title={showOnboardPassword ? 'Hide password' : 'Show password'}
                      >
                        {showOnboardPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Licenses Row */}
                <div className="bg-slate-950/60 border border-slate-800 p-3.5 rounded-xl space-y-2">
                  <span className="text-[10px] font-mono font-bold tracking-wider text-slate-300 block uppercase">
                    New Jersey Credential License Pin (Provide at least one)
                  </span>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400 font-mono block">Fire Alarm Lic #</label>
                      <input
                        type="text"
                        placeholder="NJ-FA-9921"
                        value={onboardForm.licenseAlarm}
                        onChange={(e) => setOnboardForm(prev => ({ ...prev, licenseAlarm: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-white focus:outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 font-mono block">Sprinkler Lic #</label>
                      <input
                        type="text"
                        placeholder="NJ-SP-8832"
                        value={onboardForm.licenseSprinkler}
                        onChange={(e) => setOnboardForm(prev => ({ ...prev, licenseSprinkler: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-white focus:outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 font-mono block">Kitchen Chem Lic #</label>
                      <input
                        type="text"
                        placeholder="NJ-KS-5511"
                        value={onboardForm.licenseKitchenSuppression}
                        onChange={(e) => setOnboardForm(prev => ({ ...prev, licenseKitchenSuppression: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-white focus:outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 font-mono block">Hood Exhaust Lic #</label>
                      <input
                        type="text"
                        placeholder="NJ-KH-4412"
                        value={onboardForm.licenseKitchenHood}
                        onChange={(e) => setOnboardForm(prev => ({ ...prev, licenseKitchenHood: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-white focus:outline-none font-mono"
                      />
                    </div>
                  </div>
                </div>

              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowOnboardModal(false)}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold uppercase tracking-wider text-slate-200 rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-gradient-to-r from-[#2563eb] to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold uppercase tracking-wider text-xs rounded-xl transition-all cursor-pointer shadow-md shadow-[#2563eb]/30"
                >
                  Submit Agency Info
                </button>
              </div>

            </form>
          </div>
        </div>
      )}


      {/* ========================================================== */}
      {/* OFFICIAL AHJ / FIRE BUREAU REGISTRATION MODAL */}
      {/* ========================================================== */}
      {showAhjRegisterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-blue-500/40 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl relative">
            
            <div className="bg-gradient-to-r from-blue-900/60 to-indigo-900/60 p-5 border-b border-blue-500/30 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-[#2563eb]/20 border border-[#2563eb]/40 rounded-xl text-blue-400 font-bold">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-tight">Official AHJ Bureau Registration</h3>
                  <span className="text-[10px] font-mono text-blue-300 block mt-0.5">AUTHORITY HAVING JURISDICTION (AHJ) CREDENTIALING</span>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setShowAhjRegisterModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-all cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAhjRegisterSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto custom-scrollbar">
              
              {ahjRegisterError && (
                <div className="p-3 bg-red-950/60 border border-red-500/50 rounded-xl text-red-300 text-xs flex gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5 text-red-400" />
                  <span>{ahjRegisterError}</span>
                </div>
              )}

              {ahjRegisterSuccess && (
                <div className="p-3 bg-emerald-950/60 border border-emerald-500/50 rounded-xl text-emerald-300 text-xs flex gap-2">
                  <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-400" />
                  <span>{ahjRegisterSuccess}</span>
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">
                    Jurisdiction / Department Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Stafford Township Bureau of Fire Prevention"
                    value={ahjRegisterForm.departmentName}
                    onChange={(e) => setAhjRegisterForm(prev => ({ ...prev, departmentName: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none placeholder:text-slate-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">
                      Officer Full Name <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Chief Frank Stafford"
                      value={ahjRegisterForm.officerName}
                      onChange={(e) => setAhjRegisterForm(prev => ({ ...prev, officerName: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none placeholder:text-slate-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">
                      Official Title / Rank
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Fire Official / Marshal"
                      value={ahjRegisterForm.title}
                      onChange={(e) => setAhjRegisterForm(prev => ({ ...prev, title: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none placeholder:text-slate-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">
                      Official AHJ Email <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="e.g. staffordfire260@gmail.com"
                      value={ahjRegisterForm.email}
                      onChange={(e) => setAhjRegisterForm(prev => ({ ...prev, email: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none placeholder:text-slate-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">
                      Department Phone
                    </label>
                    <input
                      type="tel"
                      placeholder="e.g. (609) 597-1000"
                      value={ahjRegisterForm.phone}
                      onChange={(e) => setAhjRegisterForm(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none placeholder:text-slate-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">
                    Jurisdiction Identifier / DFS Code (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. NJ-DFS-1530 or Ocean County District 26"
                    value={ahjRegisterForm.jurisdictionCode}
                    onChange={(e) => setAhjRegisterForm(prev => ({ ...prev, jurisdictionCode: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none font-mono placeholder:text-slate-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">
                      Create Password <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="Min. 6 characters"
                      value={ahjRegisterForm.password}
                      onChange={(e) => setAhjRegisterForm(prev => ({ ...prev, password: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none placeholder:text-slate-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">
                      Confirm Password <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="Repeat password"
                      value={ahjRegisterForm.confirmPassword}
                      onChange={(e) => setAhjRegisterForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none placeholder:text-slate-600"
                    />
                  </div>
                </div>

                <div className="p-3 bg-blue-950/30 border border-blue-500/20 rounded-xl text-[11px] text-blue-300 leading-relaxed">
                  Registering establishes an official municipal AHJ workspace for auditing contractor reports, inspecting panel tags, and verifying fire prevention compliance under N.J.A.C. 5:70.
                </div>
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAhjRegisterModal(false)}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold uppercase tracking-wider text-slate-200 rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAhjRegistering}
                  className="flex-1 py-2.5 bg-gradient-to-r from-[#2563eb] to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold uppercase tracking-wider text-xs rounded-xl transition-all cursor-pointer shadow-md shadow-[#2563eb]/30 disabled:opacity-50"
                >
                  {isAhjRegistering ? 'Registering...' : 'Register Official AHJ'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}


      {/* ========================================================== */}
      {/* AGENCY ADMIN LOGIN DIALOG / LOCK SCREEN */}
      {/* ========================================================== */}
      {showAdminLogin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl relative">
            
            <div className="bg-slate-800/80 p-5 border-b border-slate-700 flex items-center gap-3">
              <div className="p-2 bg-[#2563eb] rounded-lg text-white font-bold">
                <Lock size={16} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white uppercase">Licensed Intermediary Sign In</h3>
                <span className="text-[10px] font-mono text-slate-400 block mt-0.5">SECURE WORKSPACE VERIFICATION</span>
              </div>
            </div>

            <form onSubmit={handleAdminSignIn} className="p-6 space-y-4">
              
              {adminError && (
                <div className="p-3 bg-red-950/60 border border-red-500/50 rounded-xl text-red-300 text-xs flex gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{adminError}</span>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">Agency Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="agency@contractor.com"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">Access Password</label>
                <div className="relative">
                  <input
                    type={showAdminPassword ? 'text' : 'password'}
                    required
                    placeholder="Enter account password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 pr-9 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none font-mono placeholder:text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword(prev => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-400 transition-colors cursor-pointer"
                    title={showAdminPassword ? 'Hide password' : 'Show password'}
                  >
                    {showAdminPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdminLogin(false)}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold uppercase tracking-wider text-slate-200 rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-gradient-to-r from-[#2563eb] to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold uppercase tracking-wider text-xs rounded-xl transition-all cursor-pointer shadow-md shadow-[#2563eb]/30"
                >
                  Sign In
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* ONE-TIME CLOUD ACCOUNT PASSWORD ACTIVATION MODAL           */}
      {/* ========================================================== */}
      {claimSetup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-blue-500/40 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl relative">
            <div className="bg-slate-800/90 p-5 border-b border-slate-700 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-[#2563eb] rounded-lg text-white font-bold">
                  <Lock size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white uppercase">Activate Agency Password</h3>
                  <span className="text-[10px] font-mono text-blue-300 block mt-0.5 truncate max-w-[260px]">
                    {claimSetup.companyName}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setClaimSetup(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleClaimPasswordSubmit} className="p-6 space-y-4">
              <div className="p-3 bg-blue-950/40 border border-blue-500/30 rounded-xl text-[11px] text-blue-200 leading-relaxed">
                This contractor profile was synced from cloud storage and does not have an access password saved on this server yet. Confirm your registered agency email and set your password below to sign in.
              </div>

              {claimError && (
                <div className="p-3 bg-red-950/60 border border-red-500/50 rounded-xl text-red-300 text-xs flex gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{claimError}</span>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">
                  Confirm Registered Agency Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="Enter your agency email on file"
                  value={claimSetup.email}
                  onChange={(e) => setClaimSetup(prev => prev ? { ...prev, email: e.target.value } : null)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">
                  Agency Access Password
                </label>
                <div className="relative">
                  <input
                    type={showClaimPassword ? 'text' : 'password'}
                    required
                    placeholder="Enter password (min. 4 chars)"
                    value={claimSetup.password}
                    onChange={(e) => setClaimSetup(prev => prev ? { ...prev, password: e.target.value } : null)}
                    className="w-full px-3.5 py-2.5 pr-9 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none font-mono placeholder:text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowClaimPassword(prev => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-400 transition-colors cursor-pointer"
                    title={showClaimPassword ? 'Hide password' : 'Show password'}
                  >
                    {showClaimPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-300 mb-1 font-bold">
                  Confirm Agency Password
                </label>
                <input
                  type={showClaimPassword ? 'text' : 'password'}
                  required
                  placeholder="Re-enter password"
                  value={claimSetup.confirmPassword}
                  onChange={(e) => setClaimSetup(prev => prev ? { ...prev, confirmPassword: e.target.value } : null)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-[#2563eb] rounded-xl text-xs text-white focus:outline-none font-mono placeholder:text-slate-600"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setClaimSetup(null)}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold uppercase tracking-wider text-slate-200 rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isClaimingPassword}
                  className="flex-1 py-2.5 bg-gradient-to-r from-[#2563eb] to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold uppercase tracking-wider text-xs rounded-xl transition-all cursor-pointer shadow-md shadow-[#2563eb]/30 disabled:opacity-50"
                >
                  {isClaimingPassword ? 'Activating...' : 'Save & Sign In'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
