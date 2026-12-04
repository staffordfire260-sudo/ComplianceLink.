import { AlarmPanelActive, ReportStatus, TestType } from '../types';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = /\.(pdf|jpg|jpeg|png|webp)$/i;
const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB

export function validateReportFile(file: File): { valid: boolean; error?: string } {
  const hasValidMime = file.type ? ALLOWED_MIME_TYPES.has(file.type.toLowerCase()) : false;
  const hasValidExt = ALLOWED_EXTENSIONS.test(file.name);

  if (!hasValidMime && !hasValidExt) {
    return {
      valid: false,
      error: `"${file.name}" is not a supported format. Please drop PDF, JPG, PNG, or WEBP files.`,
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `"${file.name}" exceeds the 50MB file limit.`,
    };
  }

  return { valid: true };
}

export function filterValidReportFiles(fileList: FileList | File[]): {
  validFiles: File[];
  errors: string[];
} {
  const validFiles: File[] = [];
  const errors: string[] = [];

  Array.from(fileList).forEach((file) => {
    const check = validateReportFile(file);
    if (check.valid) {
      validFiles.push(file);
    } else if (check.error) {
      errors.push(check.error);
    }
  });

  return { validFiles, errors };
}

export interface ParsedReportHints {
  suggestedBuildingName: string;
  suggestedTestDate?: string;
  suggestedStatus?: ReportStatus;
  suggestedTestType?: TestType;
  matchedPanel?: AlarmPanelActive;
}

export function parseReportHintsFromFilename(
  filename: string,
  panels: AlarmPanelActive[] = []
): ParsedReportHints {
  const lower = filename.toLowerCase();
  const norm = lower.replace(/[^a-z0-9]/g, '');

  // 1. Try matching an existing panel by ID or building name
  let matchedPanel: AlarmPanelActive | undefined;
  if (panels.length > 0) {
    matchedPanel = panels.find((p) => {
      const pidNorm = (p.id || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const bnameNorm = (p.buildingName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      return (
        (pidNorm.length >= 4 && norm.includes(pidNorm)) ||
        (bnameNorm.length >= 4 && norm.includes(bnameNorm))
      );
    });
  }

  // 2. Try extracting ISO date YYYY-MM-DD or MM-DD-YYYY
  let suggestedTestDate: string | undefined;
  const isoMatch = filename.match(/(20\d{2})[-_.](\d{2})[-_.](\d{2})/);
  if (isoMatch) {
    suggestedTestDate = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  } else {
    const usMatch = filename.match(/(\d{2})[-_.](\d{2})[-_.](20\d{2})/);
    if (usMatch) {
      suggestedTestDate = `${usMatch[3]}-${usMatch[1]}-${usMatch[2]}`;
    }
  }

  // 3. Status hints
  let suggestedStatus: ReportStatus | undefined;
  if (lower.includes('fail') || lower.includes('non-compliant') || lower.includes('noncompliant')) {
    suggestedStatus = 'non_compliant_failed';
  } else if (lower.includes('deficien') || lower.includes('warn') || lower.includes('remediat')) {
    suggestedStatus = 'compliant_with_deficiencies';
  } else if (lower.includes('pass') || lower.includes('compliant')) {
    suggestedStatus = 'compliantly_passed';
  }

  // 4. Test type hints
  let suggestedTestType: TestType | undefined;
  if (lower.includes('semi')) {
    suggestedTestType = 'semi_annual';
  } else if (lower.includes('quarter')) {
    suggestedTestType = 'quarterly';
  } else if (lower.includes('reinspect') || lower.includes('retest')) {
    suggestedTestType = 'reinspection';
  } else if (lower.includes('initial') || lower.includes('accept')) {
    suggestedTestType = 'initial_acceptance';
  } else if (lower.includes('annual')) {
    suggestedTestType = 'annual';
  }

  // 5. Clean building name guess
  const suggestedBuildingName = filename
    .replace(/\.(pdf|jpg|jpeg|png|webp)$/i, '')
    .replace(/report|inspection|cleaning|compliance|nfpa|fire|alarm|hood|sprinkler|pass|passed|fail|failed|deficiencies|deficiency|annual|semi|quarterly|aug|sep|sept|oct|nov|dec|jan|feb|mar|apr|may|jun|jul|\d{4}|\d{2}/gi, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    suggestedBuildingName,
    suggestedTestDate,
    suggestedStatus,
    suggestedTestType,
    matchedPanel,
  };
}
