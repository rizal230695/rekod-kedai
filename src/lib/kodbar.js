// Imbas kod bar dengan kamera telefon.
// Guna BarcodeDetector terbina dalam pelayar jika ada (Chrome Android). Jika tiada (contohnya
// iPhone atau komputer Windows), guna pustaka barcode-detector (MIT) yang menjalankan ZXing
// dalam WebAssembly. Fail .wasm dihoskan bersama aplikasi, bukan dari CDN.
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

const FORMAT = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code'];

let pengesan = null;

export async function dapatkanPengesan() {
  if (pengesan) return pengesan;
  if ('BarcodeDetector' in window) {
    try {
      const ada = await window.BarcodeDetector.getSupportedFormats();
      if (ada.includes('ean_13')) {
        pengesan = new window.BarcodeDetector({ formats: FORMAT.filter((f) => ada.includes(f)) });
        return pengesan;
      }
    } catch {
      // teruskan ke pustaka ganti
    }
  }
  const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill');
  prepareZXingModule({
    overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) }
  });
  pengesan = new BarcodeDetector({ formats: FORMAT });
  return pengesan;
}

// Kesan kod bar dalam satu imej, video atau kanvas. Pulangkan teks kod pertama atau ''.
export async function kesan(sumber) {
  const d = await dapatkanPengesan();
  const hasil = await d.detect(sumber);
  return hasil.length ? String(hasil[0].rawValue).trim() : '';
}

// Cari nama produk dalam pangkalan data terbuka Open Food Facts (lesen ODbL).
// Hanya nombor kod bar dihantar; tiada maklumat peniaga. Liputan produk Malaysia tidak lengkap,
// jadi peniaga mungkin perlu menaip nama sendiri.
export async function cariNamaProduk(kod) {
  if (!/^\d{8,14}$/.test(kod)) return '';
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${kod}.json?fields=product_name,product_name_ms,product_name_en,brands,quantity`,
      { signal: ctrl.signal }
    );
    if (!res.ok) return '';
    const j = await res.json();
    const p = j.product;
    if (!p) return '';
    const nama = (p.product_name_ms || p.product_name || p.product_name_en || '').trim();
    if (!nama) return '';
    const jenama = String(p.brands || '').split(',')[0].trim();
    const penuh = jenama && !nama.toLowerCase().includes(jenama.toLowerCase()) ? `${jenama} ${nama}` : nama;
    // Buang tanda anggaran EU "℮" (kadang-kadang ditulis "e") di hujung kuantiti, contohnya "400 g e".
    const kuantiti = String(p.quantity || '').replace(/\s*(℮|\be)\s*$/i, '').trim();
    return [penuh, kuantiti].filter(Boolean).join(' ');
  } catch {
    return '';
  } finally {
    clearTimeout(t);
  }
}
