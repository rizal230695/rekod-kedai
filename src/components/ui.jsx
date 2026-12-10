import { useEffect, useState, useSyncExternalStore } from 'react';
import Icon from './Icon.jsx';
import { useStore, syncNow, reconnect } from '../lib/store.js';
import { sejakMasa } from '../lib/format.js';

// ---------- Laluan (hash) ----------
// Contoh: #/rekod?mode=belanja. Butang "back" telefon berfungsi seperti biasa.

function readHash() {
  const h = window.location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  return { path: path || 'utama', params: Object.fromEntries(new URLSearchParams(qs || '')) };
}

export function useRoute() {
  const hash = useSyncExternalStore(
    (l) => (window.addEventListener('hashchange', l), () => window.removeEventListener('hashchange', l)),
    () => window.location.hash
  );
  return readHash(hash);
}

export function go(path) {
  window.location.hash = '#/' + path;
}

export function goBack(fallback = 'utama') {
  if (window.history.length > 1) window.history.back();
  else go(fallback);
}

// ---------- Toast ----------

let toastMsg = '';
const toastListeners = new Set();
let toastTimer;
export function toast(msg) {
  toastMsg = msg;
  toastListeners.forEach((l) => l());
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastMsg = '';
    toastListeners.forEach((l) => l());
  }, 2600);
}
export function Toast() {
  const msg = useSyncExternalStore((l) => (toastListeners.add(l), () => toastListeners.delete(l)), () => toastMsg);
  if (!msg) return null;
  return <div className="toast" role="status">{msg}</div>;
}

// ---------- Bahagian skrin ----------

export function Top({ title, back = true, right = null, sub }) {
  return (
    <div className="top">
      {back && (
        <button className="icon-btn" aria-label="Kembali" onClick={() => goBack()}>
          <Icon name="back" size={20} />
        </button>
      )}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <h1>{title}</h1>
        {sub && <span className="small">{sub}</span>}
      </div>
      {right}
    </div>
  );
}

export function Nav({ current }) {
  const item = (path, icon, label) => (
    <a href={`#/${path}`} className={current === path ? 'on' : ''} aria-current={current === path ? 'page' : undefined}>
      <Icon name={icon} />
      {label}
    </a>
  );
  return (
    <nav className="nav" aria-label="Menu utama">
      {item('utama', 'home', 'Utama')}
      {item('stok', 'box', 'Stok')}
      <a href="#/rekod" aria-label="Rekod baru" style={{ alignItems: 'center' }}>
        <span className="plus"><Icon name="plus" color="#fff" stroke={2.6} size={24} /></span>
      </a>
      {item('hutang', 'people', 'Hutang')}
      {item('laporan', 'chart', 'Laporan')}
    </nav>
  );
}

export function Sheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="between">
          <h2 className="title-xl" style={{ fontSize: 19 }}>{title}</h2>
          <button className="link-btn" onClick={onClose}>Tutup</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// Status simpanan: di mana data berada sekarang.
export function SyncBadge() {
  const akaun = useStore((s) => s.akaun);
  const sync = useStore((s) => s.sync);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);

  if (akaun?.mode === 'demo') {
    return <span className="sync warn"><Icon name="cloudOff" size={16} />Mod demo: data dalam telefon ini sahaja</span>;
  }
  if (sync.status === 'perlu-sambung') {
    return (
      <button className="sync warn" onClick={() => reconnect().catch(() => {})}>
        <Icon name="cloudOff" size={16} />Belum disimpan ke Google Drive. Tekan untuk sambung semula
      </button>
    );
  }
  if (sync.status === 'luar-talian') {
    return <span className="sync warn"><Icon name="cloudOff" size={16} />Tiada internet</span>;
  }
  if (sync.status === 'ralat') {
    return (
      <button className="sync warn" onClick={() => syncNow()}>
        <Icon name="warn" size={16} />Sync gagal. Tekan untuk cuba lagi
      </button>
    );
  }
  if (sync.status === 'menyegerak') {
    return <span className="sync"><Icon name="refresh" size={16} />Sedang menyimpan ke Google Drive...</span>;
  }
  return <span className="sync"><Icon name="cloud" size={16} color="var(--teal)" />Disimpan di Google Drive anda, {sejakMasa(sync.lastSync)}</span>;
}

// Input wang: terima "12", "12.5" atau "12,50".
export function parseMoney(s) {
  const n = Number(String(s).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

export function download(filename, text, type = 'text/csv;charset=utf-8') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
