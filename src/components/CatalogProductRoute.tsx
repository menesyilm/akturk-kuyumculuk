import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ProductDetailPage from '@/components/ProductDetailPage';
import {
  catalogProductPath,
  collectionTitles,
  getPublicCatalogProduct,
  type CatalogCollection,
} from '@/lib/publicCatalog';

export interface CatalogRouteProps {
  params: Promise<{ id: string }>;
}

async function loadProduct(collection: CatalogCollection, id: string) {
  // A transport failure is different from a confirmed missing document. On
  // failure keep the existing browser request and retry workflow available.
  const product = await getPublicCatalogProduct(collection, id).catch(() => undefined);
  if (product === null) notFound();
  return product;
}

export async function catalogProductMetadata(collection: CatalogCollection, { params }: CatalogRouteProps): Promise<Metadata> {
  const { id } = await params;
  const product = await loadProduct(collection, id);
  if (!product) return { title: collectionTitles[collection] };

  const title = `${product.name} · ${collectionTitles[collection]}`;
  const description = product.description?.replace(/\s+/g, ' ').slice(0, 160)
    ?? `Aktürk Kuyumculuk ${collectionTitles[collection].toLocaleLowerCase('tr')} koleksiyonundaki ${product.productCode ?? product.name} kodlu ürünü inceleyin.`;
  const image = [product.image, product.image2].find((url) => url?.startsWith('https://') || url?.startsWith('/'));
  const path = catalogProductPath(collection, id);
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      locale: 'tr_TR',
      siteName: 'Aktürk Kuyumculuk',
      title,
      description,
      url: path,
      images: image ? [{ url: image, alt: product.name }] : undefined,
    },
  };
}

export default async function CatalogProductRoute({ collection, params }: CatalogRouteProps & { collection: CatalogCollection }) {
  const { id } = await params;
  const product = await loadProduct(collection, id);
  return <ProductDetailPage key={id} collectionName={collection} collectionTitle={collectionTitles[collection]} initialProduct={product} />;
}
