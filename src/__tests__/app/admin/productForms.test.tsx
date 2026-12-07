import { fireEvent, render, screen } from '@testing-library/react';
import AdminAddProduct from '@/app/admin/urun-ekle/page';
import EditProduct from '@/app/admin/urun-duzenle/[id]/page';

const mockPrimary = 'https://res.cloudinary.com/dyhd8ltve/image/upload/v1/qa-primary.jpg';
const mockUser = { uid: 'fixture-user' };
const mockRouter = { push: jest.fn() };
const mockGetDoc = jest.fn();
const mockUpdateDoc = jest.fn();
const mockUploadProductImage = jest.fn();
const mockSet = jest.fn();
const mockTransaction = jest.fn((_: unknown, run: (transaction: { get: jest.Mock; set: jest.Mock }) => unknown) => (
  run({ get: jest.fn(async () => ({ exists: () => false })), set: mockSet })
));

jest.mock('next/navigation', () => ({ useRouter: () => mockRouter, useParams: () => ({ id: 'fixture-product' }) }));
jest.mock('@/hooks/useAuth', () => ({ __esModule: true, default: () => ({ user: mockUser, loading: false }) }));
jest.mock('@/lib/firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  doc: jest.fn((_: unknown, category: string, id: string) => ({ category, id })),
  getDoc: (...args: unknown[]) => mockGetDoc(...args),
  updateDoc: (...args: unknown[]) => mockUpdateDoc(...args),
  runTransaction: (db: unknown, run: Parameters<typeof mockTransaction>[1]) => mockTransaction(db, run),
  Timestamp: { now: () => 'fixture-timestamp' },
}));
jest.mock('@/lib/productImageUpload', () => ({
  uploadProductImage: (...args: unknown[]) => mockUploadProductImage(...args),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockUploadProductImage.mockResolvedValue(mockPrimary);
  mockGetDoc.mockResolvedValue({
    exists: () => true,
    data: () => ({ name: 'Önceki Hasır', productCode: 'AKT-BLK-001', category: 'bileklik',
      image: mockPrimary, description: 'Mevcut açıklama', price: 1200, gram: 8.5 }),
  });
  mockUpdateDoc.mockResolvedValue(undefined);
  window.history.replaceState({}, '', '/admin/urun-duzenle/fixture-product?collection=bileklik');
});

test('creates a code-only necklace with a primary photo and no second photo', async () => {
  render(<AdminAddProduct />);
  expect(screen.queryByRole('textbox', { name: 'Ürün Adı' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Kategori *'), { target: { value: 'kolye' } });
  const photo = new File(['photo'], 'product.jpg', { type: 'image/jpeg' });
  fireEvent.change(screen.getByLabelText('1. Görseli Yükle'), { target: { files: [photo] } });
  expect(screen.getByRole('button', { name: /Ürünü Ekle|Ürün Ekle/i })).toBeDisabled();
  expect(await screen.findByText('İlk görsel yüklendi.')).toBeInTheDocument();
  expect(mockUploadProductImage).toHaveBeenCalledWith(photo, mockUser, expect.any(AbortSignal));
  fireEvent.click(screen.getByRole('button', { name: /Ürünü Ekle|Ürün Ekle/i }));

  expect(await screen.findByText(/AKT-KLY-[A-Z2-9]{8} katalogda kaydedildi/)).toBeInTheDocument();
  expect(mockSet).toHaveBeenCalledTimes(1);
  const [ref, data] = mockSet.mock.calls[0];
  expect(ref).toMatchObject({ category: 'kolye', id: data.productCode.toLowerCase() });
  expect(data).toMatchObject({ name: data.productCode, image: mockPrimary });
  expect(data).not.toHaveProperty('image2');
});

test('requires a primary photo before starting an add transaction', () => {
  render(<AdminAddProduct />);
  fireEvent.click(screen.getByRole('button', { name: /Ürünü Ekle|Ürün Ekle/i }));
  expect(screen.getByRole('alert')).toHaveTextContent('Ana ürün görselini yükleyin.');
  expect(mockTransaction).not.toHaveBeenCalled();
});

test('editing a one-photo legacy product writes only changed attributes', async () => {
  render(<EditProduct />);
  const code = await screen.findByLabelText('Ürün Kodu');
  expect(code).toHaveValue('AKT-BLK-001');
  expect(code).toHaveAttribute('readonly');
  expect(screen.getByLabelText('Kategori')).toHaveValue('Bileklik');
  expect(screen.getByLabelText('Katalog Başlığı')).toHaveValue('Önceki Hasır');
  fireEvent.change(screen.getByLabelText('Ürün Açıklaması'), { target: { value: '  Yeni açıklama  ' } });
  fireEvent.click(screen.getByRole('button', { name: /Güncelle/i }));

  expect(await screen.findByRole('status')).toHaveTextContent('Ürün başarıyla güncellendi');
  expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
  expect(mockUpdateDoc).toHaveBeenCalledWith(
    { category: 'bileklik', id: 'fixture-product' },
    { description: 'Yeni açıklama', updatedAt: 'fixture-timestamp' },
  );
});

test('the product form cannot open a certificate collection document', async () => {
  window.history.replaceState({}, '', '/admin/urun-duzenle/fixture-product?collection=sertifikalar');
  const error = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    render(<EditProduct />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Ürün yüklenirken bir hata oluştu');
    expect(mockGetDoc).not.toHaveBeenCalled();
    expect(mockUpdateDoc).not.toHaveBeenCalled();
  } finally {
    error.mockRestore();
  }
});
