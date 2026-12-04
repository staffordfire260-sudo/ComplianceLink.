/**
 * Standardized QR Code & Mobile Scan URL Helper for ComplianceLink
 * Resolves public URLs so physical and mobile scans don't hit private development sandbox 404s.
 */

import { FALLBACK_PANELS, FALLBACK_COMPANIES } from '../data/fallbackRegistry';

export const OFFICIAL_NJ_PORTAL = 'https://compliance-link.nj.gov';
export const SHARED_APP_URL = OFFICIAL_NJ_PORTAL;

/**
 * Resolves the public base URL for QR codes.
 * Dynamically resolves the active application origin so physical and mobile scans
 * route accurately without hardcoding stale or ephemeral container URLs.
 */
export function resolvePublicBaseUrl(customDomain?: string): string {
  if (customDomain && customDomain.trim()) {
    let clean = customDomain.trim().replace(/\/+$/, '');
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
      clean = `https://${clean}`;
    }
    return clean;
  }

  let origin = '';
  if (typeof window !== 'undefined') {
    if (window.location.origin && window.location.origin !== 'null') {
      origin = window.location.origin;
    } else if (window.location.host) {
      origin = `${window.location.protocol || 'https:'}//${window.location.host}`;
    }
  }

  // If running inside AI Studio private dev environment (ais-dev-*),
  // automatically transform to the public shared preview URL (ais-pre-*)
  // because external smartphones scanning ais-dev-* receive an HTTP 404 "Page not found" from Google.
  if (origin.includes('ais-dev-')) {
    origin = origin.replace('ais-dev-', 'ais-pre-');
  }

  if (origin && origin.trim()) {
    return origin.replace(/\/+$/, '');
  }

  return OFFICIAL_NJ_PORTAL;
}

/**
 * Constructs the canonical scan URL for an equipment decal, embedding building and contractor names
 */
export function buildPanelScanUrl(
  panelId: string, 
  buildingName?: string, 
  contractorName?: string, 
  customDomain?: string
): string {
  const base = resolvePublicBaseUrl(customDomain);
  const cleanId = encodeURIComponent((panelId || '').trim());
  let url = `${base}/panel/${cleanId}`;
  const params: string[] = [];
  if (buildingName && buildingName.trim()) {
    params.push(`building=${encodeURIComponent(buildingName.trim())}`);
  }
  if (contractorName && contractorName.trim()) {
    params.push(`contractor=${encodeURIComponent(contractorName.trim())}`);
  }
  if (params.length > 0) {
    url += `?${params.join('&')}`;
  }
  return url;
}

/**
 * Constructs the canonical scan URL for a contractor company placard, embedding company name
 */
export function buildContractorScanUrl(
  companyId: string, 
  companyName?: string, 
  customDomain?: string
): string {
  const base = resolvePublicBaseUrl(customDomain);
  const cleanId = encodeURIComponent((companyId || '').trim());
  let url = `${base}/contractor/${cleanId}`;
  if (companyName && companyName.trim()) {
    url += `?name=${encodeURIComponent(companyName.trim())}`;
  }
  return url;
}

export interface ScannedQrResult {
  type: 'panel' | 'company';
  id: string;
  name?: string;
  building?: string;
  contractor?: string;
}

/**
 * Robust multi-format decoder for scanned QR codes (handles URLs, pathnames, queries, hashes, and raw IDs)
 */
