import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import { collectionTitles, listPublicCatalogPaths, type CatalogCollection } from '@/lib/publicCatalog';

const baseUrl = 'https://www.akturkkuyumculuk.com';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const collections = Object.keys(collectionTitles) as CatalogCollection[];
  const routes = [
    '',
    ...collections.map((collection) => `/urunler/${collection}`),
    '/sertifika',
    '/altin-fiyatlari',
    '/uretim',
    '/neden-akturk-kuyumculuk',
    '/iletisim',
  ];

  const entries: MetadataRoute.Sitemap = routes.map((route) => ({
    url: `${baseUrl}${route}`,
    changeFrequency: route === '' ? 'weekly' : 'monthly',
    priority: route === '' ? 1 : route === '/sertifika' ? 0.9 : 0.7,
  }));

  const results = await Promise.allSettled(collections.map(listPublicCatalogPaths));
  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    for (const { path, lastModified } of result.value) {
      entries.push({ url: `${baseUrl}${path}`, lastModified });
    }
  }
  return entries;
}
