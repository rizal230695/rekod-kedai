# Panduan menyediakan sambungan Google

Langkah ini dibuat sekali sahaja oleh pasukan projek, bukan oleh peniaga. Hasilnya ialah satu Client ID yang dimasukkan ke dalam aplikasi. Tiada kos untuk skop yang digunakan.

Nama menu dalam Google Cloud Console berubah dari semasa ke semasa. Jika menu berbeza daripada panduan ini, rujuk dokumentasi rasmi Google untuk "OAuth client ID for web application".

## 1. Cipta projek

1. Buka https://console.cloud.google.com dan log masuk dengan akaun Google projek (bukan akaun peribadi, supaya boleh diserahkan kepada pasukan lain kelak).
2. Cipta projek baharu, contohnya "Rekod Kedai".

## 2. Hidupkan API

Dalam APIs & Services, Library, hidupkan:

- Google Drive API
- Google Sheets API

## 3. Skrin kebenaran OAuth

1. Buka skrin kebenaran OAuth (dalam versi baharu dipanggil Google Auth Platform: Branding, Audience, Data access).
2. Jenis pengguna: External.
3. Isi nama aplikasi "Rekod Kedai", e-mel sokongan, dan logo (pilihan).
4. Skop: tambah `.../auth/drive.file`, `openid` dan `email` sahaja. Jangan tambah skop Drive penuh. Skop penuh memerlukan penilaian keselamatan tahunan berbayar.
5. Semasa ujian, status aplikasi ialah Testing. Tambah e-mel penguji (sehingga 100 orang) dalam senarai Test users.

## 4. Cipta Client ID

1. Credentials, Create credentials, OAuth client ID.
2. Application type: Web application.
3. Authorized JavaScript origins:
   - `http://localhost:5173` (pembangunan)
   - `http://localhost:4173` (preview)
   - alamat laman sebenar, contohnya `https://nama.github.io`
4. Authorized redirect URIs: tidak perlu diisi.
5. Salin Client ID (berakhir dengan `.apps.googleusercontent.com`).

## 5. Masukkan ke dalam aplikasi

```
cp .env.example .env.local
```

Isi `VITE_GOOGLE_CLIENT_ID=` dengan Client ID tadi, kemudian `npm run build`. Client ID bukan rahsia (ia kelihatan dalam kod laman), tetapi fail `.env.local` tidak dimasukkan ke dalam git supaya setiap pemasangan boleh guna Client ID sendiri.

## 6. Sebelum dibuka kepada orang awam

Bila status ditukar daripada Testing kepada In production, Google akan meminta pengesahan jenama (brand verification). Untuk skop bukan sensitif seperti `drive.file`, biasanya yang diperlukan ialah:

- laman utama aplikasi pada domain yang disahkan milik projek,
- pautan notis privasi pada domain yang sama,
- logo dan nama aplikasi yang sepadan.

Notis privasi dalam aplikasi (`src/screens/Privasi.jsx`) perlu disemak oleh penasihat undang-undang dan diterbitkan sebagai laman awam sebelum langkah ini.
