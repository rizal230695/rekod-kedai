import { useMemo } from 'react';
import Icon from '../components/Icon.jsx';
import TxItem from '../components/TxItem.jsx';
import { Nav, SyncBadge, go } from '../components/ui.jsx';
import { useStore, aktif, tetapan } from '../lib/store.js';
import { periodRange, summarize } from '../lib/reports.js';
import { salesOutlook } from '../lib/forecast.js';
import { buildAlerts } from '../lib/alerts.js';
import { rm, rmBulat, salam } from '../lib/format.js';

export default function Utama() {
  const data = useStore((s) => s.data);
  const akaun = useStore((s) => s.akaun);
  const syncMsg = useStore((s) => s.sync.message);
  const today = new Date();
  const namaKedai = tetapan('namaKedai', 'Kedai saya');

  const view = useMemo(() => {
    const transaksi = aktif(data.transaksi);
    const { from, to } = periodRange('hari', today);
    const hariIni = summarize(transaksi, from, to);
    const alerts = buildAlerts({
      transaksi,
      stok: aktif(data.stok),
      pergerakanStok: aktif(data.pergerakanStok),
      hutang: aktif(data.hutang),
      bakiAwal: Number(tetapan('bakiAwal', 0)) || 0
    }, today);
    const outlook = salesOutlook(transaksi, today);
    const terkini = [...transaksi].sort((a, b) => b.tarikh.localeCompare(a.tarikh)).slice(0, 5);
    return { hariIni, alerts, outlook, terkini, count: transaksi.length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const { hariIni, alerts, outlook, terkini } = view;

  return (
    <div className="screen with-nav">
      <div className="stack" style={{ gap: 8 }}>
        <div className="between">
          <div className="stack" style={{ gap: 2 }}>
            <span className="sub">{salam(today)}</span>
            <h1 className="title-xl">{namaKedai}</h1>
          </div>
          <button className="icon-btn" aria-label="Tetapan" onClick={() => go('tetapan')}><Icon name="gear" size={20} /></button>
        </div>
        <SyncBadge />
        {syncMsg && <span className="small">{syncMsg}</span>}
      </div>

      {akaun?.mode === 'demo' && (
        <div className="banner">
          <span>Data belum dibuat sandaran. Sambung Google Drive supaya rekod tidak hilang.</span>
          <button className="link-btn" style={{ flex: 'none' }} onClick={() => go('tetapan')}>Sambung</button>
        </div>
      )}

      <div className="hero">
        <div className="stack" style={{ gap: 2 }}>
          <span className="label">{hariIni.untung < 0 ? 'Rugi hari ini' : 'Untung hari ini'}</span>
          <span className="big">{rm(Math.abs(hariIni.untung))}</span>
        </div>
        <div className="grid2">
          <div className="tile"><span>Duit masuk</span><span>{rm(hariIni.masuk)}</span></div>
          <div className="tile"><span>Duit keluar</span><span>{rm(hariIni.keluar)}</span></div>
        </div>
      </div>

      <div className="grid2">
        <a href="#/rekod?mode=jualan" className="btn outline-teal"><Icon name="plus" size={20} stroke={2.4} />Jualan</a>
        <a href="#/rekod?mode=belanja" className="btn outline-orange"><Icon name="minus" size={20} stroke={2.4} />Belanja</a>
      </div>

      {alerts.slice(0, 3).map((a, i) => (
        <a key={i} href={`#/${a.skrin}`} className="alert">
          <Icon name="warn" color="var(--orange)" />
          <span className="t">{a.teks}</span>
        </a>
      ))}

      {outlook.ready ? (
        <a href="#/ramalan" className="alert info">
          <Icon name="chart" color="var(--teal)" />
          <div className="stack" style={{ gap: 2 }}>
            <span className="t">Jualan 7 hari akan datang dijangka {rmBulat(outlook.nextWeek.low)} hingga {rmBulat(outlook.nextWeek.high)}</span>
            <span className="small">Lihat ramalan</span>
          </div>
        </a>
      ) : view.count > 0 ? (
        <a href="#/ramalan" className="alert info">
          <Icon name="info" color="var(--teal)" />
          <span style={{ fontSize: 13 }}>Ramalan jualan akan muncul selepas {outlook.daysNeeded} hari lagi rekod.</span>
        </a>
      ) : null}

      <div className="stack">
        <div className="between">
          <h2 style={{ fontSize: 15 }}>Transaksi terkini</h2>
          {terkini.length > 0 && <a href="#/transaksi" style={{ fontSize: 13, fontWeight: 600 }}>Lihat semua</a>}
        </div>
        {terkini.length ? (
          <div className="list">{terkini.map((t) => <TxItem key={t.id} t={t} />)}</div>
        ) : (
          <div className="card empty">Belum ada rekod. Tekan butang Jualan atau Belanja untuk mula.</div>
        )}
      </div>

      <Nav current="utama" />
    </div>
  );
}
