// Notis privasi ringkas dalam Bahasa Melayu. Teks ini perlu disemak oleh penasihat undang-undang
// sebelum pelancaran umum (lihat dokumen konsep, bahagian Privasi).
export default function Privasi() {
  const p = { margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--ink-2)' };
  return (
    <div className="stack" style={{ gap: 12 }}>
      <p style={p}><strong>Di mana data anda disimpan.</strong> Rekod jualan, belanja, stok dan hutang disimpan dalam telefon anda dan dalam satu fail Google Sheets di Google Drive anda sendiri. Pasukan Rekod Kedai tidak mempunyai server dan tidak boleh melihat data anda.</p>
      <p style={p}><strong>Internet diperlukan.</strong> Aplikasi hanya boleh digunakan bila ada sambungan internet, supaya setiap rekod terus disimpan ke Google Drive anda. Salinan dalam telefon hanya digunakan untuk membuka aplikasi dengan lebih pantas.</p>
      <p style={p}><strong>Kebenaran Google.</strong> Aplikasi hanya meminta akses kepada fail yang dicipta oleh aplikasi ini (folder "Rekod Kedai"). Aplikasi tidak boleh membaca fail lain dalam Drive anda. Alamat e-mel anda digunakan untuk memaparkan akaun yang disambung sahaja.</p>
      <p style={p}><strong>Ramalan.</strong> Ramalan jualan dan stok dikira dalam telefon anda. Tiada data dihantar kepada perkhidmatan AI atau pihak ketiga.</p>
      <p style={p}><strong>Gambar produk.</strong> Gambar yang anda letak pada produk dikecilkan dalam telefon, kemudian disimpan dalam folder "Rekod Kedai" di Google Drive anda sahaja.</p>
      <p style={p}><strong>Gambar menu dan kod bar.</strong> Gambar menu yang anda ambil untuk menambah produk dibaca dalam telefon anda dan tidak dihantar ke mana-mana. Fail pembaca gambar dimuat turun dari jsDelivr pada kali pertama. Bila anda mengimbas kod bar untuk produk baharu, nombor kod bar sahaja dihantar ke Open Food Facts (pangkalan data produk terbuka) untuk mencari nama produk.</p>
      <p style={p}><strong>Maklumat pelanggan.</strong> Jika anda merekod nama dan nombor telefon pelanggan yang berhutang, maklumat itu disimpan dalam fail anda sahaja. Anda bertanggungjawab menggunakannya untuk urusan hutang sahaja.</p>
      <p style={p}><strong>Memadam data.</strong> Log keluar memadam data dalam telefon. Untuk memadam semua data, padam folder "Rekod Kedai" dalam Google Drive anda. Anda juga boleh membatalkan akses aplikasi di myaccount.google.com, bahagian Keselamatan.</p>
      <p style={p}><strong>Kod sumber terbuka.</strong> Sesiapa boleh menyemak kod aplikasi ini untuk memastikan data tidak dihantar ke tempat lain.</p>
    </div>
  );
}
