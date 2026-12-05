# Aktürk Kuyumculuk | Jewelry E-Commerce Platform

## English

Akturk Kuyumculuk is a modern jewelry web application. The project focuses on core needs such as a product showcase, category-based product listing, product detail pages, an admin panel, and live gold price integration.

### Project Overview
- Responsive experience across mobile, tablet, and desktop
- Category-based product browsing (bracelets, necklaces, sets, rings and earrings)
- Secure admin login with Firebase Authentication
- Product data management with Firebase Firestore
- Image upload and media management via Cloudinary
- Live gold prices through Gold API integration

### Tech Stack
- Next.js (App Router)
- TypeScript
- Tailwind CSS
- Framer Motion
- Firebase (Auth + Firestore)
- Cloudinary

## Türkçe

Aktürk Kuyumculuk, modern bir kuyumculuk web uygulamasıdır. Proje; ürün vitrini, kategori bazlı ürün listeleme, ürün detay sayfaları, admin paneli ve anlık altın fiyatı entegrasyonu gibi temel ihtiyaçlara odaklanır.

### Proje Özeti
- Mobil, tablet ve masaüstü cihazlarla uyumlu responsive yapı
- Kategori bazlı ürün gezintisi (bileklik, kolye, set, yüzük ve küpe)
- Firebase Authentication ile korunan admin girişi
- Firebase Firestore üzerinden ürün verisi yönetimi
- Cloudinary ile görsel yükleme ve medya yönetimi
- Gold API entegrasyonu ile güncel altın fiyatları

### Teknolojiler
- Next.js (App Router)
- TypeScript
- Tailwind CSS
- Framer Motion
- Firebase (Auth + Firestore)
- Cloudinary

### Windows'ta Kurulum

Gereksinim: Node.js 22.

```powershell
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Ardından `http://localhost:3000` adresini açın. Üretim kontrolü için:

```powershell
npm run check
```

Bu komut adımları sırayla çalıştırır: özel anahtar taraması, Firestore yetki regresyon kontrolü, lint denetimi, tek işçili testler ve üretim derlemesi. Aynı kalite kapısı her pull request ve `main` güncellemesinde GitHub Actions üzerinde otomatik uygulanır.

### Güvenlik

- `.env.local` ve özel anahtarlar GitHub'a yüklenmez.
- `.env.example` tarayıcının kullandığı ayarları ve sunucuda doldurulacak değişkenleri gösterir.
- `CLOUDINARY_API_SECRET`, özel API anahtarları ve parolalar kaynak koduna veya `NEXT_PUBLIC_*` değişkenlerine eklenmemelidir.
- Firestore yazma işlemleri yalnızca `kuyumculukakturk@gmail.com` yönetici hesabına açıktır.
- Çevrimiçi sertifika kayıtlarında müşteri, iletişim, ödeme ve satış tutarı bilgileri tutulmaz.

### Ürün fotoğrafı yükleme

Web yönetimi ve masaüstü uygulaması aynı imzalama servisini kullanır. Vercel'in üretim ayarlarında `IMAGE_UPLOAD_STAFF_UID`, Firebase Authentication'daki yetkili kullanıcının kimliği olmalıdır. Cloudinary bağlantısı için yalnız sunucuda `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` ve ortamın klasör moduna göre `CLOUDINARY_UPLOAD_FOLDER_MODE` (`fixed` veya `dynamic`) değerlerini ayarlayın. Yüklemeler `akturk-guvenli-gorseller` klasörüne gider. Bu klasör için yazma izni olan bir Cloudinary anahtarı kullanın. [Cloudinary imzalı yükleme rehberi](https://cloudinary.com/documentation/authentication_signatures)

Canlı geçişte ana alan adı atanmamış üretim dağıtımında yetkili ve yetkisiz istekleri kontrol edin. Yayın sonrası masaüstü yüklemesini doğrulayın. Web paneli ve masaüstü sürümleri birlikte doğrulandıktan sonra eski imzasız yükleme ayarını kapatın.

### Sertifika Doğrulama

`/sertifika` sayfası ürün kodu, sertifika numarası, alt ürün kodu veya kazıma koduyla sorgulama yapar. Doğrulanmış kayıtlarda teknik ürün bilgileri, ürün görseli, QR doğrulama bağlantısı ve indirilebilir PDF sertifika sunulur. Set ve toptan satış belgelerinde her fiziksel ürün kendi takip ve kazıma koduyla listelenir.

`GET /api/sertifika?code=…` veritabanına Vercel ve Google Cloud kimlik federasyonu üzerinden bağlanır. Vercel’in sunucu ortamında `CERTIFICATE_GCP_IDENTITY_PROVIDER` değerini `projects/PROJE_NUMARASI/locations/global/workloadIdentityPools/HAVUZ/providers/SAĞLAYICI` biçiminde ve `CERTIFICATE_GCP_SERVICE_ACCOUNT` değerini hizmet hesabının e-postası olarak tanımlayın. Google sağlayıcısı yalnızca bu Vercel projesinin üretim kimliğini kabul etmeli ve varsayılan Google hedef kitlesini kullanmalıdır. Hizmet hesabının varsayılan Firestore veritabanında `datastore.entities.get` ve `datastore.entities.list` izinlerine ihtiyacı vardır. [Vercel ve Google Cloud kimlik federasyonu](https://vercel.com/docs/oidc/gcp)

Canlıya geçerken önce üretim ayarlarıyla bir Vercel dağıtımı hazırlayın ve özel alan adını bağlamadan tekli, set, toptan ve iptal edilmiş örnekleri doğrulayın. Ürün kodu, sertifika numarası, takip ve kazıma kodu ile PDF indirmeyi kontrol edin. Vercel yayını ana alan adına geçip aynı kontrolleri tamamladıktan sonra `firestore.rules` dosyasını yayımlayın. Bu dosyayı yayımladıktan sonra eski Vercel sürümüne dönmek gerekirse önce önceki Firestore kuralını geri yükleyin.

### Renk Paledi | Color Palette
<img width="1918" height="518" alt="image" src="https://github.com/user-attachments/assets/119a93b3-1da7-49da-85b8-05e556666f68" />

### Ekran Görüntüleri | Screenshots
<img width="1900" height="856" alt="image" src="https://github.com/user-attachments/assets/28c95689-d71e-4024-a94f-a0c1905e7347" />
<img width="1893" height="846" alt="image" src="https://github.com/user-attachments/assets/a89da378-60b6-43ca-9513-24d1af32c5ab" />
<img width="1898" height="865" alt="image" src="https://github.com/user-attachments/assets/dfc17aae-fd6c-4a3f-874d-5d16bd438f57" />
<img width="1881" height="816" alt="image" src="https://github.com/user-attachments/assets/e4800591-9ab1-4019-9b2b-39a8ed281ae4" />






 
