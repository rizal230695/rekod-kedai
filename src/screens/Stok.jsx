import { useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Nav, Sheet, parseMoney, toast } from '../components/ui.jsx';
import { useStore, aktif, add, update, remove, addStokMovement } from '../lib/store.js';
import { stockOutlook } from '../lib/forecast.js';
import { bilaLagi } from '../lib/format.js';

export default function Stok() {
  const data = useStore((s) => s.data);
  const [filter, setFilter] = useState('semua');
  const [edit, setEdit] = useState(null); // null | 'baru' | item
  const today = new Date();

  const items = useMemo(() => {
    const mv = aktif(data.pergerakanStok);
    return aktif(data.stok)
      .map((s) => {
        const o = stockOutlook(mv.filter((m) => m.stokId === s.id), today);
        const paras = Number(s.parasRendah) || 0;
        const low = o.baki <= paras || (o.hariLagi !== null && o.hariLagi <= 7);
        return { s, o, low };
      })
      .sort((a, b) => Number(b.low) - Number(a.low) || a.s.nama.localeCompare(b.s.nama));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const shown = filter === 'rendah' ? items.filter((x) => x.low) : items;
  const lowCount = items.filter((x) => x.low).length;

  return (
    <div className="screen with-nav">
      <div className="between">
        <h1 className="title-xl">Stok</h1>
        <button className="btn primary small" onClick={() => setEdit('baru')}><Icon name="plus" size={16} stroke={2.6} color="#fff" />Tambah item</button>
      </div>
      {items.length > 0 && (
        <div className="pills">
          <button className={`pill ${filter === 'semua' ? 'on' : ''}`} onClick={() => setFilter('semua')}>Semua ({items.length})</button>
          <button className={`pill ${filter === 'rendah' ? 'on' : ''}`} onClick={() => setFilter('rendah')}>Stok rendah ({lowCount})</button>
        </div>
      )}
      {!items.length && <div className="card empty">Belum ada item stok. Tambah bahan mentah atau barang jualan untuk pantau baki dan dapatkan amaran sebelum habis.</div>}

      {shown.map(({ s, o, low }) => {
        const max = Math.max(o.baki, (Number(s.parasRendah) || 1) * 4, 1);
        const note = o.baki <= 0 ? 'Sudah habis'
          : o.habisPada ? `Dijangka habis ${bilaLagi(o.habisPada, today)}`
          : low ? 'Stok rendah' : 'Belum cukup data untuk jangkaan';
        return (
          <div key={s.id} className="card" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: '12px 14px' }}>
            <button onClick={() => setEdit(s)} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, background: 'none', border: 'none', padding: 0, textAlign: 'left' }}>
              <span className="between" style={{ width: '100%' }}>
                <span style={{ fontSize: 15, fontWeight: 600 }}>{s.nama}</span>
                <span style={{ fontSize: 14, fontWeight: 700 }}>{o.baki} {s.unit}</span>
              </span>
              <span className={`bar ${low ? 'orange' : ''}`} style={{ width: '100%' }}><span style={{ width: `${Math.max(3, Math.min(100, (o.baki / max) * 100))}%` }} /></span>
              <span style={{ fontSize: 12, fontWeight: low ? 600 : 400, color: low ? 'var(--orange)' : 'var(--muted)' }}>{note}</span>
            </button>
            <div className="row" style={{ gap: 6 }}>
              <button className="icon-btn" style={{ borderRadius: 12 }} aria-label={`Guna satu ${s.unit} ${s.nama}`} onClick={() => addStokMovement(s.id, -1, 'Guna')}><Icon name="minus" size={18} /></button>
              <button className="icon-btn" style={{ borderRadius: 12 }} aria-label={`Tambah satu ${s.unit} ${s.nama}`} onClick={() => addStokMovement(s.id, 1, 'Tambah')}><Icon name="plus" size={18} /></button>
            </div>
          </div>
        );
      })}

      <StokSheet item={edit} onClose={() => setEdit(null)} baki={edit && edit !== 'baru' ? items.find((x) => x.s.id === edit.id)?.o.baki : 0} />
      <Nav current="stok" />
    </div>
  );
}

