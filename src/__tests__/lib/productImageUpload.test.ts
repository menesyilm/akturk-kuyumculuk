/** @jest-environment node */

import type { User } from 'firebase/auth';
import { uploadProductImage } from '@/lib/productImageUpload';

const publicId = 'akturk-guvenli-gorseller/11111111-2222-3333-4444-555555555555';
const trustedUrl = `https://res.cloudinary.com/dyhd8ltve/image/upload/v1/${publicId}.jpg`;
const photo = new File(['photo data'], 'product.jpg', { type: 'image/jpeg' });
const fields = { signature: 'a'.repeat(64), api_key: 'fixture-key', public_id: publicId, timestamp: '1796461200' };
const user = { getIdToken: jest.fn(async () => 'fixture.firebase.token') } as unknown as User;
const signal = new AbortController().signal;

afterEach(() => jest.restoreAllMocks());

test('uploads directly to Cloudinary using signed fields without forwarding the Firebase token', async () => {
  const send = jest.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ fields, publicId }))
    .mockResolvedValueOnce(Response.json({ secure_url: trustedUrl, public_id: publicId }));

  await expect(uploadProductImage(photo, user, signal)).resolves.toBe(trustedUrl);
  expect(send).toHaveBeenNthCalledWith(1, '/api/yonetim/gorsel-imzasi', {
    method: 'POST', headers: { Authorization: 'Bearer fixture.firebase.token' }, signal,
  });
  const [url, request] = send.mock.calls[1];
  expect(url).toBe('https://api.cloudinary.com/v1_1/dyhd8ltve/image/upload');
  expect(request?.headers).toBeUndefined();
  const body = request?.body as FormData;
  expect((body.get('file') as File).name).toBe('product.jpg');
  expect(body.get('signature')).toBe(fields.signature);
  expect(body.has('upload_preset')).toBe(false);
});

test('does not upload when authorization is refused', async () => {
  const send = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({}, { status: 403 }));
  await expect(uploadProductImage(photo, user, signal)).rejects.toThrow(/yeniden giriş/);
  expect(send).toHaveBeenCalledTimes(1);
});

test('does not replace the product image with a response for another upload', async () => {
  jest.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ fields, publicId }))
    .mockResolvedValueOnce(Response.json({ secure_url: trustedUrl, public_id: 'another-upload' }));
  await expect(uploadProductImage(photo, user, signal)).rejects.toThrow(/adresi doğrulanamadı/);
});
