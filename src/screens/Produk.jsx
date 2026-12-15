import { useEffect, useState } from 'react';
import { Top, Sheet, go, parseMoney, toast } from '../components/ui.jsx';
import Pengimbas from '../components/Pengimbas.jsx';
import GambarProduk from '../components/GambarProduk.jsx';
import { letakGambar, buangGambar } from '../lib/gambar.js';
import { useStore, aktif, add, update, remove } from '../lib/store.js';
import { rm } from '../lib/format.js';

export default function Produk() {
  const semua = aktif(useStore((s) => s.data.produk)).sort((a, b) => a.nama.localeCompare(b.nama));
  const [edit, setEdit] = useState(null);
  const [cari, setCari] = useState('');
  const q = cari.trim().toLowerCase();
  const produk = q ? semua.filter((p) => p.nama.toLowerCase().includes(q) || String(p.kodBar || '').includes(q)) : semua;

  return (
    <div className="screen">
      <Top title="Senarai produk" sub="Produk yang dijual, dengan harga seunit" />
      <div className="grid2">
        <button className="btn primary" onClick={() => setEdit('baru')}>Tambah produk</button>
        <button className="btn ghost" onClick={() => go('produk-import')}>Tambah banyak</button>
      </div>
      <span className="small">"Tambah banyak" untuk tampal senarai, ambil gambar menu atau imbas kod bar. Anda juga boleh tampal senarai terus ke tab Produk dalam Google Sheets (lajur nama dan harga).</span>
      {semua.length > 8 && (
        <input className="input" type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder={`Cari antara ${semua.length} produk`} aria-label="Cari produk" />
      )}
      {!semua.length && <div className="card empty">Belum ada produk. Contoh: Nasi lemak RM 3.00, Karipap RM 1.00.</div>}
      {semua.length > 0 && !produk.length && <div className="card empty">Tiada produk sepadan dengan "{cari}".</div>}
      {produk.length > 0 && (
        <div className="list">
          {produk.map((p) => (
            <button key={p.id} className="item" style={{ background: 'none', border: 'none', borderBottom: '1px solid #EEF0EC', textAlign: 'left', width: '100%' }} onClick={() => setEdit(p)}>
              {p.gambar && <GambarProduk id={p.gambar} className="thumb" />}
              <div className="grow">
                <span className="t">{p.nama}</span>
                <span className="s">
                  {Number(p.aktif) === 0 ? 'Disembunyikan dari skrin jualan' : 'Aktif'}
                  {p.kodBar ? ' · ada kod bar' : ''}
                </span>
              </div>
              <span style={{ fontWeight: 700 }}>{rm(p.harga)}</span>
            </button>
          ))}
        </div>
      )}
      <Sheet open={Boolean(edit)} onClose={() => setEdit(null)} title={edit === 'baru' ? 'Produk baru' : 'Ubah produk'}>
        {edit && <ProdukForm key={edit === 'baru' ? 'baru' : edit.id} p={edit === 'baru' ? null : edit} semua={semua} onDone={() => setEdit(null)} />}
      </Sheet>
    </div>
  );
}

