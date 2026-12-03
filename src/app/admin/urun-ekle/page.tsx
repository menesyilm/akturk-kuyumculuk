"use client";

import { useEffect, useRef, useState } from 'react';
import { CldUploadWidget, CloudinaryUploadWidgetResults } from 'next-cloudinary';
import { db } from '@/lib/firebase';
import { catalogCategories, isCatalogCategory, makeCatalogDraft, saveCatalogDraft, type CatalogDraft } from '@/lib/catalogAdmin';
import useAuth from '@/hooks/useAuth';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';

interface ProductFormData {
  category: string;
  description?: string;
  renk?: string;
  gram?: string;
  ayar?: string;
  sira?: string;
}

export default function AdminAddProduct() {
  const { user, loading: authLoading } = useAuth(true); // Authentication gerekli
  const router = useRouter();
  const [formData, setFormData] = useState<ProductFormData>({
    category: 'yuzukvekupe',
  });
  const [imageUrl, setImageUrl] = useState<string>('');
  const [imageUrl2, setImageUrl2] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const savingRef = useRef(false);
  const draftRef = useRef<CatalogDraft | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => router.push('/admin'), 2000);
    return () => clearTimeout(timer);
  }, [router, saved]);

  const renkler = [
    { label: 'Yeşil', value: 'yesil', collection: 'yesil' },
    { label: 'Sarı', value: 'sari', collection: 'sari' },
    { label: 'Yeşil/Sarı', value: 'yesil_sari', collection: 'yesil_sari' },
  ];

  const ayarlar = [
    { label: '22K', value: '22K', collection: '22K' },
    { label: '18K', value: '18K', collection: '18K' },
    { label: '14K', value: '14K', collection: '14K' },
    { label: '8K', value: '8K', collection: '8K' },
  ];

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleImageUpload = (result: CloudinaryUploadWidgetResults) => {
    // @ts-expect-error Cloudinary widget result types are partial; info.secure_url exists when success
    setImageUrl(result.info.secure_url as string);
    setMessage({ type: 'success', text: 'İlk görsel başarıyla yüklendi!' });
  };

  const handleImageUpload2 = (result: CloudinaryUploadWidgetResults) => {
    // @ts-expect-error Cloudinary widget result types are partial; info.secure_url exists when success
    setImageUrl2(result.info.secure_url as string);
    setMessage({ type: 'success', text: 'İkinci görsel başarıyla yüklendi!' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;
    if (!imageUrl) {
      setMessage({ type: 'error', text: 'Ana ürün görselini yükleyin.' });
      return;
    }
    if (!isCatalogCategory(formData.category)) {
      setMessage({ type: 'error', text: 'Geçerli bir kategori seçin.' });
      return;
    }

    savingRef.current = true;
    setLoading(true);
    setMessage(null);

    try {
      if (draftRef.current?.category !== formData.category) draftRef.current = makeCatalogDraft(formData.category);
      const code = await saveCatalogDraft(db, draftRef.current, {
        image: imageUrl,
        ...(imageUrl2 && imageUrl2 !== imageUrl ? { image2: imageUrl2 } : {}),
        renk: formData.renk || '',
        gram: formData.gram || '',
        ayar: formData.ayar || '',
        sira: formData.sira || '',
        ...(formData.description?.trim() ? { description: formData.description.trim() } : {}),
      });
      setMessage({ type: 'success', text: `${code} katalogda kaydedildi.` });
      setSaved(true);
    } catch (error) {
      console.error('Ürün eklenirken hata:', error);
      const forbidden = error && typeof error === 'object' && 'code' in error && error.code === 'permission-denied';
      setMessage({ type: 'error', text: forbidden ? 'Bu oturumun ürün kaydetme yetkisi yok. Aktürk Firebase yönetici hesabıyla giriş yapın.' : 'Ürün kaydedilemedi. Yeniden deneyin.' });
      savingRef.current = false;
      setLoading(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="fixed inset-0 bg-brand-dark-gray flex items-center justify-center px-3 sm:px-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 sm:h-14 sm:w-14 lg:h-16 lg:w-16 border-b-4 border-brand-gold mx-auto"></div>
          <p className="mt-3 sm:mt-4 text-brand-light-gray font-medium text-sm sm:text-base">Yükleniyor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-dark-gray py-6 sm:py-8 lg:py-12">
      <div className="max-w-sm sm:max-w-xl lg:max-w-4xl xl:max-w-5xl mx-auto px-3 sm:px-4 lg:px-6 xl:px-8">
        {/* Mesajlar */}
        {message && (
          <div
            role={message.type === 'error' ? 'alert' : 'status'}
            className={`mb-4 sm:mb-6 p-3 sm:p-4 shadow-lg text-sm sm:text-base ${
              message.type === 'success'
                ? 'bg-green-900 text-green-300 border-2 border-green-600'
                : 'bg-red-900 text-red-300 border-2 border-red-600'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="bg-white border-t-4 border-brand-gold shadow-2xl p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6">
          {/* Görseller - Yan Yana */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            {/* Görsel 1 */}
            <div>
              <label className="text-md sm:text-lg lg:text-xl xl:text-2xl font-bold text-brand-black mb-3 sm:mb-4 block">
                1. Ürün Görseli (Ana Görsel) *
              </label>
              <div className="flex flex-col items-start space-y-2 sm:space-y-3">
                <CldUploadWidget
                  uploadPreset={process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET}
                  onSuccess={handleImageUpload}
                >
                  {({ open }) => (
                    <button
                      type="button"
                      onClick={() => open()}
                      className="px-4 sm:px-5 lg:px-6 py-2 sm:py-2.5 lg:py-3 btn-primary w-full text-xs sm:text-sm lg:text-base"
                    >
                      1. Görseli Yükle
                    </button>
                  )}
                </CldUploadWidget>
                
                {imageUrl && (
                  <div className="relative w-full h-25 sm:h-30 lg:h-40 xl:h-48">
                    <Image
                      src={imageUrl}
                      alt="Preview 1"
                      fill
                      className="object-cover border-4 border-brand-gold shadow-lg"
                    />
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center hover:bg-red-700 shadow-lg font-bold text-sm sm:text-base"
                    >
                      ×
                    </button>
                  </div>
                )}
                {imageUrl && (
                  <p className="text-sm lg:text-md xl:text-lg text-green-600 font-medium">✓ 1. Görsel yüklendi</p>
                )}
              </div>
            </div>

            {/* Görsel 2 */}
            <div>
              <label className="text-md sm:text-lg lg:text-xl xl:text-2xl font-bold text-brand-black mb-3 sm:mb-4 block">
                2. Ürün Görseli (İsteğe Bağlı)
              </label>
              <div className="flex flex-col items-start space-y-2 sm:space-y-3">
                <CldUploadWidget
                  uploadPreset={process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET}
                  onSuccess={handleImageUpload2}
                >
                  {({ open }) => (
                    <button
                      type="button"
                      onClick={() => open()}
                      className="px-4 sm:px-5 lg:px-6 py-2 sm:py-2.5 lg:py-3 btn-primary w-full text-xs sm:text-sm lg:text-base"
                    >
                      2. Görseli Yükle
                    </button>
                  )}
                </CldUploadWidget>
                
                {imageUrl2 && (
                  <div className="relative w-full h-25 sm:h-30 lg:h-40 xl:h-48">
                    <Image
                      src={imageUrl2}
                      alt="Preview 2"
                      fill
                      className="object-cover border-4 border-brand-gold shadow-lg"
                    />
                    <button
                      type="button"
                      onClick={() => setImageUrl2('')}
                      className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center hover:bg-red-700 shadow-lg font-bold text-sm sm:text-base"
                    >
                      ×
                    </button>
                  </div>
                )}
                {imageUrl2 && (
                  <p className="text-xs sm:text-sm lg:text-md xl:text-lg text-green-600 font-medium">✓ 2. Görsel yüklendi</p>
                )}
              </div>
            </div>
          </div>

          {/* Grid İki Sütun */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <div className="md:col-span-2">
              <p className="text-md sm:text-lg lg:text-xl xl:text-2xl font-bold text-brand-black mb-2">Ürün Kodu</p>
              <p className="text-sm text-gray-600">Seçtiğiniz kategoriye göre otomatik oluşturulur ve katalog başlığında kullanılır.</p>
            </div>

            {/* Kategori */}
            <div className="md:col-span-2">
              <label htmlFor="product-category" className="text-md sm:text-lg lg:text-xl xl:text-2xl font-bold text-brand-black mb-3 sm:mb-4 block">
                Kategori *
              </label>
              <select
                id="product-category"
                name="category"
                value={formData.category}
                onChange={handleInputChange}
                className="w-full px-3 sm:px-4 py-2 sm:py-2.5 text-sm sm:text-base text-black border-2 border-brand-light-gray focus:outline-none focus:ring-2 focus:ring-brand-gold focus:border-brand-gold"
                required
              >
                {Object.entries(catalogCategories).map(([category, metadata]) => (
                  <option key={category} value={category}>
                    {metadata.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {/* Açıklama */}
          <div>
            <label className="text-md sm:text-lg lg:text-xl xl:text-2xl font-bold text-brand-black mb-3 sm:mb-4 block">
              Ürün Açıklaması
            </label>
            <textarea
              name="description"
              value={formData.description || ''}
              onChange={handleInputChange}
              rows={4}
              className="w-full px-3 sm:px-4 py-2 sm:py-2.5 text-sm sm:text-base text-black border-2 border-brand-light-gray focus:outline-none focus:ring-2 focus:ring-brand-gold focus:border-brand-gold"
              placeholder="Ürün hakkında detaylı açıklama..."
            />
          </div>
          {/* Fiyat Tablosu Bilgileri */}
            <h3 className="text-md sm:text-lg lg:text-xl xl:text-2xl font-bold text-brand-black mb-3 sm:mb-4">Tablo Bilgileri</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {/* Renk */}
              <div>
                <label className="block text-xs sm:text-sm font-semibold text-brand-black mb-1.5 sm:mb-2">
                  Renk
                </label>
                <select
                  name="renk"
                  value={formData.renk || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 sm:px-4 py-2 sm:py-2.5 text-sm sm:text-base text-black border-2 border-brand-light-gray focus:outline-none focus:ring-2 focus:ring-brand-gold focus:border-brand-gold"
                >
                  <option value="">Renk Seçin</option>
                  {renkler.map((renk) => (
                    <option key={renk.value} value={renk.label}>
                      {renk.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Gram */}
              <div>
                <label className="block text-xs sm:text-sm font-semibold text-brand-black mb-1.5 sm:mb-2">
                  Gram (Sadece Sayı)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    name="gram"
                    value={formData.gram || ''}
                    onChange={handleInputChange}
                    className="w-full px-3 sm:px-4 py-2 sm:py-2.5 pr-12 text-sm sm:text-base text-black border-2 border-brand-light-gray focus:outline-none focus:ring-2 focus:ring-brand-gold focus:border-brand-gold"
                    placeholder="Örn: 560"
                  />
                  <span className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 text-brand-medium-gray font-semibold text-xs sm:text-sm">
                    GR
                  </span>
                </div>
              </div>

              {/* Ayar */}
              <div>
                <label className="block text-xs sm:text-sm font-semibold text-brand-black mb-1.5 sm:mb-2">
                  Ayar
                </label>
                <select
                  name="ayar"
                  value={formData.ayar || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 sm:px-4 py-2 sm:py-2.5 text-sm sm:text-base text-black border-2 border-brand-light-gray focus:outline-none focus:ring-2 focus:ring-brand-gold focus:border-brand-gold"
                >
                  <option value="">Ayar Seçin</option>
                  {ayarlar.map((ayar) => (
                    <option key={ayar.value} value={ayar.label}>
                      {ayar.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Sıra */}
              <div>
                <label className="block text-xs sm:text-sm font-semibold text-brand-black mb-1.5 sm:mb-2">
                  Sıra
                </label>
                <input
                  type="text"
                  name="sira"
                  value={formData.sira || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 sm:px-4 py-2 sm:py-2.5 text-sm sm:text-base text-black border-2 border-brand-light-gray focus:outline-none focus:ring-2 focus:ring-brand-gold focus:border-brand-gold"
                  placeholder="Örn: 14K"
                />
              </div>
            </div>
            {/* Submit Butonu */}
          <div className="flex flex-col sm:flex-row justify-end gap-2 sm:gap-3 lg:gap-4 pt-3 sm:pt-4">
            <Link
              href="/admin"
              className="px-4 sm:px-5 lg:px-6 py-2 sm:py-2.5 lg:py-3 btn-warning text-sm sm:text-base lg:text-lg font-bold text-center"
            >
              İptal
            </Link>
            <button
              type="submit"
              disabled={loading}
                className="px-4 sm:px-5 lg:px-6 py-2 sm:py-2.5 lg:py-3 btn-primary text-sm sm:text-base lg:text-lg font-bold text-center"
              >
              {loading ? 'Ekleniyor...' : 'Ürün Ekle'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
