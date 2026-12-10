import { useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Nav, Sheet, parseMoney, toast } from '../components/ui.jsx';
import { useStore, aktif, add, update, remove, tetapan } from '../lib/store.js';
import { dayKey, daysBetween, parseDay, rm, tarikhPendek, telefonWa, toLocalString } from '../lib/format.js';

export default function Hutang() {
  const all = useStore((s) => s.data.hutang);
  const [arah, setArah] = useState('mereka');
  const [tambah, setTambah] = useState(false);
  const [bayar, setBayar] = useState(null);
  const today = new Date();

  const { rows, total, paid } = useMemo(() => {
    const list = aktif(all).filter((h) => h.arah === arah);
    const open = list.filter((h) => !Number(h.dibayar)).sort((a, b) => String(a.tarikhJanji || '9').localeCompare(String(b.tarikhJanji || '9')));
    const paid = list.filter((h) => Number(h.dibayar)).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 10);
    return { rows: open, paid, total: open.reduce((s, h) => s + Number(h.jumlah || 0), 0) };
  }, [all, arah]);

  const mereka = arah === 'mereka';

  return (
    <div className="screen with-nav">
      <div className="between">
        <h1 className="title-xl">Hutang</h1>
        <button className="btn primary small" onClick={() => setTambah(true)}><Icon name="plus" size={16} stroke={2.6} color="#fff" />Tambah</button>
      </div>
      <div className="grid2" style={{ gap: 6 }}>
        <button className={`tab ${mereka ? 'on' : ''}`} aria-pressed={mereka} onClick={() => setArah('mereka')}>Orang berhutang</button>
        <button className={`tab ${!mereka ? 'on' : ''}`} aria-pressed={!mereka} onClick={() => setArah('saya')}>Saya berhutang</button>
      </div>

      <div style={{ borderRadius: 18, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 2, background: mereka ? 'var(--teal-soft)' : 'var(--orange-soft)' }}>
        <span className="sub" style={{ color: '#4A524E' }}>{mereka ? 'Jumlah belum dikutip' : 'Jumlah belum dibayar'}</span>
        <span className="money" style={{ fontSize: 28 }}>{rm(total)}</span>
      </div>

      {!rows.length && <div className="card empty">{mereka ? 'Tiada pelanggan yang berhutang.' : 'Tiada hutang yang perlu dibayar.'}</div>}

      {rows.map((h) => {
        const lewat = h.tarikhJanji ? daysBetween(parseDay(h.tarikhJanji), today) : 0;
        const dueText = !h.tarikhJanji ? 'Tiada tarikh' : lewat > 0 ? `Lewat ${lewat} hari (${mereka ? 'janji bayar' : 'perlu bayar'} ${tarikhPendek(h.tarikhJanji)})` : `${mereka ? 'Janji bayar' : 'Perlu bayar'} ${tarikhPendek(h.tarikhJanji)}`;
        const wa = telefonWa(h.telefon);
        const msg = `Assalamualaikum ${h.nama}. Peringatan mesra dari ${tetapan('namaKedai', 'kedai kami')}: baki hutang ${rm(h.jumlah)}${h.tarikhJanji ? `, janji bayar ${tarikhPendek(h.tarikhJanji)}` : ''}. Terima kasih.`;
        return (
          <div key={h.id} className="card" style={{ gap: 10 }}>
            <div className="between" style={{ alignItems: 'flex-start' }}>
              <div className="stack" style={{ gap: 4 }}>
                <span style={{ fontSize: 15, fontWeight: 600 }}>{h.nama}</span>
                <span style={{ fontSize: 12, fontWeight: lewat > 0 ? 700 : 400, color: lewat > 0 ? 'var(--orange)' : 'var(--muted)' }}>{dueText}</span>
                {h.nota && <span className="small">{h.nota}</span>}
              </div>
              <span style={{ fontSize: 16, fontWeight: 700 }}>{rm(h.jumlah)}</span>
            </div>
            <div className="grid2" style={{ gap: 8 }}>
              {mereka && wa ? (
                <a className="btn ghost small" href={`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer"><Icon name="chat" size={16} />Ingatkan</a>
              ) : (
                <button className="btn ghost small" onClick={() => setBayar({ ...h, padam: true })}>Ubah / padam</button>
              )}
              <button className="btn small" style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }} onClick={() => setBayar(h)}>Tanda dibayar</button>
            </div>
          </div>
        );
      })}

      {paid.length > 0 && (
        <details>
          <summary style={{ fontSize: 14, fontWeight: 600, padding: '10px 0', cursor: 'pointer' }}>Sudah dibayar ({paid.length} terkini)</summary>
          <div className="list">
            {paid.map((h) => (
              <div key={h.id} className="item">
                <div className="grow"><span className="t">{h.nama}</span><span className="s">Sudah dibayar</span></div>
                <span style={{ fontWeight: 700, color: '#8A918D', textDecoration: 'line-through' }}>{rm(h.jumlah)}</span>
              </div>
            ))}
          </div>
        </details>
      )}

      <Sheet open={tambah} onClose={() => setTambah(false)} title={mereka ? 'Pelanggan berhutang' : 'Hutang saya'}>
        {tambah && <TambahForm arah={arah} onDone={() => setTambah(false)} />}
      </Sheet>
      <Sheet open={Boolean(bayar)} onClose={() => setBayar(null)} title={bayar?.padam ? bayar?.nama || '' : 'Tanda dibayar'}>
        {bayar && (bayar.padam ? <UbahForm h={bayar} onDone={() => setBayar(null)} /> : <BayarForm h={bayar} onDone={() => setBayar(null)} />)}
      </Sheet>
      <Nav current="hutang" />
    </div>
  );
}

function TambahForm({ arah, onDone }) {
  const [nama, setNama] = useState('');
  const [telefon, setTelefon] = useState('');
  const [jumlah, setJumlah] = useState('');
  const [janji, setJanji] = useState('');
  const [nota, setNota] = useState('');
  const amt = parseMoney(jumlah);
  const valid = nama.trim() && amt > 0;
  const mereka = arah === 'mereka';

  async function simpan() {
    if (!valid) return;
    await add('hutang', { arah, nama: nama.trim(), telefon: telefon.trim(), jumlah: amt, tarikhJanji: janji, dibayar: 0, nota: nota.trim() });
    toast('Hutang direkod');
    onDone();
  }

  return (
    <div className="stack" style={{ gap: 14 }}>
      <label className="field">{mereka ? 'Nama pelanggan' : 'Nama pembekal atau orang'}<input className="input" value={nama} onChange={(e) => setNama(e.target.value)} /></label>
      <label className="field">Jumlah (RM)<input className="input" inputMode="decimal" value={jumlah} onChange={(e) => setJumlah(e.target.value)} placeholder="0.00" /></label>
      <label className="field">{mereka ? 'Tarikh janji bayar' : 'Tarikh perlu bayar'}<input className="input" type="date" value={janji} min={dayKey(new Date())} onChange={(e) => setJanji(e.target.value)} /></label>
      {mereka && <label className="field">No. telefon (pilihan, untuk peringatan WhatsApp)<input className="input" type="tel" inputMode="tel" value={telefon} onChange={(e) => setTelefon(e.target.value)} placeholder="012-345 6789" /></label>}
      <label className="field">Nota (pilihan)<input className="input" value={nota} onChange={(e) => setNota(e.target.value)} /></label>
      <button className="btn primary block" disabled={!valid} onClick={simpan}>Simpan</button>
    </div>
  );
}

function BayarForm({ h, onDone }) {
  const mereka = h.arah === 'mereka';
  const [rekod, setRekod] = useState(true);
  async function sah() {
    await update('hutang', h.id, { dibayar: 1 });
    if (rekod) {
      await add('transaksi', {
        jenis: mereka ? 'masuk' : 'keluar',
        tarikh: toLocalString(new Date()),
        jumlah: Number(h.jumlah),
        kategori: mereka ? 'jualan' : 'lain',
        cara: 'tunai',
        nota: mereka ? `Bayaran hutang ${h.nama}` : `Bayar hutang ${h.nama}`,
        butiran: ''
      });
    }
    toast('Ditanda sebagai dibayar');
    onDone();
  }
  return (
    <div className="stack" style={{ gap: 14 }}>
      <span style={{ fontSize: 15 }}>{h.nama}: <strong>{rm(h.jumlah)}</strong></span>
      <label className="row" style={{ fontSize: 14, alignItems: 'flex-start' }}>
        <input type="checkbox" checked={rekod} onChange={(e) => setRekod(e.target.checked)} style={{ width: 22, height: 22, marginTop: 0 }} />
        <span>Rekod juga sebagai {mereka ? 'duit masuk (jualan)' : 'duit keluar'} hari ini. Biarkan bertanda jika jualan asal belum direkod.</span>
      </label>
      <button className="btn primary block" onClick={sah}>Sahkan dibayar</button>
    </div>
  );
}

function UbahForm({ h, onDone }) {
  const [jumlah, setJumlah] = useState(String(h.jumlah));
  const [janji, setJanji] = useState(h.tarikhJanji || '');
  const [confirm, setConfirm] = useState(false);
  const amt = parseMoney(jumlah);
  return (
    <div className="stack" style={{ gap: 14 }}>
      <label className="field">Baki hutang (RM)<input className="input" inputMode="decimal" value={jumlah} onChange={(e) => setJumlah(e.target.value)} /></label>
      <label className="field">Tarikh perlu bayar<input className="input" type="date" value={janji} onChange={(e) => setJanji(e.target.value)} /></label>
      <button className="btn primary block" disabled={!(amt > 0)} onClick={async () => { await update('hutang', h.id, { jumlah: amt, tarikhJanji: janji }); toast('Disimpan'); onDone(); }}>Simpan</button>
      {confirm ? (
        <div className="between">
          <span className="small">Padam rekod hutang ini?</span>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn ghost small" onClick={() => setConfirm(false)}>Batal</button>
            <button className="btn danger small" onClick={async () => { await remove('hutang', h.id); toast('Dipadam'); onDone(); }}>Padam</button>
          </div>
        </div>
      ) : <button className="link-btn danger" onClick={() => setConfirm(true)}>Padam rekod</button>}
    </div>
  );
}