function ProdukForm({ p, semua, onDone }) {
  const [nama, setNama] = useState(p?.nama || '');
  const [harga, setHarga] = useState(p ? String(p.harga) : '');
  const [kodBar, setKodBar] = useState(p?.kodBar || '');
  const [aktifP, setAktif] = useState(p ? Number(p.aktif) !== 0 : true);
  const [imbas, setImbas] = useState(false);
  const [cadangan, setCadangan] = useState('');
  const [fail, setFail] = useState(null); // gambar baharu yang dipilih, belum disimpan
  const [buang, setBuang] = useState(false);
  const [preview, setPreview] = useState('');
  const [simpan2, setSimpan2] = useState(false);
  useEffect(() => {
    if (!fail) return setPreview('');
    const u = URL.createObjectURL(fail);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [fail]);
  const adaGambar = Boolean(fail) || (Boolean(p?.gambar) && !buang);
  const h = parseMoney(harga);
  const valid = nama.trim() && h >= 0 && harga !== '';
  const kodSama = kodBar && semua.find((x) => x.kodBar === kodBar.trim() && x.id !== p?.id);

  async function dapatKod(kod) {
    setKodBar(kod);
    setImbas(false);
    if (nama.trim()) return;
    setCadangan('Mencari nama produk...');
    const { cariNamaProduk } = await import('../lib/kodbar.js');
    const n = await cariNamaProduk(kod);
    if (n) {
      setNama((lama) => lama || n);
      setCadangan('Nama dicadangkan oleh Open Food Facts. Sila semak dan betulkan jika perlu.');
    } else {
      setCadangan('Nama tidak dijumpai. Sila taip nama produk.');
    }
  }

  async function simpan() {
    if (!valid || simpan2) return;
    setSimpan2(true);
    const fields = { nama: nama.trim(), harga: h, aktif: aktifP ? 1 : 0, kodBar: kodBar.trim() };
    let id = p?.id;
    if (p) await update('produk', p.id, fields);
    else id = (await add('produk', fields)).id;
    try {
      if (fail) await letakGambar(id, fail);
      else if (buang) await buangGambar(id);
      toast('Produk disimpan');
    } catch {
      toast('Produk disimpan, tetapi gambar gagal disimpan. Semak internet dan cuba lagi.');
    }
    onDone();
  }

  return (
    <div className="stack" style={{ gap: 14 }}>
      <label className="field">Nama produk<input className="input" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Contoh: Nasi lemak" /></label>
      {cadangan && <span className="small">{cadangan}</span>}
      <label className="field">Harga seunit (RM)<input className="input" inputMode="decimal" value={harga} onChange={(e) => setHarga(e.target.value)} placeholder="0.00" /></label>
      <div className="stack" style={{ gap: 6 }}>
        <label className="field">
          Kod bar (pilihan, untuk barang berbungkus)
          <input className="input" inputMode="numeric" value={kodBar} onChange={(e) => setKodBar(e.target.value)} placeholder="Imbas atau taip nombor kod bar" />
        </label>
        {!imbas && <button className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={() => setImbas(true)}>Imbas kod bar</button>}
        {imbas && <Pengimbas onKod={dapatKod} />}
        {kodSama && <span className="small" style={{ color: 'var(--orange)' }}>Kod bar ini sudah digunakan untuk {kodSama.nama}.</span>}
      </div>
      <div className="stack" style={{ gap: 8 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>Gambar (pilihan)</span>
        <div className="row" style={{ gap: 12, alignItems: 'center' }}>
          {preview ? (
            <img src={preview} alt="" className="gambar-besar" />
          ) : adaGambar ? (
            <GambarProduk id={p.gambar} className="gambar-besar" />
          ) : (
            <span className="gambar-besar gambar-kosong" style={{ display: 'grid', placeItems: 'center', fontSize: 12, color: 'var(--muted)' }}>Tiada gambar</span>
          )}
          <div className="stack" style={{ gap: 6, alignItems: 'flex-start' }}>
            <label className="btn ghost small">
              {adaGambar ? 'Tukar gambar' : 'Pilih atau ambil gambar'}
              <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { setFail(f); setBuang(false); } }} />
            </label>
            {adaGambar && <button className="link-btn danger" onClick={() => { setFail(null); setBuang(true); }}>Buang gambar</button>}
          </div>
        </div>
        <span className="small">Gambar dipaparkan pada butang di skrin jualan. Ia disimpan dalam folder Rekod Kedai di Google Drive anda.</span>
      </div>
      {p && (
        <label className="row" style={{ fontSize: 14 }}>
          <input type="checkbox" checked={aktifP} onChange={(e) => setAktif(e.target.checked)} style={{ width: 22, height: 22 }} />
          Tunjuk dalam skrin jualan
        </label>
      )}
      <span className="small">Menukar harga tidak mengubah jualan yang sudah direkod.</span>
      <button className="btn primary block" disabled={!valid || simpan2} onClick={simpan}>{simpan2 ? 'Menyimpan...' : 'Simpan'}</button>
      {p && <button className="link-btn danger" onClick={async () => { await remove('produk', p.id); toast('Produk dipadam'); onDone(); }}>Padam produk</button>}
    </div>
  );
}
