// Skrin kunci: aplikasi wajib ada internet, dan dalam mod Google wajib sambung ke akaun,
// supaya setiap rekod terus disimpan ke Google Drive peniaga.
import { useState } from 'react';
import Icon from './Icon.jsx';
import { checkOnline, reconnect } from '../lib/store.js';

export function OfflineGate() {
  const [busy, setBusy] = useState(false);
  return (
    <div className="screen" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: 16 }} role="alert">
      <div style={{ width: 72, height: 72, borderRadius: 36, background: 'var(--orange-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="cloudOff" size={36} color="var(--orange)" />
      </div>
      <h1 className="title-xl">Perlukan sambungan internet</h1>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: 'var(--ink-2)', maxWidth: 320 }}>
        Rekod Kedai menyimpan setiap rekod terus ke Google Drive anda, jadi ia hanya boleh digunakan bila ada internet. Sila hidupkan data mudah alih atau sambung ke WiFi.
      </p>
      <button className="btn primary" style={{ minWidth: 200 }} disabled={busy} onClick={async () => { setBusy(true); await checkOnline(); setBusy(false); }}>
        {busy ? 'Menyemak...' : 'Cuba lagi'}
      </button>
      <p className="small" style={{ margin: 0, maxWidth: 300 }}>Rekod yang sudah disimpan selamat dalam Google Drive anda.</p>
    </div>
  );
}

export function ReconnectGate({ message }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <div className="screen" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: 16 }} role="alert">
      <div style={{ width: 72, height: 72, borderRadius: 36, background: 'var(--teal-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="lock" size={34} color="var(--teal)" />
      </div>
      <h1 className="title-xl">Sambung semula akaun Google</h1>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: 'var(--ink-2)', maxWidth: 320 }}>
        {message || 'Sesi Google anda sudah tamat.'} Tekan butang di bawah supaya rekod boleh terus disimpan ke Google Drive.
      </p>
      {err && <p className="small" style={{ margin: 0, color: 'var(--orange)' }}>{err}</p>}
      <button className="btn primary" style={{ minWidth: 220 }} disabled={busy} onClick={async () => {
        setBusy(true);
        setErr('');
        try { await reconnect(); } catch (e) { setErr(e.message || 'Tidak dapat sambung. Cuba lagi.'); }
        setBusy(false);
      }}>
        {busy ? 'Menyambung...' : 'Sambung semula'}
      </button>
    </div>
  );
}
