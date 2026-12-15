import { useState } from 'react';
import { Top, Sheet, go, parseMoney, toast } from '../components/ui.jsx';
import Pengimbas from '../components/Pengimbas.jsx';
import GambarProduk from '../components/GambarProduk.jsx';
import { useStore, aktif, add } from '../lib/store.js';
import { CARA_BAYAR, KATEGORI_BELANJA } from '../lib/schema.js';
import { rm, toLocalString } from '../lib/format.js';

export default function Rekod({ params }) {
  const [mode, setMode] = useState(params.mode === 'belanja' ? 'belanja' : 'jualan');
  return (
    <div className="screen" style={{ paddingBottom: 24 }}>
      <Top title="Rekod baru" />
      <div className="grid2" style={{ gap: 6 }}>
        <button className={`tab ${mode === 'jualan' ? 'on-teal' : ''}`} aria-pressed={mode === 'jualan'} onClick={() => setMode('jualan')}>Jualan (duit masuk)</button>
        <button className={`tab ${mode === 'belanja' ? 'on-orange' : ''}`} aria-pressed={mode === 'belanja'} onClick={() => setMode('belanja')}>Belanja (duit keluar)</button>
      </div>
      {mode === 'jualan' ? <Jualan /> : <Belanja />}
    </div>
  );
}

function TarikhLain({ value, onChange }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return <button className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(true)}>Rekod untuk tarikh lain</button>;
  }
  return (
    <label className="field">
      Tarikh dan masa
      <input className="input" type="datetime-local" value={value} onChange={(e) => onChange(e.target.value)} max={toLocalString(new Date())} />
    </label>
  );
}

