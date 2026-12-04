export interface PdfRow {
  label: string;
  value: string;
}

export interface CompliantPdfOptions {
  title: string;
  subtitle?: string;
  rows: PdfRow[];
  notesTitle?: string;
  notes?: string;
  footer?: string;
}

function sanitizePdfAscii(input: string): string {
  return String(input || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\x20-\x7e]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfLiteral(input: string): string {
  return sanitizePdfAscii(input)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars = 76): string[] {
  const clean = sanitizePdfAscii(text);
  if (!clean) return ['No notes provided.'];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
    while (current.length > maxChars) {
      lines.push(current.slice(0, maxChars));
      current = current.slice(maxChars);
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.slice(0, 14);
}

export function buildCompliantPdfBuffer(options: CompliantPdfOptions): Buffer {
  const lines: string[] = [];
  lines.push('BT');
  lines.push('/F2 15 Tf');
  lines.push('50 740 Td');
  lines.push(`(${escapePdfLiteral(options.title)}) Tj`);

  if (options.subtitle) {
    lines.push('/F1 10 Tf');
    lines.push('0 -20 Td');
    lines.push(`(${escapePdfLiteral(options.subtitle)}) Tj`);
  }

  lines.push('0 -14 Td');
  lines.push('(--------------------------------------------------------------------------------) Tj');

  let firstRow = true;
  for (const row of options.rows) {
    const gap = firstRow ? -22 : -18;
    firstRow = false;
    lines.push('/F2 10 Tf');
    lines.push(`0 ${gap} Td`);
    lines.push(`(${escapePdfLiteral(row.label)}: ) Tj`);
    lines.push('/F1 10 Tf');
    lines.push(`(${escapePdfLiteral(row.value || 'N/A')}) Tj`);
  }

  if (options.notes !== undefined) {
    lines.push('/F2 10 Tf');
    lines.push('0 -24 Td');
    lines.push(`(${escapePdfLiteral(options.notesTitle || 'OFFICIAL TECHNICIAN NOTES')}) Tj`);

    const wrapped = wrapText(options.notes, 76);
    lines.push('/F1 10 Tf');
    for (const line of wrapped) {
      lines.push('0 -15 Td');
      lines.push(`(${escapePdfLiteral(line)}) Tj`);
    }
  }

  if (options.footer) {
    lines.push('/F1 8 Tf');
    lines.push('0 -26 Td');
    lines.push(`(${escapePdfLiteral(options.footer)}) Tj`);
  }

  lines.push('ET');
  const streamBody = lines.join('\n') + '\n';
  const streamLength = Buffer.byteLength(streamBody, 'latin1');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [ 3 0 R ] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [ 0 0 612 792 ] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamLength} >>\nstream\n${streamBody}endstream\nendobj\n`
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];

  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'latin1');
}
