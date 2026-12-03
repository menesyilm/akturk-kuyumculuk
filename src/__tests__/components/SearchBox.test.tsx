import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { getDocsFromServer } from 'firebase/firestore';
import SearchBox from '@/components/SearchBox';

const photo = 'https://res.cloudinary.com/dyhd8ltve/image/upload/v1/product.jpg';
const alternate = 'https://res.cloudinary.com/dyhd8ltve/image/upload/v1/alternate.jpg';
let mockRows: Record<string, { id: string; data: () => Record<string, string | undefined> }[]>;
let clock = Date.UTC(2026, 11, 3);

jest.mock('@/lib/firebaseDb', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  collection: jest.fn((_db: unknown, category: string) => ({ category })),
  getDocsFromServer: jest.fn(async ({ category }: { category: string }) => ({ docs: mockRows[category] ?? [] })),
}));

describe('SearchBox', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
    jest.clearAllMocks();
    clock += 120_000;
    jest.spyOn(Date, 'now').mockImplementation(() => clock);
    mockRows = {
      bileklik: [{ id: 'bileklik-1', data: () => ({ name: 'Hasır Bileklik', image: photo }) }],
      yuzukvekupe: [{
        id: 'yuzukvekupe-1',
        data: () => ({ name: 'Hasır Yüzük ve Küpe', image: photo, productCode: 'YZK-001' }),
      }],
    };
  });

  afterEach(() => jest.restoreAllMocks());

  test('loads the catalog only after opening search and shares the request between instances', async () => {
    render(
      <>
        <SearchBox />
        <SearchBox />
      </>,
    );

    expect(getDocsFromServer).not.toHaveBeenCalled();

    const triggers = screen.getAllByRole('button', { name: 'Ürün ara' });
    fireEvent.click(triggers[0]);

    const dialog = await screen.findByRole('dialog', { name: 'Ürün arama' });
    expect(dialog).toBeInTheDocument();
    await waitFor(() => expect(getDocsFromServer).toHaveBeenCalledTimes(4));

    const searchInput = within(dialog).getByRole('textbox', { name: 'Ürün ara' });
    fireEvent.change(searchInput, { target: { value: 'hasir yuzuk' } });
    expect(await within(dialog).findByText('Yüzük ve Küpe · YZK-001')).toBeInTheDocument();

    const lastResult = within(dialog).getByRole('link');
    lastResult.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(searchInput).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(lastResult).toHaveFocus();

    fireEvent.change(searchInput, { target: { value: 'yzk-001' } });
    expect(within(dialog).getByText('Hasır Yüzük ve Küpe')).toBeInTheDocument();

    fireEvent.click(triggers[1]);
    await waitFor(() => expect(screen.getAllByRole('dialog', { name: 'Ürün arama' })).toHaveLength(2));
    expect(getDocsFromServer).toHaveBeenCalledTimes(4);
  });

  test('looks up a new code in an already-open search after the cache expires', async () => {
    mockRows.bileklik = [{ id: 'bileklik-2', data: () => ({ name: 'Yeni Hasır Bileklik', image: photo }) }];
    render(<SearchBox alwaysOpen />);
    const input = screen.getByRole('textbox', { name: 'Ürün ara' });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'hasir bileklik' } });
    expect(await screen.findByText('Yeni Hasır Bileklik')).toBeInTheDocument();

    mockRows.kolye = [{ id: 'akt-kly-001', data: () => ({ name: 'Uzun Hasır Kolye', image: photo, productCode: 'AKT-KLY-001' }) }];
    clock += 61_000;
    fireEvent.change(input, { target: { value: 'akt-kly-001' } });

    expect(await screen.findByText('Uzun Hasır Kolye')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/urunler/kolye/akt-kly-001');
    expect(getDocsFromServer).toHaveBeenCalledTimes(8);
  });

  test('refreshes immediately on demand and retries after a network failure', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<SearchBox alwaysOpen />);
    const input = screen.getByRole('textbox', { name: 'Ürün ara' });
    fireEvent.change(input, { target: { value: 'akt-kly-001' } });
    expect(await screen.findByText('Ürün bulunamadı')).toBeInTheDocument();

    jest.mocked(getDocsFromServer).mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(screen.getByRole('button', { name: 'Aramayı yenile' }));
    expect(await screen.findByText('Ürünler şu anda yüklenemiyor')).toBeInTheDocument();
    expect(error).toHaveBeenCalledTimes(1);

    mockRows.kolye = [{ id: 'akt-kly-001', data: () => ({ productCode: 'AKT-KLY-001', image: photo }) }];
    fireEvent.click(screen.getByRole('button', { name: 'Aramayı yenile' }));
    expect(await screen.findByText('AKT-KLY-001')).toBeInTheDocument();
    expect(getDocsFromServer).toHaveBeenCalledTimes(12);
  });

  test('uses the second photo when the main photo is missing or fails, and keeps the product link', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 412 });
    mockRows.kolye = [
      { id: 'alt-only', data: () => ({ name: 'Alternatif Kolye', image: ' ', image2: alternate }) },
      { id: 'photo-error', data: () => ({ name: 'Yaprak Kolye', image: photo, image2: alternate }) },
    ];
    render(<SearchBox />);
    fireEvent.click(screen.getByRole('button', { name: 'Ürün ara' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Ürün ara' }), { target: { value: 'kolye' } });
    expect(screen.getByRole('status')).toHaveTextContent('Ürünler yükleniyor');

    const altOnly = await screen.findByRole('img', { name: 'Alternatif Kolye' });
    expect(altOnly).toHaveAttribute('src', expect.stringContaining('alternate.jpg'));
    const primary = screen.getByRole('img', { name: 'Yaprak Kolye' });
    expect(primary).toHaveAttribute('src', expect.stringContaining('product.jpg'));
    fireEvent.error(primary);
    const fallback = screen.getByRole('img', { name: 'Yaprak Kolye' });
    expect(fallback).toHaveAttribute('src', expect.stringContaining('alternate.jpg'));
    fireEvent.error(fallback);
    expect(screen.queryByRole('img', { name: 'Yaprak Kolye' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Yaprak Kolye/ })).toHaveAttribute('href', '/urunler/kolye/photo-error');
  });
});
