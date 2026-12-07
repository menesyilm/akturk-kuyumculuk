/** @jest-environment node */

import { createHash, randomUUID } from 'node:crypto';
import { OPTIONS, POST } from '@/app/api/yonetim/gorsel-imzasi/route';

const url = 'https://example.test/api/yonetim/gorsel-imzasi';
const token = 'fixture.firebase.token';
const auth = { Authorization: `Bearer ${token}` };
const staff = { localId: 'known-staff-uid', email: 'kuyumculukakturk@gmail.com' };
const signingSecret = randomUUID();
const secretVariable = 'CLOUDINARY_API_SECRET';
let lookup: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    NEXT_PUBLIC_FIREBASE_API_KEY: 'fixture-firebase-key',
    IMAGE_UPLOAD_STAFF_UID: staff.localId,
    CLOUDINARY_API_KEY: 'fixture-cloudinary-key',
    [secretVariable]: signingSecret,
    CLOUDINARY_UPLOAD_FOLDER_MODE: 'dynamic',
  });
  lookup = jest.spyOn(globalThis, 'fetch');
});

afterEach(() => jest.restoreAllMocks());

test('requires a bearer session and allows the desktop preflight', async () => {
  const response = await POST(new Request(url, { method: 'POST', headers: { Cookie: 'admin=true' } }));
  expect(response.status).toBe(401);
  expect(lookup).not.toHaveBeenCalled();
  const preflight = OPTIONS();
  expect(preflight.status).toBe(204);
  expect(preflight.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
  expect(preflight.headers.has('Access-Control-Allow-Credentials')).toBe(false);
});

test.each([
  { ...staff, localId: 'other-user' },
  { ...staff, email: 'other@example.test' },
  { ...staff, disabled: true },
])('rejects an account outside the staff policy', async (account) => {
  lookup.mockResolvedValueOnce(Response.json({ users: [account] }));
  const response = await POST(new Request(url, { method: 'POST', headers: auth }));
  expect(response.status).toBe(403);
  expect(await response.json()).toEqual({ error: 'staff_required' });
});

test('rejects an expired or foreign Firebase session', async () => {
  lookup.mockResolvedValueOnce(Response.json({ error: {} }, { status: 400 }));
  const response = await POST(new Request(url, { method: 'POST', headers: auth }));
  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ error: 'session_required' });
});

test.each(['fixed', 'dynamic'])('signs only server-generated fields in %s folder mode', async (mode) => {
  process.env.CLOUDINARY_UPLOAD_FOLDER_MODE = mode;
  lookup.mockResolvedValueOnce(Response.json({ users: [staff] }));
  const response = await POST(new Request(`${url}?public_id=existing`, {
    method: 'POST', headers: auth, body: JSON.stringify({ overwrite: true, public_id: 'existing' }),
  }));
  expect(response.status).toBe(200);
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(lookup).toHaveBeenCalledWith(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=fixture-firebase-key',
    expect.objectContaining({ body: JSON.stringify({ idToken: token }) }),
  );
  const { fields: { signature, api_key: apiKey, ...fields }, publicId } = await response.json();
  expect(publicId).toMatch(/^akturk-guvenli-gorseller\/[a-f0-9-]{36}$/);
  expect(fields).toMatchObject({ overwrite: 'false', allowed_formats: 'jpg,jpeg,png,webp' });
  if (mode === 'fixed') {
    expect(fields.folder).toBe('akturk-guvenli-gorseller');
    expect(`${fields.folder}/${fields.public_id}`).toBe(publicId);
  } else {
    expect(fields.asset_folder).toBe('akturk-guvenli-gorseller');
    expect(fields.public_id).toBe(publicId);
  }
  const payload = Object.keys(fields).sort().map((key) => `${key}=${fields[key]}`).join('&');
  expect(signature).toBe(createHash('sha256').update(payload + signingSecret).digest('hex'));
  expect(apiKey).toBe('fixture-cloudinary-key');
});
