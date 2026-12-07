import type { User } from 'firebase/auth';

const maxImageBytes = 10 * 1024 * 1024;
const cloudUploadUrl = 'https://api.cloudinary.com/v1_1/dyhd8ltve/image/upload';

export async function uploadProductImage(file: File, user: User, signal: AbortSignal) {
  const type = file.type.toLowerCase();
  if (!/^image\/(jpeg|png|webp)$/.test(type)
    && !((!type || type === 'application/octet-stream') && /\.(jpe?g|png|webp)$/i.test(file.name))) {
    throw new Error('JPG, PNG veya WebP biçiminde bir fotoğraf seçin.');
  }
  if (!file.size || file.size > maxImageBytes) {
    throw new Error(file.size ? 'Ürün fotoğrafı 10 MB sınırını aşıyor.' : 'Seçilen fotoğraf dosyası boş.');
  }

  const token = await user.getIdToken();
  const grant = await fetch('/api/yonetim/gorsel-imzasi', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (grant.status === 401 || grant.status === 403) {
    throw new Error('Fotoğraf yüklemek için Aktürk Firebase yönetici hesabıyla yeniden giriş yapın.');
  }
  if (!grant.ok) throw new Error('Fotoğraf yükleme servisine ulaşılamıyor. Yeniden deneyin.');
  const { fields, publicId } = await grant.json() as { fields: Record<string, string>; publicId: string };
  if (!fields || !/^[a-f0-9]{64}$/.test(fields.signature)
    || !/^akturk-guvenli-gorseller\/[a-f0-9-]{36}$/.test(publicId)) {
    throw new Error('Fotoğraf yükleme yetkisi doğrulanamadı.');
  }

  const form = new FormData();
  form.append('file', file);
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  const response = await fetch(cloudUploadUrl, { method: 'POST', body: form, signal });
  if (!response.ok) throw new Error('Fotoğraf yüklenemedi. Yeniden deneyin.');
  const data = await response.json() as { public_id?: string; secure_url?: string };
  if (data.public_id !== publicId || !data.secure_url?.startsWith('https://res.cloudinary.com/dyhd8ltve/image/upload/')) {
    throw new Error('Yüklenen fotoğrafın adresi doğrulanamadı.');
  }
  return data.secure_url;
}
