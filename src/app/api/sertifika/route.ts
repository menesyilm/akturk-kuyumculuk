import { findCertificateByCode } from '@/lib/server/certificateLookup';

export const runtime = 'nodejs';

const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

export async function GET(request: Request) {
  const codes = new URL(request.url).searchParams.getAll('code');
  const code = codes[0]?.trim().toUpperCase();
  if (codes.length !== 1 || !code || Buffer.byteLength(code) > 1500 || /[\p{Cc}\p{Cs}]/u.test(code)) {
    return Response.json({ error: 'invalid_code' }, { status: 400, headers });
  }

  try {
    const certificate = await findCertificateByCode(code);
    if (!certificate) return Response.json({ error: 'not_found' }, { status: 404, headers });
    return Response.json(certificate, { headers });
  } catch {
    return Response.json({ error: 'unavailable' }, { status: 503, headers });
  }
}