function Jualan() {
  const produk = aktif(useStore((s) => s.data.produk)).filter((p) => Number(p.aktif) !== 0);
  const [qty, setQty] = useState({});
  const [lain, setLain] = useState('');
  const [cara, setCara] = useState('tunai');
  const [tarikh, setTarikh] = useState(toLocalString(new Date()));
  const [saving, setSaving] = useState(false);
  const [cari, setCari] = useState('');
  const [imbas, setImbas] = useState(false);
  const adaKod = produk.some((p) => p.kodBar);
  const q = cari.trim().toLowerCase();
  const ditunjuk = q ? produk.filter((p) => p.nama.toLowerCase().includes(q)) : produk;

  // Setiap imbasan menambah satu unit produk yang sepadan.
  function dapatKod(kod) {
    const p = produk.find((x) => x.kodBar === kod);
    if (!p) return toast(`Kod bar ${kod} tiada dalam senarai produk`);
    setQty((lama) => ({ ...lama, [p.id]: (lama[p.id] || 0) + 1 }));
    toast(`${p.nama} +1`);
  }

  const items = produk.filter((p) => qty[p.id] > 0).map((p) => ({ produkId: p.id, nama: p.nama, qty: qty[p.id], harga: Number(p.harga) }));
  const lainAmt = lain ? parseMoney(lain) : 0;
  const total = items.reduce((s, i) => s + i.qty * i.harga, 0) + (Number.isFinite(lainAmt) ? lainAmt : 0);
  const count = items.reduce((s, i) => s + i.qty, 0);
  const valid = total > 0 && Number.isFinite(lainAmt) && lainAmt >= 0;

  async function simpan() {
    if (!valid || saving) return;
    setSaving(true);
    const butiran = [...items];
    if (lainAmt > 0) butiran.push({ produkId: '', nama: 'Jualan lain', qty: 1, harga: lainAmt });
    await add('transaksi', {
      jenis: 'masuk',
      tarikh,
      jumlah: Math.round(total * 100) / 100,
      kategori: 'jualan',
      cara,
      nota: '',
      butiran: JSON.stringify(butiran)
    });
    toast(`Jualan ${rm(total)} disimpan`);
    go('utama');
  }

  return (
    <>
      {produk.length ? (
        <>
          <span className="sub">Tekan produk untuk tambah. Tekan lagi untuk tambah kuantiti.</span>
          {(produk.length > 9 || adaKod) && (
            <div className="row" style={{ gap: 8 }}>
              {produk.length > 9 && (
                <input className="input" type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari produk" aria-label="Cari produk" style={{ flex: 1 }} />
              )}
              {adaKod && <button className="btn ghost" onClick={() => setImbas(true)}>Imbas</button>}
            </div>
          )}
          {q && !ditunjuk.length && <span className="small">Tiada produk sepadan dengan "{cari}".</span>}
          <div className="grid3">
            {ditunjuk.map((p) => {
              const q = qty[p.id] || 0;
              return (
                <button key={p.id} className={`product ${q ? 'on' : ''}`} onClick={() => setQty({ ...qty, [p.id]: q + 1 })} aria-label={`${p.nama}, ${rm(p.harga)}${q ? `, ${q} dipilih` : ''}`}>
                  {p.gambar && <GambarProduk id={p.gambar} className="product-img" />}
                  <span className="n">{p.nama}</span>
                  <span className="p">{rm(p.harga)}</span>
                  <span className="q">{q ? `x ${q}` : ''}</span>
                </button>
              );
            })}
          </div>
          {count > 0 && (
            <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
              {items.map((i) => (
                <button key={i.produkId} className="pill" onClick={() => setQty({ ...qty, [i.produkId]: qty[i.produkId] - 1 })} aria-label={`Kurangkan ${i.nama}`}>
                  {i.nama} x {i.qty} <span aria-hidden="true">−</span>
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="card">
          <span style={{ fontSize: 14 }}>Belum ada senarai produk. Tambah produk supaya jualan boleh direkod dengan sekali tekan.</span>
          <a href="#/produk" className="btn ghost small">Tambah produk</a>
        </div>
      )}

      <label className="field">
        {produk.length ? 'Jumlah lain (RM, pilihan)' : 'Jumlah jualan (RM)'}
        <input className="input" inputMode="decimal" value={lain} onChange={(e) => setLain(e.target.value)} placeholder="0.00" />
      </label>

      <div className="stack">
        <span style={{ fontSize: 14, fontWeight: 600 }}>Cara bayar</span>
        <div className="pills">
          {CARA_BAYAR.map((c) => (
            <button key={c.id} className={`pill ${cara === c.id ? 'on-teal' : ''}`} aria-pressed={cara === c.id} onClick={() => setCara(c.id)}>{c.label}</button>
          ))}
        </div>
      </div>

      <TarikhLain value={tarikh} onChange={setTarikh} />

      <Sheet open={imbas} onClose={() => setImbas(false)} title="Imbas barang yang dijual">
        {imbas && <Pengimbas berterusan onKod={dapatKod} nota="Setiap imbasan menambah satu unit. Tekan Tutup bila selesai." />}
      </Sheet>

      <div className="footer-bar">
        <div className="between">
          <span className="sub">{count} item</span>
          <span className="money" style={{ fontSize: 26 }}>{rm(total)}</span>
        </div>
        <button className="btn primary block" disabled={!valid || saving} onClick={simpan}>Simpan jualan</button>
      </div>
    </>
  );
}

function Belanja() {
  const [jumlah, setJumlah] = useState('');
  const [kategori, setKategori] = useState('bahan');
  const [cara, setCara] = useState('tunai');
  const [nota, setNota] = useState('');
  const [tarikh, setTarikh] = useState(toLocalString(new Date()));
  const [saving, setSaving] = useState(false);
  const amt = parseMoney(jumlah);
  const valid = Number.isFinite(amt) && amt > 0;

  async function simpan() {
    if (!valid || saving) return;
    setSaving(true);
    await add('transaksi', { jenis: 'keluar', tarikh, jumlah: amt, kategori, cara, nota: nota.trim(), butiran: '' });
    toast(`Belanja ${rm(amt)} disimpan`);
    go('utama');
  }

  return (
    <>
      <label className="field">
        Jumlah (RM)
        <input className="input big" inputMode="decimal" value={jumlah} onChange={(e) => setJumlah(e.target.value)} placeholder="0.00" autoFocus />
      </label>
      <div className="stack">
        <span style={{ fontSize: 14, fontWeight: 600 }}>Kategori</span>
        <div className="grid3" style={{ gap: 8 }}>
          {KATEGORI_BELANJA.map((k) => (
            <button key={k.id} className={`pill ${kategori === k.id ? 'on-orange' : ''}`} style={{ padding: '0 6px', fontSize: 13 }} aria-pressed={kategori === k.id} onClick={() => setKategori(k.id)}>{k.label}</button>
          ))}
        </div>
      </div>
      <div className="stack">
        <span style={{ fontSize: 14, fontWeight: 600 }}>Cara bayar</span>
        <div className="pills">
          {CARA_BAYAR.map((c) => (
            <button key={c.id} className={`pill ${cara === c.id ? 'on-orange' : ''}`} aria-pressed={cara === c.id} onClick={() => setCara(c.id)}>{c.label}</button>
          ))}
        </div>
      </div>
      <label className="field">
        Nota (pilihan)
        <input className="input" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Contoh: Beli santan dan gula" />
      </label>
      <TarikhLain value={tarikh} onChange={setTarikh} />
      <div className="footer-bar">
        <button className="btn danger block" disabled={!valid || saving} onClick={simpan}>Simpan belanja</button>
      </div>
    </>
  );
}
