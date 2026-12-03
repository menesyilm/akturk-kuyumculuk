import type { Firestore } from 'firebase/firestore';
import { makeCatalogDraft, saveCatalogDraft } from '@/lib/catalogAdmin';

const database = {} as Firestore;
const product = { image: 'https://example.com/hasir.jpg' };
const savedAt = { seconds: 1_796_265_600, nanoseconds: 0 };

function snapshot(data?: Record<string, unknown>) {
  return { exists: () => data !== undefined, get: (field: string) => data?.[field] };
}

const mockGet = jest.fn<Promise<ReturnType<typeof snapshot>>, [{ path: string }]>();
const mockSet = jest.fn<void, [{ path: string }, Record<string, unknown>]>();
const mockNow = jest.fn(() => savedAt);
const transaction = { get: mockGet, set: mockSet };
type TransactionCallback = (current: typeof transaction) => Promise<unknown>;
const mockRunTransaction = jest.fn<Promise<unknown>, [Firestore, TransactionCallback]>();

jest.mock('firebase/firestore', () => ({
  doc: (_database: Firestore, ...segments: string[]) => ({ path: segments.join('/') }),
  Timestamp: { now: () => mockNow() },
  runTransaction: (db: Firestore, callback: TransactionCallback) => mockRunTransaction(db, callback),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockReset().mockResolvedValue(snapshot());
  mockRunTransaction.mockReset().mockImplementation((_database, callback) => callback(transaction));
});

test.each([
  ['bileklik', 'BLK'],
  ['kolye', 'KLY'],
  ['yuzukvekupe', 'YK'],
  ['set', 'STK'],
] as const)('generates a code and a separate request ID for %s', (category, prefix) => {
  const draft = makeCatalogDraft(category);
  const secondDraft = makeCatalogDraft(category);

  expect(draft.category).toBe(category);
  expect(draft.code).toMatch(new RegExp(`^AKT-${prefix}-[A-HJ-NP-Z2-9]{8}$`));
  expect(draft.id).toEqual(expect.any(String));
  expect(draft.id.length).toBeGreaterThan(0);
  expect(draft.id).not.toBe(draft.code);
  expect(draft.id).not.toBe(secondDraft.id);
  expect(secondDraft.code).not.toBe(draft.code);
});

test('creates a one-photo product with the code as its title and a shared timestamp', async () => {
  const draft = makeCatalogDraft('kolye');
  const reference = { path: `kolye/${draft.code.toLowerCase()}` };

  await expect(saveCatalogDraft(database, draft, product)).resolves.toBe(draft.code);

  expect(mockRunTransaction).toHaveBeenCalledTimes(1);
  expect(mockGet).toHaveBeenCalledWith(reference);
  expect(mockSet).toHaveBeenCalledTimes(1);
  expect(mockSet).toHaveBeenCalledWith(reference, {
    ...product,
    name: draft.code,
    productCode: draft.code,
    category: 'kolye',
    catalogRequestId: draft.id,
    createdAt: savedAt,
    updatedAt: savedAt,
  });
  expect(mockNow).toHaveBeenCalledTimes(1);
});

test('replaces a conflicting code without overwriting the existing product', async () => {
  const draft = makeCatalogDraft('bileklik');
  const originalCode = draft.code;
  const requestId = draft.id;
  mockGet.mockResolvedValueOnce(snapshot({ catalogRequestId: 'another-request' }));

  const code = await saveCatalogDraft(database, draft, product);

  expect(code).toBe(draft.code);
  expect(code).not.toBe(originalCode);
  expect(draft.id).toBe(requestId);
  expect(mockGet).toHaveBeenNthCalledWith(1, { path: `bileklik/${originalCode.toLowerCase()}` });
  expect(mockGet).toHaveBeenNthCalledWith(2, { path: `bileklik/${code.toLowerCase()}` });
  expect(mockSet).toHaveBeenCalledTimes(1);
  expect(mockSet).toHaveBeenCalledWith(
    { path: `bileklik/${code.toLowerCase()}` },
    expect.objectContaining({ name: code, productCode: code, catalogRequestId: requestId }),
  );
});

test('stops after five conflicting codes without issuing any writes', async () => {
  const draft = makeCatalogDraft('set');
  mockGet.mockResolvedValue(snapshot({ catalogRequestId: 'another-request' }));

  await expect(saveCatalogDraft(database, draft, product)).rejects.toBeInstanceOf(Error);

  expect(mockGet).toHaveBeenCalledTimes(5);
  expect(mockSet).not.toHaveBeenCalled();
});

test('a failed connection preserves the draft and retries the same code', async () => {
  const draft = makeCatalogDraft('set');
  const originalDraft = { ...draft };
  const connectionError = new Error('Connection lost');
  mockRunTransaction.mockRejectedValueOnce(connectionError);

  await expect(saveCatalogDraft(database, draft, product)).rejects.toBe(connectionError);
  expect(draft).toEqual(originalDraft);
  expect(mockRunTransaction).toHaveBeenCalledTimes(1);
  expect(mockSet).not.toHaveBeenCalled();

  await expect(saveCatalogDraft(database, draft, product)).resolves.toBe(originalDraft.code);
  expect(mockSet).toHaveBeenCalledTimes(1);
  expect(mockSet).toHaveBeenCalledWith(
    { path: `set/${originalDraft.code.toLowerCase()}` },
    expect.objectContaining({ catalogRequestId: originalDraft.id }),
  );
});

test('a retry recognizes its own previous write after a lost acknowledgement', async () => {
  const draft = makeCatalogDraft('yuzukvekupe');
  const originalDraft = { ...draft };
  const connectionError = new Error('Acknowledgement lost');
  mockRunTransaction.mockImplementationOnce(async (_database, callback) => {
    await callback(transaction);
    throw connectionError;
  });

  await expect(saveCatalogDraft(database, draft, product)).rejects.toBe(connectionError);
  expect(draft).toEqual(originalDraft);
  expect(mockSet).toHaveBeenCalledTimes(1);

  mockGet.mockResolvedValueOnce(snapshot({ catalogRequestId: originalDraft.id }));
  await expect(saveCatalogDraft(database, draft, product)).resolves.toBe(originalDraft.code);

  expect(mockGet).toHaveBeenCalledTimes(2);
  expect(mockGet).toHaveBeenLastCalledWith({ path: `yuzukvekupe/${originalDraft.code.toLowerCase()}` });
  expect(mockSet).toHaveBeenCalledTimes(1);
});
