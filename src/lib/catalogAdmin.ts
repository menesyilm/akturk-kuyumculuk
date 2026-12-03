import { doc, runTransaction, Timestamp, type Firestore } from 'firebase/firestore';

export const catalogCategories = {
  bileklik: { label: 'Bileklik', prefix: 'BLK' },
  yuzukvekupe: { label: 'Yüzük ve Küpe', prefix: 'YK' },
  kolye: { label: 'Kolye', prefix: 'KLY' },
  set: { label: 'Set', prefix: 'STK' },
} as const;

export type CatalogCategory = keyof typeof catalogCategories;

export function isCatalogCategory(value: string): value is CatalogCategory {
  return Object.hasOwn(catalogCategories, value);
}

interface CatalogDetails {
  image: string;
  image2?: string;
  description?: string;
  renk?: string;
  gram?: string;
  ayar?: string;
  sira?: string;
}

export interface CatalogDraft {
  category: CatalogCategory;
  id: string;
  code: string;
}

const codeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function productCode(category: CatalogCategory) {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const suffix = Array.from(bytes, (byte) => codeAlphabet[byte % codeAlphabet.length]).join('');
  return `AKT-${catalogCategories[category].prefix}-${suffix}`;
}

export function makeCatalogDraft(category: CatalogCategory): CatalogDraft {
  return { category, id: crypto.randomUUID(), code: productCode(category) };
}

export async function saveCatalogDraft(db: Firestore, draft: CatalogDraft, details: CatalogDetails) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { category, code, id } = draft;
    // The code is also the canonical document ID, so simultaneous saves check the same document.
    const ref = doc(db, category, code.toLowerCase());
    const saved = await runTransaction(db, async (transaction) => {
      const existing = await transaction.get(ref);
      if (existing.exists()) return existing.get('catalogRequestId') === id;

      const timestamp = Timestamp.now();
      transaction.set(ref, {
        ...details,
        name: code,
        productCode: code,
        category,
        catalogRequestId: id,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
      return true;
    });
    if (saved) return code;
    draft.code = productCode(category);
  }

  throw new Error('Benzersiz ürün kodu oluşturulamadı.');
}
