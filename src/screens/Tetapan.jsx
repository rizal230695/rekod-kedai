import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Top, Sheet, SyncBadge, download, parseMoney, toast, go } from '../components/ui.jsx';
import { useStore, tetapan, setTetapan, syncNow, backupNow, listBackups, restoreBackup, upgradeToGoogle, logout, exportCsv, reconnect } from '../lib/store.js';
import { googleConfigured, spreadsheetUrl } from '../lib/google.js';
import { naikGambarTempatan } from '../lib/gambar.js';
import { dayKey, sejakMasa, tarikhPenuh } from '../lib/format.js';
import { isiDataContoh } from '../lib/sample.js';
import Privasi from './Privasi.jsx';

export default function Tetapan() {
  const akaun = useStore((s) => s.akaun);
  const sync = useStore((s) => s.sync);
  useStore((s) => s.data.tetapan);
  const [nama, setNama] = useState(tetapan('namaKedai'));
  const [baki, setBaki] = useState(tetapan('bakiAwal'));
  const [busy, setBusy] = useState('');
  const [backups, setBackups] = useState(null);
  const [privasi, setPrivasi] = useState(false);
  const [keluar, setKeluar] = useState(false);
  const google = akaun?.mode === 'google';

  // Sambung ke Drive, kemudian naikkan gambar produk yang dibuat dalam mod demo.
  async function sambungGoogle() {
    await upgradeToGoogle();
    await naikGambarTempatan().catch(() => {});
  }

  async function run(label, fn, ok) {
    setBusy(label);
    try {
      await fn();
      if (ok) toast(ok);
    } catch (e) {
      toast(e.message || 'Ralat. Cuba lagi.');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="screen">
      <Top title="Tetapan" />

      <div className="card">
        <h2>Kedai</h2>
        <label className="field">Nama kedai<input className="input" value={nama} onChange={(e) => setNama(e.target.value)} onBlur={() => nama.trim() !== tetapan('namaKedai') && setTetapan('namaKedai', nama.trim())} /></label>
        <label className="field">
          Baki duit permulaan (RM)
          <input className="input" inputMode="decimal" value={baki} onChange={(e) => setBaki(e.target.value)} onBlur={() => { const n = parseMoney(baki || 0); if (Number.isFinite(n)) setTetapan('bakiAwal', n); }} placeholder="0.00" />
        </label>
        <span className="small">Jumlah duit perniagaan (tunai dan bank) pada hari pertama anda guna aplikasi ini. Digunakan untuk ramalan baki akhir bulan.</span>
        <a href="#/produk" className="btn ghost small">Urus senarai produk</a>
      </div>

      <div className="card">
        <h2>Simpanan data</h2>
        <SyncBadge />
        {google ? (
          <>
            <span className="small">Akaun: {akaun.email || 'Google'}. Sandaran terakhir: {sejakMasa(sync.lastBackup)}.</span>
            {sync.message && <span className="small">{sync.message}</span>}
            <div className="grid2">
              {sync.status === 'perlu-sambung'
                ? <button className="btn primary small" onClick={() => run('sambung', reconnect, 'Disambung semula')}>Sambung semula</button>
                : <button className="btn ghost small" disabled={busy} onClick={() => run('sync', syncNow, 'Sync selesai')}><Icon name="refresh" size={16} />Sync sekarang</button>}
              <a className="btn ghost small" href={spreadsheetUrl(akaun.spreadsheetId)} target="_blank" rel="noopener noreferrer"><Icon name="sheet" size={16} />Buka fail</a>
              <button className="btn ghost small" disabled={busy} onClick={() => run('backup', backupNow, 'Sandaran dibuat dalam Google Drive')}>{busy === 'backup' ? 'Sedang...' : 'Buat sandaran'}</button>
              <button className="btn ghost small" disabled={busy} onClick={() => run('list', async () => setBackups(await listBackups()))}>Pulihkan</button>
            </div>
            <span className="small">Sandaran dibuat secara automatik setiap minggu. 8 salinan terbaru disimpan dalam folder "Rekod Kedai".</span>
          </>
        ) : (
          <>
            <span className="small">Dalam mod demo, data hanya ada dalam pelayar ini. Jika telefon hilang atau data pelayar dipadam, rekod akan hilang.</span>
            <button className="btn primary block" disabled={!googleConfigured() || busy} onClick={() => run('upgrade', sambungGoogle, 'Disambung ke Google Drive')}>
              {busy === 'upgrade' ? 'Menyambung...' : 'Sambung Google Drive'}
            </button>
            {!googleConfigured() && <span className="small">Sambungan Google belum disediakan dalam versi ini.</span>}
            <button className="btn ghost small" disabled={busy} onClick={() => run('contoh', isiDataContoh, 'Data contoh 60 hari ditambah')}>Isi data contoh (untuk mencuba)</button>
          </>
        )}
      </div>

      <div className="card">
        <h2>Eksport</h2>
        <span className="small">Fail CSV boleh dibuka dengan Excel atau Google Sheets, atau diberi kepada akauntan.</span>
        <div className="grid2">
          <button className="btn ghost small" onClick={() => download(`transaksi-${dayKey(new Date())}.csv`, exportCsv('transaksi'))}>Transaksi</button>
          <button className="btn ghost small" onClick={() => download(`hutang-${dayKey(new Date())}.csv`, exportCsv('hutang'))}>Hutang</button>
        </div>
      </div>

      <div className="card">
        <button className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setPrivasi(true)}>Notis privasi</button>
        <button className="link-btn danger" style={{ alignSelf: 'flex-start' }} onClick={() => setKeluar(true)}>Log keluar</button>
        <span className="small">Rekod Kedai versi 0.1. Percuma dan sumber terbuka.</span>
      </div>

      <Sheet open={Boolean(backups)} onClose={() => setBackups(null)} title="Pulihkan sandaran">
        {backups && (backups.length ? (
          <div className="stack">
            <span className="small">Semua rekod sekarang akan digantikan dengan isi sandaran yang dipilih. Rekod selepas tarikh sandaran akan hilang.</span>
            {backups.map((b) => (
              <button key={b.id} className="btn ghost" disabled={busy} onClick={() => run('restore', async () => { await restoreBackup(b.id); setBackups(null); }, 'Data dipulihkan')}>
                {tarikhPenuh(new Date(b.createdTime))}
              </button>
            ))}
          </div>
        ) : <span className="small">Belum ada sandaran.</span>)}
      </Sheet>

      <Sheet open={keluar} onClose={() => setKeluar(false)} title="Log keluar?">
        <span style={{ fontSize: 14, lineHeight: 1.5 }}>
          {google
            ? 'Data dalam telefon ini akan dipadam. Data dalam Google Drive anda kekal selamat dan akan dimuat turun semula bila anda log masuk lagi.'
            : 'Anda dalam mod demo. Semua rekod akan dipadam terus dan tidak boleh dipulihkan.'}
        </span>
        <button className="btn danger block" onClick={async () => { if (google) await syncNow(); await logout(); go('utama'); }}>Log keluar</button>
      </Sheet>

      <Sheet open={privasi} onClose={() => setPrivasi(false)} title="Notis privasi"><Privasi /></Sheet>
    </div>
  );
}
