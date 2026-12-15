# Nota untuk sambung kerja

Dikemas kini: 15 Disember 2026

## Kedudukan sekarang

Versi 0.1 dan ciri "Tambah banyak produk" (tampal senarai, gambar menu, imbas kod bar) sudah di-commit dan dihantar ke GitHub (commit b6246c2).

Ciri terbaru ialah gambar pada butang produk. Kodnya sudah siap, 38 ujian unit lulus dan build berjaya. Ciri ini di-commit dalam komputer sahaja dan belum dihantar ke GitHub, kerana belum diuji dalam pelayar.

Ringkasan ciri gambar produk:

- Borang produk ada bahagian "Gambar (pilihan)" untuk ambil, tukar atau buang gambar.
- Gambar dikecilkan dalam telefon kepada JPEG 240 piksel, kemudian disimpan dalam folder "Rekod Kedai" di Google Drive peniaga.
- Lajur `gambar` dalam tab Produk hanya menyimpan id fail Drive.
- Salinan gambar disimpan dalam telefon (IndexedDB, stor `gambar`) supaya tidak dimuat turun berulang kali.
- Dalam mod demo, gambar disimpan dalam pelayar dan dinaikkan ke Drive bila akaun Google disambung.
- Fail utama: `src/lib/gambar.js`, `src/components/GambarProduk.jsx`, dan perubahan dalam `google.js`, `db.js`, `schema.js`, `Produk.jsx` dan `Rekod.jsx`.

## Langkah seterusnya

1. Tutup aplikasi yang tidak digunakan supaya ada memori, kemudian hidupkan pelayan preview:
   `npx vite build` dan `npx vite preview --port 4173`
2. Buka http://localhost:4173, log masuk Google semula, dan uji gambar produk:
   - letak gambar pada satu produk
   - semak fail gambar muncul dalam folder Rekod Kedai di Drive
   - semak lajur `gambar` dalam Sheets berisi id fail
   - semak gambar dipaparkan di skrin Jualan dan senarai produk
   - tukar dan buang gambar, dan pastikan fail lama dipadam dari Drive
3. Kalau semuanya berfungsi, hantar ke GitHub dengan `git push`.

## Perkara lain yang belum diuji

- Tampal baris terus ke tab Produk dalam Google Sheets sebenar (id diberi secara automatik semasa sync).
- Kamera telefon sebenar untuk imbas kod bar dan gambar menu.
- Ketepatan OCR pada gambar malap atau tulisan tangan.
- Berapa banyak produk Malaysia ada dalam Open Food Facts.
- Aplikasi pada telefon Android dan iPhone.

## Keputusan yang sudah dibuat

- Data disimpan dalam Google Drive dan Sheets peniaga sendiri. Tiada server.
- Aplikasi wajib ada internet. Skrin dikunci bila tiada talian.
- AI hanya model ramalan asas dalam telefon. Tiada LLM.
- Lesen MIT. Repositori GitHub kekal Private sehingga sync, notis privasi dan ujian telefon selesai.
- Pengecaman kuih dengan AI ditangguhkan. Kalau mahu dicuba, buat eksperimen kecil dahulu (5 jenis kuih, 5 hingga 10 gambar setiap satu).

## Nota teknikal

- Projek Google Cloud: `rizal23site`. Aplikasi OAuth "Rekod Kedai" berstatus Testing. Hanya akaun dalam senarai pengguna ujian boleh log masuk.
- Client ID disimpan dalam `.env.local`, yang tidak dimasukkan ke dalam git.
- Pelayan preview pernah dihentikan dua kali oleh Claude Code kerana memori komputer rendah.
