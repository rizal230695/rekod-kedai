import { useState } from 'react';
import { Top, Sheet, go, parseMoney, toast } from '../components/ui.jsx';
import Pengimbas from '../components/Pengimbas.jsx';
import { useStore, addMany, updateMany } from '../lib/store.js';
import { bacaSenarai, padankan } from '../lib/senarai.js';
import { rm } from '../lib/format.js';

// Tambah banyak produk sekali gus: tampal senarai, ambil gambar menu (OCR) atau imbas kod bar.
// Semua cara membawa ke skrin pratonton yang sama. Tiada apa disimpan sehingga peniaga tekan Simpan.

let kiraan = 0;
const barisBaru = (o) => ({ key: `b${++kiraan}`, nama: '', harga: '', kodBar: '', pilih: true, sumber: 'teks', ...o });

export default function ProdukImport() {
  const produk = useStore((s) => s.data.produk);
  const [teks, setTeks] = useState('');
  const [baris, setBaris] = useState([]);
  const [ocr, setOcr] = useState(null); // { peratus, mesej } semasa membaca gambar
  const [imbas, setImbas] = useState(false);
  const [simpan, setSimpan] = useState(false);

  // gambar = true: baris tanpa harga daripada gambar biasanya tajuk atau hiasan menu, jadi tidak ditanda.
  function bacaTeks(t = teks, gambar = false) {
    const hasil = padankan(bacaSenarai(t), produk);
    const dariKod = baris.filter((b) => b.sumber === 'kod');
    const baru = hasil.map((h) => barisBaru({ nama: h.nama, harga: h.harga === null ? '' : h.harga.toFixed(2), pilih: h.status !== 'sama' && !(gambar && h.harga === null) }));
    setBaris([...dariKod, ...baru]);
    if (!hasil.length) toast('Tiada produk dijumpai. Tulis satu produk satu baris, contohnya: Nasi lemak 3.50');
  }

  async function dariGambar(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setOcr({ peratus: 0, mesej: 'Menyediakan pembaca gambar...' });
    try {
      const { bacaGambar } = await import('../lib/ocr.js');
      const hasil = await bacaGambar(file, (peratus, mesej) => setOcr({ peratus, mesej }));
      const gabung = [teks.trim(), hasil.trim()].filter(Boolean).join('\n');
      setTeks(gabung);
      bacaTeks(gabung, true);
      toast('Gambar dibaca. Sila semak nama dan harga sebelum simpan.');
    } catch {
      toast('Gambar tidak dapat dibaca. Pastikan ada internet dan cuba lagi.');
    } finally {
      setOcr(null);
    }
  }

  async function dapatKod(kod) {
    if (baris.some((b) => b.kodBar === kod)) return toast('Kod bar ini sudah ada dalam senarai');
    const sedia = produk.find((p) => !p.deleted && p.kodBar === kod);
    const b = barisBaru({ kodBar: kod, sumber: 'kod', nama: sedia ? sedia.nama : '', harga: sedia ? Number(sedia.harga).toFixed(2) : '', pilih: !sedia });
    setBaris((l) => [b, ...l]);
    toast(sedia ? `${sedia.nama} sudah ada dalam senarai produk` : 'Kod bar ditambah. Mencari nama produk...');
    if (!sedia) {
      const { cariNamaProduk } = await import('../lib/kodbar.js');
      const nama = await cariNamaProduk(kod);
      if (nama) setBaris((l) => l.map((x) => (x.key === b.key && !x.nama ? { ...x, nama } : x)));
    }
  }

  const ubah = (key, patch) => setBaris((l) => l.map((b) => (b.key === key ? { ...b, ...patch } : b)));

  // Status setiap baris berbanding produk sedia ada.
  const dinilai = baris.map((b) => {
    const harga = b.harga === '' ? null : parseMoney(b.harga);
    const [p] = padankan([{ nama: b.nama.trim(), harga: Number.isFinite(harga) ? harga : null, kodBar: b.kodBar }], produk);
    const sedia = p.produkId ? produk.find((x) => x.id === p.produkId) : null;
    let status = p.status;
    if (status === 'sama' && b.kodBar && sedia && sedia.kodBar !== b.kodBar) status = 'kod';
    const lengkap = b.nama.trim() !== '' && Number.isFinite(harga) && harga >= 0;
    return { ...b, hargaNum: harga, status, sedia, lengkap: status === 'sama' || status === 'kod' ? b.nama.trim() !== '' : lengkap };
  });
  const akanSimpan = dinilai.filter((b) => b.pilih && b.lengkap && b.status !== 'sama');
  const kurang = dinilai.filter((b) => b.pilih && !b.lengkap).length;

  async function simpanSemua() {
    if (!akanSimpan.length || simpan) return;
    setSimpan(true);
    const baru = akanSimpan.filter((b) => b.status === 'baru').map((b) => ({ nama: b.nama.trim(), harga: b.hargaNum, aktif: 1, kodBar: b.kodBar }));
    const ubahan = akanSimpan
      .filter((b) => b.status !== 'baru')
      .map((b) => ({ id: b.sedia.id, ...(b.status === 'harga' ? { harga: b.hargaNum } : {}), ...(b.kodBar ? { kodBar: b.kodBar } : {}) }));
    await addMany('produk', baru);
    await updateMany('produk', ubahan);
    toast(`${baru.length} produk baru ditambah${ubahan.length ? `, ${ubahan.length} dikemas kini` : ''}`);
    go('produk');
  }

  return (
    <div className="screen" style={{ paddingBottom: 24 }}>
      <Top title="Tambah banyak produk" sub="Tampal senarai, ambil gambar menu atau imbas kod bar" />

      <div className="card">
        <h2>Tampal atau taip senarai</h2>
        <span className="small">Satu produk satu baris, nama dahulu kemudian harga. Boleh salin dari WhatsApp, Notes atau Excel.</span>
        <textarea
          className="input textarea"
          value={teks}
          onChange={(e) => setTeks(e.target.value)}
          placeholder={'Nasi lemak 3.50\nKaripap 1.00\nTeh tarik RM2\nKuih seri muka 50 sen'}
          aria-label="Senarai produk"
        />
        <button className="btn primary" disabled={!teks.trim()} onClick={() => bacaTeks()}>Baca senarai</button>
      </div>

      <div className="grid2">
        <label className={`btn ghost ${ocr ? 'disabled' : ''}`} aria-disabled={Boolean(ocr)}>
          Gambar menu
          <input type="file" accept="image/*" onChange={dariGambar} disabled={Boolean(ocr)} style={{ display: 'none' }} />
        </label>
        <button className="btn ghost" onClick={() => setImbas(true)}>Imbas kod bar</button>
      </div>
      {ocr && (
        <div className="card" aria-live="polite">
          <span className="small">{ocr.mesej}</span>
          <div className="progress"><span style={{ width: `${ocr.peratus}%` }} /></div>
        </div>
      )}
      <span className="small">Gambar menu dibaca dalam telefon anda. Untuk kod bar, nombor kod sahaja dihantar ke Open Food Facts untuk mencari nama produk.</span>

      {dinilai.length > 0 && (
        <>
          <div className="between">
            <h2 className="title-xl" style={{ fontSize: 17 }}>Semak sebelum simpan</h2>
            <span className="small">{dinilai.length} baris</span>
          </div>
          <div className="list">
            {dinilai.map((b) => (
              <div key={b.key} className="import-row">
                <input type="checkbox" checked={b.pilih} onChange={(e) => ubah(b.key, { pilih: e.target.checked })} aria-label={`Pilih ${b.nama || 'baris ini'}`} />
                <input className="input" value={b.nama} onChange={(e) => ubah(b.key, { nama: e.target.value })} placeholder="Nama produk" aria-label="Nama produk" />
                <input className="input" inputMode="decimal" value={b.harga} onChange={(e) => ubah(b.key, { harga: e.target.value })} placeholder="Harga" aria-label={`Harga ${b.nama}`} />
                <div className="meta">
                  {b.status === 'baru' && <span className="tag baru">Baru</span>}
                  {b.status === 'harga' && <span className="tag harga">Tukar harga {rm(b.sedia.harga)} → {Number.isFinite(b.hargaNum) ? rm(b.hargaNum) : '?'}</span>}
                  {b.status === 'sama' && <span className="tag">Sudah ada, tiada perubahan</span>}
                  {b.status === 'kod' && <span className="tag baru">Tambah kod bar pada produk sedia ada</span>}
                  {b.pilih && !b.lengkap && <span className="tag kurang">{b.nama.trim() ? 'Isi harga' : 'Isi nama'}</span>}
                  {b.kodBar && <span className="small">Kod bar {b.kodBar}</span>}
                </div>
              </div>
            ))}
          </div>
          <div className="footer-bar">
            {kurang > 0 && <span className="small">{kurang} baris belum lengkap dan tidak akan disimpan. Isi nama dan harga, atau buang tanda.</span>}
            <button className="btn primary block" disabled={!akanSimpan.length || simpan} onClick={simpanSemua}>
              {akanSimpan.length ? `Simpan ${akanSimpan.length} produk` : 'Tiada perubahan untuk disimpan'}
            </button>
          </div>
        </>
      )}

      <Sheet open={imbas} onClose={() => setImbas(false)} title="Imbas kod bar">
        {imbas && <Pengimbas berterusan onKod={dapatKod} nota="Imbas satu demi satu. Tekan Tutup bila selesai." />}
      </Sheet>
    </div>
  );
}
