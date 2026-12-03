/**
 * Shared Type Definitions for the NJ Fire Inspection Decals & Compliance Portal
 */

export interface FireCompany {
  id: string;
  companyName: string;
  email: string;
  phone: string;
  address: string;
  licenseInfo: {
    fireAlarm?: string;
    sprinkler?: string;
    kitchenHood?: string;
    kitchenSuppression?: string;
  };
}

export type SystemType = 'fire_alarm' | 'sprinkler' | 'kitchen_suppression' | 'commercial_hood';

export const SYSTEM_TYPE_LABELS: Record<SystemType, string> = {
  fire_alarm: 'Fire Alarm System',
  sprinkler: 'Fire Sprinkler/Suppression System',
  kitchen_suppression: 'Kitchen Fire Suppression System (Ansul/Wet Chem)',
  commercial_hood: 'Commercial Kitchen Hood Exhaust System',
};

export type ReportStatus = 'compliantly_passed' | 'compliant_with_deficiencies' | 'non_compliant_failed';

export const REPORT_STATUS_LABELS: Record<ReportStatus, { label: string; color: string; bg: string; border: string }> = {
  compliantly_passed: {
    label: 'COMPLIANT (PASSED)',
    color: 'text-emerald-700 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    border: 'border-emerald-200 dark:border-emerald-900',
  },
  compliant_with_deficiencies: {
    label: 'COMPLIANT WITH DEFICIENCIES',
    color: 'text-amber-700 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-950/40',
    border: 'border-amber-200 dark:border-amber-900',
  },
  non_compliant_failed: {
    label: 'NON-COMPLIANT (FAILED)',
    color: 'text-rose-700 dark:text-rose-400',
    bg: 'bg-rose-50 dark:bg-rose-950/40',
    border: 'border-rose-200 dark:border-rose-900',
  },
};

export type TestType = 'annual' | 'semi_annual' | 'quarterly' | 'reinspection' | 'initial_acceptance';

export const TEST_TYPE_LABELS: Record<TestType, string> = {
  annual: 'Annual Inspection',
  semi_annual: 'Semi-Annual Inspection',
  quarterly: 'Quarterly Testing',
  reinspection: 'Re-inspection/Deficiency Check',
  initial_acceptance: 'Initial Acceptance Test',
};

export interface AlarmPanelActive {
  id: string; // The unique QR/slug ID
  buildingName: string;
  address: string;
  city: string;
  postalCode: string;
  systemType: SystemType;
  floorLocation: string; // Specific location description in building
  manufacturer: string;
  modelNumber: string;
  createdByCompanyId: string;
  createdByCompanyName: string;
  createdAt: string;
}

export interface InspectionReport {
  id: string;
  panelId: string;
  testDate: string;
  testType: TestType;
  status: ReportStatus;
  inspectorName: string;
  licenseNumber: string; // Inspector/Technician's state license number
  notes: string;
  fileName: string | null;  // Name in uploads folder
  originalFileName: string | null; // Original uploaded name
  fileSize: number | null;
  mimeType: string | null;
  uploadDate: string;
  companyId: string; // Submitting company
}

export interface AuthState {
  company: FireCompany | null;
  token: string | null;
}

export interface AhjOfficial {
  id: string;
  departmentName: string; // e.g. Stafford Township Bureau of Fire Prevention
  officerName: string; // e.g. Chief Frank Stafford
  title: string; // e.g. Fire Official / Fire Marshal / Inspector
  email: string; // e.g. staffordfire260@gmail.com
  jurisdictionCode?: string; // e.g. NJ-DFS-1530
  phone?: string;
  createdAt: string;
}

