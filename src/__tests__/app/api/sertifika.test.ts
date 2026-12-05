/** @jest-environment node */

const mockRequest = jest.fn();
jest.mock('google-auth-library', () => ({
  IdentityPoolClient: jest.fn(() => ({ request: mockRequest })),
}));
jest.mock('@vercel/oidc', () => ({ getVercelOidcToken: jest.fn() }));

import { GET } from '@/app/api/sertifika/route';

const url = 'https://example.test/api/sertifika';
const prefix = 'projects/demo-akturk/databases/(default)/documents/sertifikalar/';
const document = {
  name: `${prefix}STK-TEST-001`,
  fields: {
    productCode: { stringValue: 'STK-TEST-001' },
    certificateNumber: { stringValue: 'AKS-TEST-001' },
    certificateStatus: { stringValue: 'active' },
    physicalCount: { integerValue: '2' },
    ayar: { integerValue: '22' },
    certificatePartsJson: { stringValue: JSON.stringify([
      { code: 'STK-TEST-001-01', markCode: 'AKTEST01', customerName: 'private' },
      { code: 'STK-TEST-001-02', markCode: 'AKTEST02', gram: 3.5 },
    ]) },
    engravingCodesJson: { stringValue: '["AKTEST01", "AKTEST02"]' },
    customerName: { stringValue: 'private' },
    saleTotal: { integerValue: '25000' },
  },
};

beforeEach(() => {
  jest.clearAllMocks();
  process.env.CERTIFICATE_GCP_IDENTITY_PROVIDER = 'projects/123/locations/global/workloadIdentityPools/vercel/providers/vercel';
  process.env.CERTIFICATE_GCP_SERVICE_ACCOUNT = 'certificates@demo-akturk.iam.gserviceaccount.com';
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'demo-akturk';
});

test.each(['STK-TEST-001', 'aks-test-001', 'STK-TEST-001-02', 'aktest02'])(
  '%s kodunu tek eşleşmeyle çözer ve yalnızca teknik alanları döndürür', async (code) => {
    mockRequest.mockResolvedValueOnce({ data: [{ document }] });
    const response = await GET(new Request(`${url}?code=${code}`));

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const result = await response.json();
    expect(result).toMatchObject({
      id: 'STK-TEST-001',
      ayar: '22',
      physicalCount: 2,
      parts: [{ code: 'STK-TEST-001-01', markCode: 'AKTEST01' }, { gram: '3.5' }],
      engravingCodes: ['AKTEST01', 'AKTEST02'],
    });
    expect(result).not.toHaveProperty('customerName');
    expect(result).not.toHaveProperty('saleTotal');
    expect(result).not.toHaveProperty('certificatePartsJson');
    expect(result.parts[0]).not.toHaveProperty('customerName');

    const query = mockRequest.mock.calls[0][0].data.structuredQuery;
    expect(query.from).toEqual([{ collectionId: 'sertifikalar' }]);
    expect(query.limit).toBe(2);
    expect(query.where.fieldFilter).toEqual({
      field: { fieldPath: 'lookupCodes' }, op: 'ARRAY_CONTAINS', value: { stringValue: code.toUpperCase() },
    });
    expect(query.select.fields).toContainEqual({ fieldPath: 'certificatePartsJson' });
    expect(query.select.fields).not.toContainEqual({ fieldPath: 'customerName' });
  },
);

test.each(['', '?code=%20', '?code=A&code=B', '?code=A%00B', `?code=${'A'.repeat(1501)}`])(
  'geçersiz sorguyu veritabanına iletmez (%s)', async (search) => {
    const response = await GET(new Request(`${url}${search}`));
    expect(response.status).toBe(400);
    expect(mockRequest).not.toHaveBeenCalled();
  },
);

test('eşleşme yoksa 404 döndürür', async () => {
  mockRequest.mockResolvedValueOnce({ data: [{ readTime: '2026-12-05T06:00:00Z' }] });
  const response = await GET(new Request(`${url}?code=UNKNOWN`));
  expect(response.status).toBe(404);
});

test('çakışan kodda rastgele bir sertifika döndürmez', async () => {
  mockRequest.mockResolvedValueOnce({ data: [{ document }, { document: { ...document, name: `${prefix}OTHER` } }] });
  const response = await GET(new Request(`${url}?code=COLLISION`));
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: 'unavailable' });
});

test('yetkilendirme hatası sertifika veya sağlayıcı ayrıntısı döndürmez', async () => {
  mockRequest.mockRejectedValueOnce(new Error('Private provider failure'));
  const response = await GET(new Request(`${url}?code=STK-TEST-001`));
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: 'unavailable' });
});
