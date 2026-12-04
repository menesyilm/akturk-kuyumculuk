import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { listPublicCatalogPaths } from '@/lib/publicCatalog';

jest.mock('next/server', () => ({ connection: jest.fn() }));
jest.mock('@/lib/publicCatalog', () => ({
  collectionTitles: { bileklik: 'Bileklik', kolye: 'Kolye', set: 'Set Takım', yuzukvekupe: 'Yüzük ve Küpe' },
  listPublicCatalogPaths: jest.fn(),
}));

describe('Site metadata routes', () => {
  test('sertifika ve ürün adresleri bir koleksiyona erişilemediğinde de sitemap içinde kalır', async () => {
    jest.mocked(listPublicCatalogPaths).mockImplementation(async (collection) => {
      if (collection === 'set') throw new Error('Synthetic connection error');
      return collection === 'kolye' ? [{ path: '/urunler/kolye/akt-kly-001' }] : [];
    });
    const entries = await sitemap();

    expect(entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          url: 'https://www.akturkkuyumculuk.com/sertifika',
          priority: 0.9,
        }),
        expect.objectContaining({ url: 'https://www.akturkkuyumculuk.com/urunler/kolye/akt-kly-001' }),
      ]),
    );
  });

  test('yönetim ve giriş sayfaları arama motorlarına kapatılır', () => {
    const configuration = robots();

    expect(configuration.rules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          disallow: expect.arrayContaining(['/admin/', '/giris']),
        }),
      ]),
    );
  });
});
