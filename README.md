# Rekod Kedai

Aplikasi percuma untuk peniaga kecil merekod jualan, belanja, stok dan hutang, melihat untung rugi, dan mendapat ramalan ringkas. Data disimpan dalam Google Drive peniaga sendiri, dalam satu fail Google Sheets. Tiada server, tiada yuran dan tiada iklan.

Projek amal. Versi 0.1 (MVP).

## Ciri versi ini

- Daftar dengan akaun Google, atau cuba dahulu dalam mod demo (data dalam pelayar sahaja).
- Rekod jualan dengan menekan produk, atau masukkan jumlah terus. Rekod belanja ikut kategori.
- Senarai transaksi, dengan pilihan padam.
- Laporan untung rugi harian, mingguan, bulanan dan tahunan, pecahan belanja dan produk paling laris. Cetak atau simpan sebagai PDF, dan eksport CSV.
- Ramalan jualan 7 hari dan 4 minggu, baki duit akhir bulan, dan bila stok dijangka habis.
- Amaran: stok hampir habis, hutang pelanggan lewat, hutang perlu dibayar, kos naik, duit tidak cukup.
- Stok dengan rekod tambah dan guna. Hutang pelanggan dan hutang sendiri, dengan peringatan WhatsApp.
- Sandaran automatik mingguan ke Google Drive (8 salinan terbaru) dan pulihkan data.
- Tambah banyak produk sekali gus: tampal senarai (satu produk satu baris), ambil gambar menu atau imbas kod bar. Semua cara dipaparkan dahulu di skrin pratonton sebelum disimpan, dengan tanda produk baru, tukar harga atau sudah ada.
- Produk juga boleh ditampal terus ke tab Produk dalam Google Sheets (lajur `nama` dan `harga` sahaja). Aplikasi memberi `id` kepada baris itu pada sync seterusnya.
- Imbas kod bar di skrin jualan: setiap imbasan menambah satu unit. Carian produk muncul bila ada lebih 9 produk.
- Gambar produk pada butang di skrin jualan, supaya pekerja atau ahli keluarga yang membantu menjual boleh kenal produk dengan cepat.

**Internet diperlukan.** Aplikasi hanya boleh digunakan bila ada sambungan internet. Setiap rekod terus disimpan ke Google Drive kurang sesaat selepas dimasukkan. Bila tiada talian, skrin dikunci dengan mesej "Perlukan sambungan internet".

## Cara jalankan

Perlu Node.js 20 atau lebih baharu.

```
npm install
npm run dev        # pelayan pembangunan di http://localhost:5173
npm test           # ujian unit (logik sync, laporan, ramalan, amaran)
npm run build      # bina versi produksi dalam folder dist/
npm run preview    # jalankan versi produksi di http://localhost:4173
```

Tanpa Client ID Google, aplikasi berjalan dalam mod demo sahaja. Dalam Tetapan ada butang "Isi data contoh" yang menambah 60 hari data rekaan supaya ramalan dan laporan boleh dilihat.

Untuk menyambung ke Google Drive, ikut [docs/PANDUAN-GOOGLE-CLOUD.md](docs/PANDUAN-GOOGLE-CLOUD.md), kemudian salin `.env.example` kepada `.env.local` dan isi `VITE_GOOGLE_CLIENT_ID`.

## Hos

Folder `dist/` ialah laman statik. Ia boleh dihos percuma di GitHub Pages, Cloudflare Pages atau Netlify. Tambah alamat laman tersebut sebagai "Authorized JavaScript origin" dalam Google Cloud Console.

### GitHub Pages

Fail `.github/workflows/deploy.yml` menjalankan ujian, membina aplikasi dan menerbitkan `dist/` ke GitHub Pages setiap kali ada push ke `main`. Ia juga boleh dijalankan sendiri dari tab Actions. Persediaan sekali sahaja:

1. Settings → Pages → Source: pilih "GitHub Actions".
2. Settings → Secrets and variables → Actions → Variables: tambah `VITE_GOOGLE_CLIENT_ID` dengan Client ID OAuth. Tanpa variable ini, laman berjalan dalam mod demo.
3. Google Cloud Console: tambah `https://<nama-pengguna>.github.io` (domain sahaja, tanpa nama repo) sebagai "Authorized JavaScript origin".

Laman akan tersedia di `https://<nama-pengguna>.github.io/rekod-kedai/`.

## Struktur kod

```
src/
  lib/
    schema.js     struktur data; setiap koleksi = satu tab Google Sheets
    db.js         simpanan dalam peranti (IndexedDB), digunakan sebagai cache
    google.js     log masuk Google, Drive dan Sheets (skop drive.file)
    store.js      keadaan aplikasi, simpan rekod, sync, sandaran
    merge.js      gabung rekod peranti dan Sheets (versi paling baru menang)
    reports.js    laporan untung rugi
    forecast.js   model ramalan asas
    alerts.js     amaran dalam bahasa biasa
    senarai.js    baca senarai produk yang ditampal atau dibaca daripada gambar
    ocr.js        baca teks daripada gambar menu (Tesseract.js, dalam peranti)
    kodbar.js     imbas kod bar (BarcodeDetector atau ZXing) dan cari nama di Open Food Facts
    gambar.js     gambar produk: kecilkan, simpan dalam Drive dan cache dalam peranti
    sample.js     data contoh untuk mod demo
  screens/        satu fail bagi setiap skrin
  components/     ikon, carta, navigasi, skrin kunci
scripts/make-icons.mjs   jana ikon PNG aplikasi
```