export function parseScannedQrCode(rawInput: string): ScannedQrResult | null {
  if (!rawInput) return null;
  let raw = rawInput.trim();
  try {
    raw = decodeURIComponent(raw);
  } catch (e) {}

  // 0. Handle embedded redirect URLs (e.g. __cookie_check.html?return_url=...)
  if (raw.includes('return_url=')) {
    try {
      const match = raw.match(/return_url=([^&]+)/);
      if (match && match[1]) {
        const decodedReturn = decodeURIComponent(match[1]);
        const inner = parseScannedQrCode(decodedReturn);
        if (inner) return inner;
      }
    } catch (e) {}
  }

  // 1. Try URL parsing (handles both absolute http/https URLs and relative paths with query parameters)
  const isUrlLike = raw.startsWith('http://') || raw.startsWith('https://') || raw.includes('/') || raw.includes('?') || raw.includes('#');
  if (isUrlLike) {
    try {
      const parsedUrl = (raw.startsWith('http://') || raw.startsWith('https://'))
        ? new URL(raw)
        : new URL(raw.startsWith('/') ? `https://scanner.local${raw}` : `https://scanner.local/${raw}`);
      
      const nameHint = parsedUrl.searchParams.get('name') || parsedUrl.searchParams.get('contractor') || parsedUrl.searchParams.get('agency') || parsedUrl.searchParams.get('company') || undefined;
      const buildingHint = parsedUrl.searchParams.get('building') || parsedUrl.searchParams.get('premises') || undefined;
      const contractorHint = parsedUrl.searchParams.get('contractor') || parsedUrl.searchParams.get('agency') || parsedUrl.searchParams.get('company') || nameHint || undefined;
      
      // Check search params: ?panel=XYZ, ?contractor=XYZ, ?company=XYZ, ?id=XYZ
      const pParam = parsedUrl.searchParams.get('panel') || parsedUrl.searchParams.get('decal') || parsedUrl.searchParams.get('sticker') || parsedUrl.searchParams.get('inspect');
      if (pParam) return { type: 'panel', id: pParam.trim().replace(/\/+$/, ''), building: buildingHint, contractor: contractorHint };

      const cParam = parsedUrl.searchParams.get('contractor') || parsedUrl.searchParams.get('company') || parsedUrl.searchParams.get('agency');
      if (cParam) return { type: 'company', id: cParam.trim().replace(/\/+$/, ''), name: nameHint };

      const gParam = parsedUrl.searchParams.get('id');
      if (gParam) {
        const cleanG = gParam.trim().replace(/\/+$/, '');
        const upperG = cleanG.toUpperCase();
        if (upperG.startsWith('NJ-') || upperG.startsWith('PANEL-') || upperG.startsWith('BFP-') || FALLBACK_PANELS.some(p => p.id.toUpperCase() === upperG)) {
          return { type: 'panel', id: cleanG, building: buildingHint, contractor: contractorHint };
        } else {
          return { type: 'company', id: cleanG, name: nameHint };
        }
      }

      // Check hash route: #/panel/XYZ or #/contractor/XYZ
      if (parsedUrl.hash) {
        const hashClean = parsedUrl.hash.replace(/^#\/?/, '');
        const hashParts = hashClean.split('/').filter(Boolean);
        if (hashParts.length >= 2) {
          const section = hashParts[0].toLowerCase();
          const hid = hashParts[1].split('?')[0].trim().replace(/\/+$/, '');
          const hidUpper = hid.toUpperCase();
          if (['panel', 'panels', 'decal', 'sticker', 'inspect'].includes(section)) {
            return { type: 'panel', id: hid, building: buildingHint, contractor: contractorHint };
          }
          if (['company', 'companies', 'contractor', 'contractors', 'agency'].includes(section)) {
            if (hidUpper.startsWith('NJ-') || hidUpper.startsWith('PANEL-') || hidUpper.startsWith('BFP-') || FALLBACK_PANELS.some(p => p.id.toUpperCase() === hidUpper)) {
              return { type: 'panel', id: hid, building: buildingHint, contractor: contractorHint };
            }
            return { type: 'company', id: hid, name: nameHint };
          }
        }
      }

      // Check pathname segments: /panel/XYZ or /contractor/XYZ
      const pathParts = parsedUrl.pathname.split('/').filter(Boolean);
      for (let i = 0; i < pathParts.length - 1; i++) {
        const section = pathParts[i].toLowerCase();
        const cid = pathParts[i + 1].split('?')[0].split('#')[0].trim().replace(/\/+$/, '');
        const cidUpper = cid.toUpperCase();
        if (['panel', 'panels', 'decal', 'sticker', 'inspect'].includes(section)) {
          return { type: 'panel', id: cid, building: buildingHint, contractor: contractorHint };
        }
        if (['company', 'companies', 'contractor', 'contractors', 'agency'].includes(section)) {
          if (cidUpper.startsWith('NJ-') || cidUpper.startsWith('PANEL-') || cidUpper.startsWith('BFP-') || FALLBACK_PANELS.some(p => p.id.toUpperCase() === cidUpper)) {
            return { type: 'panel', id: cid, building: buildingHint, contractor: contractorHint };
          }
          return { type: 'company', id: cid, name: nameHint };
        }
      }

      // If last segment matches a code pattern
      if (pathParts.length > 0) {
        const lastPart = pathParts[pathParts.length - 1].split('?')[0].split('#')[0].trim();
        const upper = lastPart.toUpperCase();
        if (upper.startsWith('NJ-') || upper.startsWith('PANEL-') || upper.startsWith('BFP-') || FALLBACK_PANELS.some(p => p.id.toUpperCase() === upper)) {
          return { type: 'panel', id: lastPart, building: buildingHint, contractor: contractorHint };
        }
        if (lastPart.startsWith('comp-') || lastPart.startsWith('co-') || FALLBACK_COMPANIES.some(c => c.id.toLowerCase() === lastPart.toLowerCase())) {
          return { type: 'company', id: lastPart, name: nameHint };
        }
      }
    } catch (e) {
      // Continue to regex matchers
    }
  }

  // 2. Regex fallback for embedded paths
  const panelMatch = raw.match(/(?:panel|panels|decal|sticker|inspect|inspection)\/([^/?#&]+)/i);
  if (panelMatch && panelMatch[1]) {
    return { type: 'panel', id: panelMatch[1].trim().replace(/\/+$/, '') };
  }

  const compMatch = raw.match(/(?:company|companies|contractor|contractors|agency)\/([^/?#&]+)/i);
  if (compMatch && compMatch[1]) {
    const cid = compMatch[1].trim().replace(/\/+$/, '');
    const cidUpper = cid.toUpperCase();
    if (cidUpper.startsWith('NJ-') || cidUpper.startsWith('PANEL-') || cidUpper.startsWith('BFP-') || FALLBACK_PANELS.some(p => p.id.toUpperCase() === cidUpper)) {
      return { type: 'panel', id: cid };
    }
    return { type: 'company', id: cid };
  }

  // 3. Raw ID patterns
  const cleanRaw = raw.replace(/\/+$/, '').trim();
  const cleanUpper = cleanRaw.toUpperCase();
  if (cleanUpper.startsWith('NJ-') || cleanUpper.startsWith('PANEL-') || cleanUpper.startsWith('BFP-') || FALLBACK_PANELS.some(p => p.id.toUpperCase() === cleanUpper)) {
    return { type: 'panel', id: cleanRaw };
  }
  if (cleanRaw.startsWith('comp-') || cleanRaw.startsWith('co-') || cleanRaw.startsWith('contractor-') || FALLBACK_COMPANIES.some(c => c.id.toLowerCase() === cleanRaw.toLowerCase())) {
    return { type: 'company', id: cleanRaw };
  }

  return null;
}
