import type { FireCompany, AlarmPanelActive, InspectionReport } from "../types";
export const FALLBACK_COMPANIES: FireCompany[] = [];
export const FALLBACK_PANELS: AlarmPanelActive[] = [];
export const FALLBACK_REPORTS: InspectionReport[] = [];
export function findFallbackCompany(query: string, nameHint?: string): FireCompany | undefined { return undefined; }
export function findFallbackPanel(query: string): AlarmPanelActive | undefined { return undefined; }
