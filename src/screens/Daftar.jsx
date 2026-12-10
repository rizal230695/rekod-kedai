import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Sheet } from '../components/ui.jsx';
import { setupDemo, setupGoogle } from '../lib/store.js';
import { googleConfigured } from '../lib/google.js';
import Privasi from './Privasi.jsx';

export default function Daftar() {
  const [nama, setNama] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [privasi, setPrivasi] = useState(false);
  const canGoogle = googleConfigured();

  async function google() {
    setErr('');
    setBusy(true);
    try {
      await setupGoogle(nama.trim());
    } catch (e) {
      setErr(e.message || 'Tidak dapat sambung ke Google. Cuba lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen" style={{ paddingTop: 40, gap: 24 }}>
      <div className="stack" style={{ gap: 14 }}>
        <div style={{ width: 64, height: 64, borderRadius: 18, background: 'var(--teal)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="shop" size={34} color="#fff" />
        </div>
        <h1 className="title-xl" style={{ fontSize: 28, lineHeight: 1.2 }}>Urus kedai anda dengan mudah</h1>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: '#4A524E' }}>
          Rekod jualan dan belanja, tahu untung rugi setiap hari. Percuma sepenuhnya.
        </p>
      </div>

      <div className="card" style={{ gap: 14 }}>
        <h2 style={{ fontSize: 15 }}>Data anda, milik anda</h2>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <Icon name="cloud" color="var(--teal)" />
          <span style={{ fontSize: 14, lineHeight: 1.45, color: 'var(--ink-2)' }}>Semua rekod disimpan dalam Google Drive anda sendiri, bukan di server kami.</span>
        </div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <Icon name="lock" color="var(--teal)" />
          <span style={{ fontSize: 14, lineHeight: 1.45, color: 'var(--ink-2)' }}>Aplikasi hanya boleh buka fail yang ia cipta. Fail lain dalam Drive anda tidak disentuh.</span>
        </div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <Icon name="check" color="var(--teal)" />
          <span style={{ fontSize: 14, lineHeight: 1.45, color: 'var(--ink-2)' }}>Perlukan internet. Setiap rekod terus disimpan ke Google Drive supaya tidak hilang.</span>
        </div>
      </div>

      <label className="field">
        Nama kedai
        <input className="input" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Contoh: Kedai Kuih Mak Teh" autoComplete="organization" />
      </label>

      <div className="stack" style={{ gap: 12, marginTop: 'auto' }}>
        {err && <div className="alert" role="alert"><Icon name="warn" color="var(--orange)" /><span style={{ fontSize: 14 }}>{err}</span></div>}
        <button className="btn primary block" onClick={google} disabled={busy || !canGoogle}>
          {busy ? 'Menyambung...' : 'Sambung dengan akaun Google'}
        </button>
        {!canGoogle && (
          <p className="small" style={{ margin: 0, textAlign: 'center' }}>
            Sambungan Google belum disediakan dalam versi ini. Gunakan mod demo untuk mencuba.
          </p>
        )}
        <button className="btn ghost block" onClick={() => setupDemo(nama.trim())} disabled={busy}>
          Cuba dahulu tanpa Google
        </button>
        <p className="small" style={{ margin: 0, textAlign: 'center' }}>
          Satu fail Google Sheets akan dicipta dalam Drive anda. Dalam mod demo, data hanya disimpan dalam telefon ini.{' '}
          <button className="link-btn" style={{ padding: 0, minHeight: 0, fontSize: 12 }} onClick={() => setPrivasi(true)}>Baca notis privasi</button>
        </p>
      </div>

      <Sheet open={privasi} onClose={() => setPrivasi(false)} title="Notis privasi">
        <Privasi />
      </Sheet>
    </div>
  );
}
