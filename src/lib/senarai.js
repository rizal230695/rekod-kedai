// Baca senarai produk yang ditampal, ditaip atau dibaca daripada gambar menu.
// Satu produk satu baris. Harga ialah nombor terakhir dalam baris, contohnya:
//   Nasi lemak, 3.50
//   Nasi lemak RM3.50
//   2. Karipap ........ RM 1.00
//   Kuih seri muka 50 sen
//   Teh tarik<TAB>2.00        (disalin dari Excel)
// Baris tanpa harga tetap dimasukkan supaya peniaga boleh isi harga di skrin pratonton.

const BULET = /^\s*(?:\d{1,3}[.)]\s+|[-•*·>]+\s*)/;
const HARGA_HUJUNG = /(rm\s*)?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d{1,6}(?:[.,]\d{1,2})?)\s*(sen|ringgit|rm)?\s*$/i;
const PEMISAH_HUJUNG = /[\s.,;:=|_\-–—]+$/;
const TAJUK = new Set(['nama', 'produk', 'item', 'menu', 'harga', 'nama produk', 'senarai harga', 'nama harga', 'produk harga']);

function bersihNama(s) {
  return s.replace(/\t/g, ' ').replace(PEMISAH_HUJUNG, '').replace(/\s+/g, ' ').trim();
}

export function bacaBaris(baris) {
  const line = String(baris).replace(BULET, '').trim();
  if (!line) return null;
  const m = line.match(HARGA_HUJUNG);
  if (m) {
    const sebelum = line.slice(0, m.index);
    const nama = bersihNama(sebelum);
    // Nombor mesti dipisahkan daripada nama (contohnya "7Up" bukan harga 7).
    const berpisah = m[1] || sebelum === '' || /[\s.,;:=|_\-–—\t]$/.test(sebelum);
    if (berpisah && nama) {
      const angka = /,\d{3}/.test(m[2]) ? m[2].replace(/,/g, '') : m[2].replace(',', '.');
      let harga = Number(angka);
      if (m[3] && m[3].toLowerCase() === 'sen') harga = harga / 100;
      return { nama, harga: Math.round(harga * 100) / 100 };
    }
    if (!nama) return null; // baris nombor sahaja
  }
  const nama = bersihNama(line);
  if (!nama || TAJUK.has(nama.toLowerCase().replace(/[^a-z ]/g, '').trim())) return null;
  if (!/[a-z]/i.test(nama)) return null; // simbol atau nombor sahaja (kerap dalam hasil OCR)
  return { nama, harga: null };
}

export function bacaSenarai(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map(bacaBaris)
    .filter(Boolean);
}

const kunci = (nama) => nama.toLowerCase().replace(/\s+/g, ' ').trim();

// Bandingkan senarai baharu dengan produk sedia ada.
// status: 'baru' | 'harga' (produk sudah ada, harga berbeza) | 'sama' (tiada perubahan).
// Nama berulang dalam senarai digabung: baris terakhir menang.
export function padankan(items, produkSedia) {
  const hidup = produkSedia.filter((p) => !p.deleted);
  const ikutNama = new Map(hidup.map((p) => [kunci(p.nama), p]));
  const ikutKod = new Map(hidup.filter((p) => p.kodBar).map((p) => [String(p.kodBar), p]));
  const out = new Map();
  for (const it of items) {
    const k = it.kodBar ? `kod:${it.kodBar}` : `nama:${kunci(it.nama)}`;
    const p = (it.kodBar && ikutKod.get(String(it.kodBar))) || (it.nama && ikutNama.get(kunci(it.nama))) || null;
    let status = 'baru';
    if (p) status = it.harga === null || Number(p.harga) === it.harga ? 'sama' : 'harga';
    out.set(k, { ...it, status, produkId: p ? p.id : '', hargaLama: p ? Number(p.harga) : null });
  }
  return [...out.values()];
}
