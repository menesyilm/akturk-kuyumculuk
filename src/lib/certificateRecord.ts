import type { CertificatePart } from '@/lib/certificatePdf';

export interface CertificateRecord {
  id: string;
  source: 'certificate' | 'catalog';
  collectionName?: string;
  name?: string;
  productName?: string;
  image?: string;
  category?: string;
  productType?: string;
  productCode?: string;
  certificateNumber?: string;
  certificateDate?: string;
  productionDate?: string;
  certificateStatus?: string;
  physicalCount?: number;
  gram?: string;
  ayar?: string;
  goldColor?: string;
  stoneType?: string;
  batchNumber?: string;
  sira?: string;
  warrantyInfo?: string;
  careInstructions?: string;
  warrantyPolicyVersion?: number;
  engravingCodes?: string[];
  parts?: CertificatePart[];
}

const PART_FIELDS = ['type', 'code', 'markCode', 'sira', 'gram', 'ayar', 'color', 'stone', 'batchNumber'] as const;
const CERTIFICATE_TEXT_FIELDS = [
  'productName', 'image', 'category', 'productType', 'productCode', 'certificateNumber',
  'certificateDate', 'productionDate', 'certificateStatus', 'goldColor', 'stoneType',
  'batchNumber', 'warrantyInfo', 'careInstructions',
] as const;
const TECHNICAL_FIELDS = ['gram', 'sira', 'ayar'] as const;
const COUNT_FIELDS = ['physicalCount', 'warrantyPolicyVersion'] as const;

export const certificateFieldPaths = [
  ...CERTIFICATE_TEXT_FIELDS, ...TECHNICAL_FIELDS, ...COUNT_FIELDS,
  'certificatePartsJson', 'engravingCodesJson',
];

function technicalValue(field: unknown) {
  if (typeof field === 'string' && field.trim()) return field.trim();
  if (typeof field === 'number' && Number.isFinite(field)) return String(field);
  return undefined;
}

export function parseCertificate(id: string, data: Record<string, unknown>): CertificateRecord {
  const record: CertificateRecord = {
    id,
    source: 'certificate',
    parts: parseParts(data.certificatePartsJson),
    engravingCodes: parseStringArray(data.engravingCodesJson),
  };
  for (const key of CERTIFICATE_TEXT_FIELDS) {
    const field = data[key];
    if (typeof field === 'string' && field.trim()) record[key] = field;
  }
  for (const key of TECHNICAL_FIELDS) record[key] = technicalValue(data[key]);
  for (const key of COUNT_FIELDS) {
    const field = data[key];
    if (typeof field === 'number' && Number.isSafeInteger(field) && field > 0) record[key] = field;
  }
  return record;
}

function parseParts(value: unknown): CertificatePart[] {
  if (typeof value !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item: unknown) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
      const raw = item as Record<string, unknown>;
      const part: CertificatePart = {};
      for (const key of PART_FIELDS) {
        const field = raw[key];
        if (typeof field === 'string' && field.trim()) part[key] = field.trim();
        else if ((key === 'gram' || key === 'sira' || key === 'ayar') && typeof field === 'number' && Number.isFinite(field)) {
          part[key] = String(field);
        }
      }
      return Object.keys(part).length ? [part] : [];
    });
  } catch {
    return [];
  }
}

function parseStringArray(value: unknown): string[] {
  if (typeof value !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).map((item) => item.trim())
      : [];
  } catch {
    return [];
  }
}
