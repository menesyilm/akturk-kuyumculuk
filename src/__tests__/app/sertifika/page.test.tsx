import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import type { PropsWithChildren } from 'react';
import { parseCertificate } from '@/lib/certificateRecord';

const mockGetDocs = jest.fn();
const mockLookupCertificate = jest.fn();
const mockLimit = jest.fn();
const mockDownload = jest.fn();

jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  getDocs: (...args: unknown[]) => mockGetDocs(...args),
  limit: (...args: unknown[]) => mockLimit(...args),
  query: jest.fn(),
  where: jest.fn(),
}));

jest.mock('@/lib/certificateLookup', () => ({
  lookupCertificate: (...args: unknown[]) => mockLookupCertificate(...args),
}));

jest.mock('@/lib/firebaseDb', () => ({ db: {} }));
jest.mock('@/lib/certificatePdf', () => ({
  downloadCertificatePdf: (...args: unknown[]) => mockDownload(...args),
}));

jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children }: PropsWithChildren) => <div>{children}</div>,
  },
}));

import SertifikaPage, { buildVerificationUrl } from '@/app/sertifika/page';

const emptySnapshot = { empty: true, docs: [] };
const single = { certificateStatus: 'active', productCode: 'BLK-261106-001', certificateNumber: 'AKS-TEST-1234', productName: 'Hasır Bileklik' };

function certificateResult(data: Record<string, unknown>) {
  return parseCertificate(String(data.productCode || single.productCode), data);
}

