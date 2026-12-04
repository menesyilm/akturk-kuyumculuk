import { cache } from 'react';

export const collectionTitles = {
  bileklik: 'Bileklik',
  kolye: 'Kolye',
  yuzukvekupe: 'Yüzük ve Küpe',
  set: 'Set Takım',
};

export type CatalogCollection = keyof typeof collectionTitles;

export interface CatalogProduct {
  id: string;
  name: string;
  image?: string;
  image2?: string;
  description?: string;
  category?: string;
  renk?: string;
  gram?: string;
  ayar?: string;
  sira?: string;
  productCode?: string;
}

interface FirestoreDocument {
  name: string;
  updateTime?: string;
  fields?: Record<string, { stringValue?: string; integerValue?: string; doubleValue?: number }>;
}

function collectionUrl(collection: CatalogCollection) {
  const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!project) throw new Error('Public catalog project is missing');
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents/${collection}`;
}

function readField(fields: FirestoreDocument['fields'], name: string) {
  const field = fields?.[name];
  const value = field?.stringValue ?? field?.integerValue ?? field?.doubleValue;
  return value === undefined ? undefined : String(value).trim() || undefined;
}

export function catalogProductPath(collection: CatalogCollection, id: string) {
  return `/urunler/${collection}/${encodeURIComponent(id)}`;
}

export const getPublicCatalogProduct = cache(async (collection: CatalogCollection, id: string): Promise<CatalogProduct | null> => {
  if (!id || id === '.' || id === '..' || id.includes('/')) return null;

  const response = await fetch(`${collectionUrl(collection)}/${encodeURIComponent(id)}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(5_000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Public catalog product request failed (${response.status})`);

  const { fields } = (await response.json()) as FirestoreDocument;
  const productCode = readField(fields, 'productCode');
  return {
    id,
    name: readField(fields, 'name') ?? productCode ?? id,
    productCode,
    description: readField(fields, 'description'),
    image: readField(fields, 'image'),
    image2: readField(fields, 'image2'),
    category: readField(fields, 'category'),
    renk: readField(fields, 'renk'),
    gram: readField(fields, 'gram'),
    ayar: readField(fields, 'ayar'),
    sira: readField(fields, 'sira'),
  };
});

export async function listPublicCatalogPaths(collection: CatalogCollection) {
  const results: { path: string; lastModified?: string }[] = [];
  const url = new URL(collectionUrl(collection));
  url.searchParams.set('pageSize', '100');
  // The sitemap needs only the document path and Firestore's update timestamp.
  url.searchParams.set('mask.fieldPaths', 'productCode');
  const seenTokens = new Set<string>();

  while (true) {
    const response = await fetch(url.href, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Public catalog listing failed (${response.status})`);

    const { documents, nextPageToken } = (await response.json()) as {
      documents?: FirestoreDocument[];
      nextPageToken?: string;
    };
    for (const document of documents ?? []) {
      const id = document.name.split('/').at(-1);
      if (id) results.push({ path: catalogProductPath(collection, id), lastModified: document.updateTime });
    }
    if (!nextPageToken || seenTokens.has(nextPageToken)) return results;
    seenTokens.add(nextPageToken);
    url.searchParams.set('pageToken', nextPageToken);
  }
}