function StokSheet({ item, onClose, baki }) {
  const isNew = item === 'baru';
  const open = Boolean(item);
  const key = isNew ? 'baru' : item?.id;
  return (
    <Sheet open={open} onClose={onClose} title={isNew ? 'Item stok baru' : item?.nama || ''}>
      {open && <StokForm key={key} item={isNew ? null : item} baki={baki} onDone={onClose} />}
    </Sheet>
  );
}

function StokForm({ item, baki, onDone }) {
  const [nama, setNama] = useState(item?.nama || '');
  const [unit, setUnit] = useState(item?.unit || 'unit');
  const [awal, setAwal] = useState('');
  const [paras, setParas] = useState(item ? String(item.parasRendah || '') : '');
  const [ubah, setUbah] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);

  async function simpanBaru() {
    if (!nama.trim()) return;
    const rec = await add('stok', { nama: nama.trim(), unit: unit.trim() || 'unit', parasRendah: parseMoney(paras) || 0 });
    const a = parseMoney(awal);
    if (a > 0) await addStokMovement(rec.id, a, 'Stok awal');
    toast('Item stok ditambah');
    onDone();
  }

  async function simpanUbah() {
    await update('stok', item.id, { nama: nama.trim() || item.nama, unit: unit.trim() || 'unit', parasRendah: parseMoney(paras) || 0 });
    toast('Disimpan');
    onDone();
  }

  async function gerak(sign) {
    const n = parseMoney(ubah);
    if (!(n > 0)) return;
    await addStokMovement(item.id, sign * n, sign > 0 ? 'Tambah stok' : 'Guna');
    setUbah('');
    toast(sign > 0 ? `Tambah ${n} ${item.unit}` : `Tolak ${n} ${item.unit}`);
  }

  return (
    <div className="stack" style={{ gap: 14 }}>
      {item && (
        <div className="card">
          <div className="between"><span className="sub">Baki sekarang</span><span className="money" style={{ fontSize: 22 }}>{baki} {item.unit}</span></div>
          <label className="field">
            Kuantiti
            <input className="input" inputMode="decimal" value={ubah} onChange={(e) => setUbah(e.target.value)} placeholder="Contoh: 10" />
          </label>
          <div className="grid2">
            <button className="btn ghost small" onClick={() => gerak(-1)}>Tolak (guna)</button>
            <button className="btn primary small" onClick={() => gerak(1)}>Tambah (beli)</button>
          </div>
        </div>
      )}
      <label className="field">Nama item<input className="input" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Contoh: Tepung gandum" /></label>
      <div className="grid2">
        <label className="field">Unit<input className="input" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="kg, kotak, ikat" /></label>
        <label className="field">Paras rendah<input className="input" inputMode="decimal" value={paras} onChange={(e) => setParas(e.target.value)} placeholder="Contoh: 5" /></label>
      </div>
      {!item && <label className="field">Baki sekarang<input className="input" inputMode="decimal" value={awal} onChange={(e) => setAwal(e.target.value)} placeholder="Contoh: 20" /></label>}
      <span className="small">Amaran dipaparkan bila baki sama atau kurang daripada paras rendah, atau bila stok dijangka habis dalam 7 hari.</span>
      <button className="btn primary block" disabled={!nama.trim()} onClick={item ? simpanUbah : simpanBaru}>{item ? 'Simpan perubahan' : 'Tambah item'}</button>
      {item && (confirmDel ? (
        <div className="between">
          <span className="small">Padam item ini?</span>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn ghost small" onClick={() => setConfirmDel(false)}>Batal</button>
            <button className="btn danger small" onClick={async () => { await remove('stok', item.id); toast('Item dipadam'); onDone(); }}>Padam</button>
          </div>
        </div>
      ) : (
        <button className="link-btn danger" onClick={() => setConfirmDel(true)}>Padam item</button>
      ))}
    </div>
  );
}