describe('Sertifika doğrulama sayfası', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    window.history.replaceState({}, '', '/sertifika');
  });

  test('alt ürün koduyla set sertifikasını ve parça dökümünü gösterir', async () => {
    mockLookupCertificate.mockResolvedValueOnce(certificateResult({
    certificateStatus: 'active',
    productCode: 'STK-261102-001',
    certificateNumber: 'AKS-TEST-001',
    productName: '22K Sarı Altın Taşlı Set Takım',
    image: '/images/instagram/model-set-classic.jpg',
    productType: 'Set Takım',
    productionDate: '02.11.2026',
    certificateDate: '03.11.2026',
    batchNumber: 'URT-2026-H45-SET',
    physicalCount: 4,
    gram: '40,8',
    ayar: '22K',
    goldColor: 'Sarı',
    stoneType: 'Taşlı Ürün',
    engravingCodesJson: JSON.stringify(['AK2GSQKL']),
    certificatePartsJson: JSON.stringify([
      {
        type: 'Kolye',
        code: 'STK-261102-001-01',
        markCode: 'AK2GSQKL',
        gram: '18,50',
        ayar: '22K',
        color: 'Sarı',
        stone: 'Taşlı Ürün',
        batchNumber: 'URT-2026-H45-KLY',
      },
    ]),
    }));

    render(<SertifikaPage />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Doğrulama Kodu'), 'STK-261102-001-01');
    await user.click(screen.getByRole('button', { name: /sorgula/i }));

    expect(await screen.findByText('Sertifika Doğrulandı')).toBeInTheDocument();
    expect(screen.getByText('STK-261102-001')).toBeInTheDocument();
    expect(screen.getByText('STK-261102-001-01')).toBeInTheDocument();
    expect(screen.getByText('STK-261102-001-01', { selector: 'mark' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Eşleşen ürüne git' })).toHaveAttribute('href', '#sertifika-parca-1');
    expect(screen.getAllByText('AK2GSQKL')).toHaveLength(2);
    expect(screen.getByText('18,50 gr / 22K')).toBeInTheDocument();
    expect(screen.getByText('URT-2026-H45-KLY')).toBeInTheDocument();
    expect(screen.getByText('02.11.2026')).toBeInTheDocument();
    expect(screen.getByText('URT-2026-H45-SET')).toBeInTheDocument();
    expect(screen.getByText('22K')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '22K Sarı Altın Taşlı Set Takım' })).toHaveAttribute(
      'src',
      expect.stringContaining('model-set-classic.jpg')
    );
    expect(screen.getByRole('button', { name: /pdf sertifikayı indir/i })).toBeInTheDocument();
  });

  test('hiçbir koleksiyonda bulunmayan kod için açık hata gösterir', async () => {
    mockLookupCertificate.mockResolvedValueOnce(null);
    mockGetDocs.mockResolvedValue(emptySnapshot);

    render(<SertifikaPage />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Doğrulama Kodu'), 'BULUNAMAYAN-KOD');
    await user.click(screen.getByRole('button', { name: /sorgula/i }));

    expect(await screen.findByText('Kayıt Doğrulanamadı')).toBeInTheDocument();
    expect(screen.getByText(/eşleşen aktif bir ürün veya sertifika kaydı bulunamadı/i)).toBeInTheDocument();
    expect(mockLookupCertificate).toHaveBeenCalledWith('BULUNAMAYAN-KOD');
    expect(mockGetDocs).toHaveBeenCalledTimes(4);
    expect(mockLimit).toHaveBeenCalledTimes(4);
    expect(mockLimit).toHaveBeenCalledWith(1);
  });

  test.each(['BLK-261106-001', 'BLK-261106-001-K3P6RT8W'])(
    '%s kodundan eski kayıttaki eksik üretim tarihini çıkarır', async (productCode) => {
      mockLookupCertificate.mockResolvedValueOnce(certificateResult({ ...single, productCode }));

      render(<SertifikaPage />);
      const user = userEvent.setup();
      await user.type(screen.getByLabelText('Doğrulama Kodu'), productCode);
      await user.click(screen.getByRole('button', { name: /sorgula/i }));

      expect(await screen.findByText('Sertifika Doğrulandı')).toBeInTheDocument();
      expect(screen.getByText('06.11.2026')).toBeInTheDocument();
      expect(mockLookupCertificate).toHaveBeenCalledWith(productCode);
    },
  );

  test('QR ile aranan kazıma kodunu on parçalık toptan dökümde işaretler', async () => {
    const parts = Array.from({ length: 10 }, (_, index) => ({
      type: 'Bileklik',
      code: `TPT-261201-001-K3P6RT8W-${String(index + 1).padStart(2, '0')}`,
      markCode: `AK-DENETIM-${index + 1}`,
      gram: '9,81',
      ayar: '22K',
      batchNumber: 'URT-2026-H49',
      customerName: 'Özel müşteri verisi',
    }));
    window.history.replaceState({}, '', '/sertifika?code=ak-denetim-10');
    const wholesale = {
      ...single,
      productCode: 'TPT-261201-001-K3P6RT8W',
      productType: 'Toptan',
      physicalCount: 10,
      image: '/images/instagram/model-set-classic.jpg',
      certificatePartsJson: JSON.stringify(parts),
    };
    mockLookupCertificate.mockResolvedValueOnce(certificateResult(wholesale));
    mockLookupCertificate.mockResolvedValueOnce(certificateResult(wholesale));

    render(<SertifikaPage />);
    const products = await screen.findByRole('list', { name: 'Ürün ve Kod Dökümü' });
    expect(mockLookupCertificate).toHaveBeenCalledWith('AK-DENETIM-10');
    const cards = within(products).getAllByRole('listitem');
    expect(cards).toHaveLength(10);
    expect(within(cards[9]).getByText(parts[9].code)).toBeInTheDocument();
    expect(within(cards[9]).getByText(parts[9].markCode, { selector: 'mark' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Eşleşen ürüne git' })).toHaveAttribute('href', '#sertifika-parca-10');
    expect(screen.queryByText('Özel müşteri verisi')).not.toBeInTheDocument();
    expect(within(products).queryByRole('table')).not.toBeInTheDocument();

    const input = screen.getByLabelText('Doğrulama Kodu');
    const user = userEvent.setup();
    await user.clear(input);
    await user.type(input, parts[0].markCode);
    expect(within(cards[9]).getByText(parts[9].markCode, { selector: 'mark' })).toBeInTheDocument();
    expect(within(cards[0]).queryByText(parts[0].markCode, { selector: 'mark' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /pdf sertifikayı indir/i }));
    await waitFor(() => expect(mockDownload).toHaveBeenCalledTimes(1));
    const [pdfData] = mockDownload.mock.calls[0];
    expect(pdfData).toMatchObject({
      verificationUrl: buildVerificationUrl(wholesale.productCode),
      image: wholesale.image,
      physicalCount: 10,
    });
    expect(pdfData.parts).toHaveLength(10);
    expect(pdfData.parts[9]).toMatchObject({ code: parts[9].code, markCode: parts[9].markCode });
    expect(pdfData.parts[9]).not.toHaveProperty('customerName');
  });

  test('katalog ürünü aktif sertifika gibi göstermez ve PDF sunmaz', async () => {
    mockLookupCertificate.mockResolvedValueOnce(null);
    mockGetDocs
      .mockResolvedValueOnce({
        empty: false,
        docs: [
          {
            id: 'catalog-product-1',
            data: () => ({
              productCode: 'BLK-KATALOG-001',
              name: 'Katalog Bileklik',
            }),
          },
        ],
      })
      .mockResolvedValue(emptySnapshot);

    render(<SertifikaPage />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Doğrulama Kodu'), 'BLK-KATALOG-001');
    await user.click(screen.getByRole('button', { name: /sorgula/i }));

    expect(await screen.findByText('Ürün Katalogda Bulundu')).toBeInTheDocument();
    expect(screen.getByText(/aktif bir sertifika bulunmadı/i)).toBeInTheDocument();
    expect(screen.queryByText('Sertifika Doğrulandı')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /pdf sertifikayı indir/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ürün detayına git/i })).toHaveAttribute(
      'href',
      '/urunler/bileklik/catalog-product-1'
    );
  });

  test('beklenmeyen sertifika durumunu güvenli varsayılanla geçersiz sayar', async () => {
    mockLookupCertificate.mockResolvedValueOnce(certificateResult({
    certificateStatus: 'pending',
    productCode: 'BLK-BEKLEMEDE-001',
    productName: 'Kontrol Bekleyen Bileklik',
    }));

    render(<SertifikaPage />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Doğrulama Kodu'), 'BLK-BEKLEMEDE-001');
    await user.click(screen.getByRole('button', { name: /sorgula/i }));

    expect(await screen.findByText('Sertifika Geçersiz / İptal Edilmiş')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /pdf sertifikayı indir/i })).not.toBeInTheDocument();
  });

  test('PDF QR adresini önizleme alan adı yerine kalıcı üretim adresine bağlar', () => {
    expect(buildVerificationUrl('BLK 261106/001')).toBe(
      'https://www.akturkkuyumculuk.com/sertifika?code=BLK%20261106%2F001'
    );
  });

  test('bozuk parça satırlarını atlar, sağlam eski satırları ve teknik sayıları gösterir', async () => {
    mockLookupCertificate.mockResolvedValueOnce(certificateResult({
      ...single,
      certificatePartsJson: JSON.stringify([null, false, {}, { type: {}, code: ['kullanma'] }, {
        type: 'Bileklik', code: 'BLK-ALT-01', gram: 9.5, ayar: 22, markCode: 'AKTEST01',
      }]),
    }));
    render(<SertifikaPage />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Doğrulama Kodu'), single.productCode);
    await user.click(screen.getByRole('button', { name: /sorgula/i }));
    expect(await screen.findByText('Sertifika Doğrulandı')).toBeInTheDocument();
    expect(screen.getByText('BLK-ALT-01')).toBeInTheDocument();
    expect(screen.getByText('9.5 gr / 22')).toBeInTheDocument();
    const products = screen.getByRole('list', { name: 'Ürün ve Kod Dökümü' });
    expect(within(products).getAllByRole('listitem')).toHaveLength(1);
  });

  test('boş sorgu önceden açılmış PDF indirme düğmesini kaldırır', async () => {
    mockLookupCertificate.mockResolvedValueOnce(certificateResult(single));
    render(<SertifikaPage />);
    const user = userEvent.setup();
    const input = screen.getByLabelText('Doğrulama Kodu');
    await user.type(input, single.productCode);
    await user.click(screen.getByRole('button', { name: /sorgula/i }));
    expect(await screen.findByRole('button', { name: /pdf sertifikayı indir/i })).toBeInTheDocument();
    await user.clear(input);
    await user.click(screen.getByRole('button', { name: /sorgula/i }));
    expect(screen.queryByRole('button', { name: /pdf sertifikayı indir/i })).not.toBeInTheDocument();
    expect(screen.getByText(/lütfen ürün, sertifika, takip veya kazıma kodunu giriniz/i)).toBeInTheDocument();
  });

  test('sayfa açıldıktan sonra iptal edilen sertifikayı indirmez', async () => {
    mockLookupCertificate.mockResolvedValueOnce(certificateResult(single));
    mockLookupCertificate.mockResolvedValueOnce(certificateResult({ ...single, certificateStatus: 'cancelled' }));
    render(<SertifikaPage />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Doğrulama Kodu'), single.productCode);
    await user.click(screen.getByRole('button', { name: /sorgula/i }));
    await user.click(await screen.findByRole('button', { name: /pdf sertifikayı indir/i }));
    expect(await screen.findByText('Sertifika Geçersiz / İptal Edilmiş')).toBeInTheDocument();
    expect(mockDownload).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /pdf sertifikayı indir/i })).not.toBeInTheDocument();
  });

  test('PDF üretimine güncel sunucu bilgilerini ve kalıcı doğrulama kodunu verir', async () => {
    mockLookupCertificate.mockResolvedValueOnce(certificateResult({ ...single, gram: '24,8' }));
    mockLookupCertificate.mockResolvedValueOnce(certificateResult({ ...single, gram: '25,1' }));
    render(<SertifikaPage />);
    const user = userEvent.setup();
    const input = screen.getByLabelText('Doğrulama Kodu');
    await user.type(input, single.certificateNumber);
    await user.click(screen.getByRole('button', { name: /sorgula/i }));
    await user.click(await screen.findByRole('button', { name: /pdf sertifikayı indir/i }));
    expect(await screen.findByText('25,1 gr')).toBeInTheDocument();
    expect(mockDownload).toHaveBeenCalledWith(expect.objectContaining({
      gram: '25,1',
      verificationCode: single.productCode,
      verificationUrl: buildVerificationUrl(single.productCode),
    }), expect.any(Function));
    const [, isCurrentSearch] = mockDownload.mock.calls[0];
    expect(isCurrentSearch()).toBe(true);

    await user.clear(input);
    await user.click(screen.getByRole('button', { name: /sorgula/i }));
    expect(isCurrentSearch()).toBe(false);
  });
});
