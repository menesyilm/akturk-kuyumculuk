import type { CertificateRecord } from '@/lib/certificateRecord';

export async function lookupCertificate(code: string): Promise<CertificateRecord | null> {
  const params = new URLSearchParams({ code });
  const response = await fetch(`/api/sertifika?${params}`, { cache: 'no-store' });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Sertifika doğrulama isteği başarısız.');
  return response.json();
}
