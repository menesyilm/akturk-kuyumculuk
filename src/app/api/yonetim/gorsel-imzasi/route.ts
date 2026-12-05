import { createHash, randomUUID } from 'node:crypto';
import { isStaffEmail } from '@/lib/staffAccount';

export const runtime = 'nodejs';

// The Windows HTA calls this route with a bearer token. Cookies are never used.
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Cache-Control': 'no-store',
};

function error(status: number, code: string) {
  return Response.json({ error: code }, { status, headers });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}

export async function POST(request: Request) {
  const authorization = request.headers.get('authorization') ?? '';
  const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i.exec(authorization)?.[1];
  if (!token || token.length > 8192) return error(401, 'session_required');

  const firebaseKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const staffUid = process.env.IMAGE_UPLOAD_STAFF_UID;
  const cloudinaryKey = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  const folderMode = process.env.CLOUDINARY_UPLOAD_FOLDER_MODE;
  if (!firebaseKey || !staffUid || !cloudinaryKey || !secret
    || (folderMode !== 'fixed' && folderMode !== 'dynamic')) {
    return error(503, 'upload_unavailable');
  }

  try {
    const firebase = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (firebase.status === 400 || firebase.status === 401) return error(401, 'session_required');
    if (!firebase.ok) return error(503, 'upload_unavailable');
    const { users } = await firebase.json() as {
      users?: Array<{ localId?: string; email?: string; disabled?: boolean }>;
    };
    const staff = users?.length === 1 ? users[0] : null;
    if (!staff || staff.disabled || staff.localId !== staffUid || !isStaffEmail(staff.email)) {
      return error(403, 'staff_required');
    }

    const folder = 'akturk-guvenli-gorseller';
    const id = randomUUID();
    const fields: Record<string, string> = {
      allowed_formats: 'jpg,jpeg,png,webp',
      overwrite: 'false',
      public_id: folderMode === 'fixed' ? id : `${folder}/${id}`,
      timestamp: String(Math.floor(Date.now() / 1000)),
      ...(folderMode === 'fixed' ? { folder } : { asset_folder: folder }),
    };
    const serialized = Object.keys(fields).sort().map((key) => `${key}=${fields[key]}`).join('&');
    const signature = createHash('sha256').update(serialized + secret).digest('hex');
    return Response.json({ fields: { ...fields, api_key: cloudinaryKey, signature }, publicId: `${folder}/${id}` }, { headers });
  } catch {
    return error(503, 'upload_unavailable');
  }
}