### Data dalam Google Sheets

Aplikasi mencipta folder "Rekod Kedai" dan satu fail Google Sheets dengan tab Transaksi, Produk, Stok, PergerakanStok, Hutang dan Tetapan. Baris pertama setiap tab ialah nama lajur dan dilindungi dengan amaran. Peniaga boleh membuka dan membaca fail ini sendiri. Lajur dipadankan ikut nama, jadi menyusun semula lajur tidak merosakkan data. Baris tanpa `id` dalam tab Produk dan Stok dianggap rekod baharu jika lajur `nama` diisi: aplikasi memberi id dan menulisnya semula ke Sheets. Dalam tab lain, baris tanpa `id` diabaikan dan peniaga diberitahu. Jika dua peranti sync pada saat yang sama sebelum id ditulis, baris itu boleh menjadi dua produk; peniaga boleh memadam salah satu.

Rekod yang dipadam tidak dibuang terus; lajur `deleted` ditetapkan kepada 1 supaya padaman ikut disync ke peranti lain. Baki stok dikira daripada jumlah pergerakan stok, jadi ia kekal betul walaupun dua peranti digunakan.

### Model ramalan

Semua pengiraan berlaku dalam peranti. Tiada model bahasa besar dan tiada data dihantar ke perkhidmatan AI.

| Data yang ada | Kaedah |
| --- | --- |
| Kurang 14 hari | Tiada ramalan |
| 14 hingga 27 hari | Purata bergerak 14 hari |
| 28 hari ke atas | Pelicinan eksponen (alpha 0.3) dengan indeks hari dalam minggu |

Julat ramalan dikira daripada ralat ramalan satu hari ke hadapan, pada lebih kurang 80% (z = 1.28). Jangkaan stok habis menggunakan kadar guna purata 28 hari terakhir.

### Gambar produk

Gambar tidak disimpan dalam Google Sheets kerana sel Sheets terhad saiznya dan setiap sync akan menjadi berat. Setiap gambar dikecilkan kepada JPEG segi empat 240 piksel dalam telefon, kemudian disimpan sebagai fail dalam folder "Rekod Kedai" di Drive peniaga. Lajur `gambar` dalam tab Produk menyimpan id fail itu. Peranti lain memuat turun gambar sekali sahaja dan menyimpannya dalam IndexedDB. Dalam mod demo, gambar disimpan dalam pelayar dan dinaikkan ke Drive bila peniaga menyambung akaun Google. Gambar lama dipadam dari Drive bila ditukar atau dibuang.

### Gambar menu dan kod bar

| Ciri | Pustaka (lesen) | Apa yang keluar dari telefon |
| --- | --- | --- |
| Baca gambar menu | Tesseract.js 7 (Apache 2.0), model bahasa Melayu dan Inggeris | Tiada data peniaga. Enjin dan model bahasa dimuat turun dari jsDelivr pada kali pertama. |
| Imbas kod bar | BarcodeDetector pelayar, atau barcode-detector 3 / zxing-wasm (MIT) | Tiada. Fail `.wasm` dihoskan bersama aplikasi. |
| Cari nama produk | Open Food Facts (data ODbL) | Nombor kod bar sahaja, untuk produk baharu. |

## Perkara yang belum diuji

- Log masuk Google berjaya (13 Dis 2026). Sync rekod ke Sheets, sandaran dan pulih belum disemak satu per satu dengan akaun sebenar.
- Tampal produk terus ke tab Produk dalam Sheets diuji dengan ujian unit sahaja, belum dengan fail Sheets sebenar.
- OCR diuji dengan gambar menu bercetak yang jelas. Ketepatan untuk gambar telefon sebenar (cahaya malap, tulisan tangan, papan menu) belum diuji.
- Gambar produk belum diuji dalam pelayar: pelayan preview dihentikan kerana memori komputer rendah. Build dan ujian unit lulus.
- Imbas kod bar diuji dengan gambar kod bar EAN-13 di komputer. Kamera telefon sebenar belum diuji. Liputan produk Malaysia dalam Open Food Facts belum disemak.
- Belum diuji pada telefon sebenar (Android dan iPhone).
- Tempoh minimum 14 hari untuk ramalan dan nilai alpha 0.3 ialah nilai awal; perlu disemak dengan data peniaga sebenar semasa rintis.

## Lesen

Lesen MIT. Lihat fail [LICENSE](LICENSE). Sesiapa boleh guna, ubah dan edar semula kod ini, termasuk sukarelawan dan universiti.

## Log perubahan

- 2026-12-15: Gambar produk pada butang skrin jualan (lajur baharu `gambar`, fail dalam folder Rekod Kedai di Drive). Pengecaman kuih dengan AI ditangguhkan: kos usaha tinggi berbanding manfaat, dan butang bergambar sudah membantu pekerja kenal produk.
- 2026-12-15: Tambah banyak produk (tampal senarai, gambar menu dengan OCR, imbas kod bar), produk boleh ditambah terus dalam Google Sheets, imbas kod bar dan carian di skrin jualan. Lajur baharu `kodBar` dalam tab Produk. Sebab: peniaga dengan banyak produk perlu masukkan satu demi satu.
- 2026-12-11: Versi 0.1. MVP lapan modul ikut dokumen konsep dan mockup. Keputusan: aplikasi wajib internet (setiap rekod terus ke Google Drive; skrin dikunci bila tiada talian). Unsur AI dihadkan kepada model ramalan asas.
