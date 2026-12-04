import Link from 'next/link';

export default function ProductNotFound() {
  return (
    <div className="grid min-h-[65vh] place-items-center bg-[#f4f0e8] px-5 text-center text-[#10211e]">
      <div>
        <h1 className="font-serif text-4xl">Ürün bulunamadı</h1>
        <p className="mx-auto mt-4 max-w-md text-base leading-7">Ürün bağlantısını kontrol edin veya güncel koleksiyonlara göz atın.</p>
        <Link href="/#koleksiyonlar" className="mt-7 inline-flex min-h-11 items-center border-b border-[#765a2d] font-semibold text-[#765a2d]">
          Koleksiyonları İnceleyin
        </Link>
      </div>
    </div>
  );
}
