'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { doc, getDoc } from 'firebase/firestore';
import { ArrowLeft, Expand, MessageCircle, X } from 'lucide-react';
import { db } from '@/lib/firebaseDb';
import ImageWithLoader from '@/components/ImageWithLoader';
import { getWhatsAppEnquiryLink } from '@/lib/whatsApp';
import type { CatalogCollection, CatalogProduct } from '@/lib/publicCatalog';

interface ProductDetailPageProps {
  collectionName: CatalogCollection;
  collectionTitle: string;
  initialProduct?: CatalogProduct;
}

export default function ProductDetailPage({ collectionName, collectionTitle, initialProduct }: ProductDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [fallbackProduct, setFallbackProduct] = useState<CatalogProduct | null>(null);
  const [loading, setLoading] = useState(!initialProduct);
  const product = initialProduct ?? fallbackProduct;
  const [loadError, setLoadError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const lightboxCloseRef = useRef<HTMLButtonElement>(null);
  const lightboxTriggerRef = useRef<HTMLElement | null>(null);

  const closeLightbox = useCallback(() => {
    setLightboxImage(null);
    requestAnimationFrame(() => lightboxTriggerRef.current?.focus());
  }, []);

  const openLightbox = useCallback((image: string) => {
    lightboxTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setLightboxImage(image);
  }, []);

  useEffect(() => {
    if (initialProduct || !id) return;
    let active = true;
    const fetchProduct = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const productDoc = await getDoc(doc(db, collectionName, id));
        if (!active) return;
        if (!productDoc.exists()) {
          router.push(`/urunler/${collectionName}`);
          return;
        }
        const data = productDoc.data();
        setFallbackProduct({ ...data, id: productDoc.id, name: data.name || data.productCode || productDoc.id } as CatalogProduct);
      } catch (error) {
        if (!active) return;
        console.error('Ürün yüklenirken hata:', error);
        setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchProduct();
    return () => { active = false; };
  }, [collectionName, id, initialProduct, retryKey, router]);

  useEffect(() => {
    if (!lightboxImage) return;

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeLightbox();
        return;
      }
      if (event.key === 'Tab') {
        event.preventDefault();
        lightboxCloseRef.current?.focus();
      }
    };

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    requestAnimationFrame(() => lightboxCloseRef.current?.focus());

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [closeLightbox, lightboxImage]);

  if (loading) {
    return (
      <div className="grid min-h-[70vh] place-items-center bg-[#f4f0e8]">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#876d3e]" role="status">Ürün yükleniyor</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="grid min-h-[70vh] place-items-center bg-[#f4f0e8] px-5 text-center text-[#10211e]">
        <div>
          <h1 className="font-serif text-4xl" role="alert">Ürün şu anda yüklenemiyor.</h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-[#10211e]/68">Bağlantıyı kontrol edip yeniden deneyebilirsiniz. Sorun sürerse koleksiyona dönün.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-5">
            <button type="button" onClick={() => setRetryKey((value) => value + 1)} className="min-h-11 border-b border-[#765a2d] text-sm font-bold uppercase tracking-[0.12em] text-[#765a2d]">Yeniden Dene</button>
            <Link href={`/urunler/${collectionName}`} className="inline-flex min-h-11 items-center text-sm font-bold uppercase tracking-[0.12em] text-[#765a2d]">Koleksiyona Dön</Link>
          </div>
        </div>
      </div>
    );
  }

  if (!product) return null;

  const images = [...new Set([product.image, product.image2].filter((image): image is string => !!image))];
  const imageSizes = images.length > 1
    ? '(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 30vw'
    : '(max-width: 1023px) 100vw, 57vw';
  const productUrl = `https://www.akturkkuyumculuk.com/urunler/${collectionName}/${encodeURIComponent(id)}`;
  const separateProductCode = product.productCode && product.productCode !== product.name ? product.productCode : undefined;
  const productReference = separateProductCode ? `${product.name} (${separateProductCode})` : product.name;
  const enquiryUrl = getWhatsAppEnquiryLink(`Merhaba, ${productReference} hakkında fiyat ve bilgi almak istiyorum.\n${productUrl}`);
  const details = [
    ['Kategori', product.category || collectionTitle],
    ['Renk', product.renk],
    ['Gram', product.gram ? `${product.gram} gr` : undefined],
    ['Ayar', product.ayar],
    ['Sıra', product.sira],
  ].filter((entry) => entry[1]);

  return (
    <div className="min-h-screen bg-[#f4f0e8] px-5 pb-24 pt-10 text-[#10211e] sm:px-9 sm:pb-32 lg:px-14 lg:pb-40 lg:pt-16">
      <div className="mx-auto max-w-[96rem]">
        <Link href={`/urunler/${collectionName}`} className="mb-6 inline-flex min-h-11 items-center gap-3 text-sm font-bold uppercase tracking-[0.12em] text-[#765a2d] sm:mb-12">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" /> {collectionTitle} Koleksiyonuna Dön
        </Link>

        <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:grid-rows-[auto_1fr] lg:gap-x-16 xl:gap-x-24">
          <header className="lg:col-start-2 lg:row-start-1">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#876d3e]">{collectionTitle} Koleksiyonu</p>
            <h1 className="mt-4 font-serif text-[2.6rem] leading-[1.02] tracking-[-0.035em] sm:text-6xl">{product.name}</h1>
            {separateProductCode && <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#10211e]/72">Ürün kodu · {separateProductCode}</p>}
            <a href={enquiryUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex min-h-13 w-full items-center justify-center gap-3 bg-[#0a1714] px-7 py-3.5 text-sm font-bold uppercase tracking-[0.12em] text-[#f4f0e8] transition-colors hover:bg-[#8b6d39]">
              <MessageCircle aria-hidden="true" className="h-4 w-4" /> Fiyat ve Bilgi Alın
            </a>
            <p className="mt-3 text-center text-sm leading-6 text-[#10211e]/72">El yapımı ürünlerde gram ve fiyat ürüne göre değişebilir.</p>
          </header>

          <div className={`grid gap-3 self-start sm:gap-5 lg:col-start-1 lg:row-span-2 lg:row-start-1 ${images.length > 1 ? 'sm:grid-cols-2' : ''}`}>
            {images.map((image, index) => (
              <button key={image} type="button" onClick={() => openLightbox(image)} className="group relative aspect-[4/5] overflow-hidden bg-[#ded5c8] text-left" aria-label={`${product.name} ${index + 1}. görselini büyüt`}>
                <ImageWithLoader src={image} alt={`${product.name} - ${index + 1}`} fill sizes={imageSizes} className="object-cover transition-transform duration-[900ms] group-hover:scale-[1.02]" />
                <span className="absolute bottom-4 right-4 grid h-10 w-10 place-items-center bg-[#f4f0e8]/92 text-[#10211e] opacity-0 transition-opacity group-focus-visible:opacity-100 group-hover:opacity-100">
                  <Expand aria-hidden="true" className="h-4 w-4" />
                </span>
              </button>
            ))}
          </div>

          <div className="lg:col-start-2 lg:row-start-2">
            {product.description && <p className="border-t border-[#9b8050]/28 pt-7 text-[0.98rem] leading-8 text-[#10211e]/72">{product.description}</p>}
            {details.length > 0 && (
              <dl className={`${product.description ? 'mt-8 ' : ''}border-y border-[#9b8050]/28`}>
                {details.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[0.42fr_0.58fr] border-b border-[#9b8050]/20 py-4 last:border-b-0">
                    <dt className="text-xs font-bold uppercase tracking-[0.14em] text-[#10211e]/65">{label}</dt>
                    <dd className="text-sm text-[#10211e]/75">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </div>

      {lightboxImage && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-[#06100e]/95 p-4 sm:p-8" role="dialog" aria-modal="true" aria-label={`${product.name} görseli`} onClick={closeLightbox}>
          <button ref={lightboxCloseRef} type="button" onClick={closeLightbox} className="absolute right-5 top-5 grid h-11 w-11 place-items-center border border-white/55 text-white" aria-label="Görseli kapat">
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
          <div className="relative h-[88vh] w-[92vw]" onClick={(event) => event.stopPropagation()}>
            <ImageWithLoader src={lightboxImage} alt={product.name} fill sizes="92vw" className="object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
