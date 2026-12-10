import { useState } from 'react';
import { Top, Sheet, parseMoney, toast } from '../components/ui.jsx';
import { useStore, aktif, add, update, remove } from '../lib/store.js';
import { rm } from '../lib/format.js';

export default function Produk() {
  const produk = aktif(useStore((s) => s.data.produk)).sort((a, b) => a.nama.localeCompare(b.nama));
  const [edit, setEdit] = useState(null);

  return (
    <div className="screen">
      <Top title="Senarai produk" sub="Produk yang dijual, dengan harga seunit" />
      <button className="btn primary" onClick={() => setEdit('baru')}>Tambah produk</button>
      {!produk.length && <div className="card empty">Belum ada produk. Contoh: Nasi lemak RM 3.00, Karipap RM 1.00.</div>}
      {produk.length > 0 && (
        <div className="list">
          {produk.map((p) => (
            <button key={p.id} className="item" style={{ background: 'none', border: 'none', borderBottom: '1px solid #EEF0EC', textAlign: 'left', width: '100%' }} onClick={() => setEdit(p)}>
              <div className="grow">
                <span className="t">{p.nama}</span>
                <span className="s">{Number(p.aktif) === 0 ? 'Disembunyikan dari skrin jualan' : 'Aktif'}</span>
              </div>
              <span style={{ fontWeight: 700 }}>{rm(p.harga)}</span>
            </button>
          ))}
        </div>
      )}
      <Sheet open={Boolean(edit)} onClose={() => setEdit(null)} title={edit === 'baru' ? 'Produk baru' : 'Ubah produk'}>
        {edit && <ProdukForm key={edit === 'baru' ? 'baru' : edit.id} p={edit === 'baru' ? null : edit} onDone={() => setEdit(null)} />}
      </Sheet>
    </div>
  );
}

function ProdukForm({ p, onDone }) {
  const [nama, setNama] = useState(p?.nama || '');
  const [harga, setHarga] = useState(p ? String(p.harga) : '');
  const [aktifP, setAktif] = useState(p ? Number(p.aktif) !== 0 : true);
  const h = parseMoney(harga);
  const valid = nama.trim() && h >= 0 && harga !== '';

  async function simpan() {
    if (!valid) return;
    const fields = { nama: nama.trim(), harga: h, aktif: aktifP ? 1 : 0 };
    if (p) await update('produk', p.id, fields);
    else await add('produk', fields);
    toast('Produk disimpan');
    onDone();
  }

  return (
    <div className="stack" style={{ gap: 14 }}>
      <label className="field">Nama produk<input className="input" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Contoh: Nasi lemak" /></label>
      <label className="field">Harga seunit (RM)<input className="input" inputMode="decimal" value={harga} onChange={(e) => setHarga(e.target.value)} placeholder="0.00" /></label>
      {p && (
        <label className="row" style={{ fontSize: 14 }}>
          <input type="checkbox" checked={aktifP} onChange={(e) => setAktif(e.target.checked)} style={{ width: 22, height: 22 }} />
          Tunjuk dalam skrin jualan
        </label>
      )}
      <span className="small">Menukar harga tidak mengubah jualan yang sudah direkod.</span>
      <button className="btn primary block" disabled={!valid} onClick={simpan}>Simpan</button>
      {p && <button className="link-btn danger" onClick={async () => { await remove('produk', p.id); toast('Produk dipadam'); onDone(); }}>Padam produk</button>}
    </div>
  );
}
