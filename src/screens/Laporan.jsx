import { useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { BarsInOut } from '../components/Charts.jsx';
import { Nav, download } from '../components/ui.jsx';
import { useStore, aktif, exportCsv, tetapan } from '../lib/store.js';
import { buckets, periodLabel, periodRange, shiftPeriod, summarize } from '../lib/reports.js';
import { dayKey, rm } from '../lib/format.js';

const PERIODS = [
  { id: 'hari', label: 'Hari' },
  { id: 'minggu', label: 'Minggu' },
  { id: 'bulan', label: 'Bulan' },
  { id: 'tahun', label: 'Tahun' }
];

export default function Laporan() {
  const all = useStore((s) => s.data.transaksi);
  const [period, setPeriod] = useState('bulan');
  const [anchor, setAnchor] = useState(new Date());

  const { s, b } = useMemo(() => {
    const t = aktif(all);
    const { from, to } = periodRange(period, anchor);
    return { s: summarize(t, from, to), b: buckets(t, period, anchor) };
  }, [all, period, anchor]);

  const isCurrent = periodRange(period, new Date()).from.getTime() === periodRange(period, anchor).from.getTime();
  const maxKat = s.byKategori[0]?.jumlah || 1;

  return (
    <div className="screen with-nav">
      <div className="between">
        <h1 className="title-xl">Laporan</h1>
        <div className="row no-print" style={{ gap: 6 }}>
          <button className="btn ghost small" onClick={() => window.print()}><Icon name="print" size={16} />PDF</button>
          <button className="btn ghost small" onClick={() => download(`transaksi-${dayKey(new Date())}.csv`, exportCsv('transaksi'))}><Icon name="download" size={16} />CSV</button>
        </div>
      </div>
      <span className="small" style={{ marginTop: -8 }}>{tetapan('namaKedai', '')}</span>

      <div className="grid4 no-print">
        {PERIODS.map((p) => (
          <button key={p.id} className={`pill ${period === p.id ? 'on' : ''}`} style={{ padding: 0, borderRadius: 12 }} aria-pressed={period === p.id} onClick={() => { setPeriod(p.id); setAnchor(new Date()); }}>{p.label}</button>
        ))}
      </div>

      <div className="between">
        <button className="icon-btn no-print" aria-label="Tempoh sebelum" onClick={() => setAnchor(shiftPeriod(period, anchor, -1))}><Icon name="back" size={18} /></button>
        <span style={{ fontWeight: 700, fontSize: 15 }}>{periodLabel(period, anchor)}</span>
        <button className="icon-btn no-print" aria-label="Tempoh seterusnya" disabled={isCurrent} style={{ opacity: isCurrent ? 0.35 : 1 }} onClick={() => setAnchor(shiftPeriod(period, anchor, 1))}><Icon name="next" size={18} /></button>
      </div>

      <div className="card">
        <div className="between" style={{ alignItems: 'flex-end' }}>
          <div className="stack" style={{ gap: 2 }}>
            <span className="sub">{s.untung < 0 ? 'Rugi bersih' : 'Untung bersih'}</span>
            <span className={`money ${s.untung < 0 ? 'neg' : 'pos'}`} style={{ fontSize: 30 }}>{rm(Math.abs(s.untung))}</span>
          </div>
          {s.margin !== null && <span className="badge teal">Margin {Math.round(s.margin * 100)}%</span>}
        </div>
        <div className="grid2">
          <div className="stack" style={{ gap: 2 }}>
            <span className="small"><span className="legend" style={{ background: '#0F766E' }} />Duit masuk</span>
            <span style={{ fontSize: 16, fontWeight: 700 }}>{rm(s.masuk)}</span>
          </div>
          <div className="stack" style={{ gap: 2 }}>
            <span className="small"><span className="legend" style={{ background: '#EE9A5D' }} />Duit keluar</span>
            <span style={{ fontSize: 16, fontWeight: 700 }}>{rm(s.keluar)}</span>
          </div>
        </div>
        {period !== 'hari' && <BarsInOut data={b} label={`Duit masuk dan keluar, ${periodLabel(period, anchor)}`} />}
        {s.count === 0 && <span className="small">Tiada rekod dalam tempoh ini.</span>}
      </div>

      {s.byKategori.length > 0 && (
        <div className="card">
          <h2>Ke mana duit keluar</h2>
          {s.byKategori.map((k) => (
            <div key={k.id} style={{ display: 'grid', gridTemplateColumns: '100px minmax(0,1fr) 84px', gap: 8, alignItems: 'center', fontSize: 13 }}>
              <span>{k.label}</span>
              <span className="bar orange"><span style={{ width: `${Math.max(3, (k.jumlah / maxKat) * 100)}%` }} /></span>
              <span style={{ textAlign: 'right', fontWeight: 600 }}>{rm(k.jumlah)}</span>
            </div>
          ))}
        </div>
      )}

      {s.topProduk.length > 0 && (
        <div className="card">
          <h2>Produk paling laris</h2>
          {s.topProduk.map((p, i) => (
            <div key={p.nama} className="between" style={{ fontSize: 13 }}>
              <span>{i + 1}. {p.nama} <span className="small">({p.qty} unit)</span></span>
              <span style={{ fontWeight: 600 }}>{rm(p.jumlah)}</span>
            </div>
          ))}
        </div>
      )}

      <p className="small" style={{ margin: 0 }}>Laporan ini berdasarkan rekod yang dimasukkan. Hutang yang belum dibayar tidak dikira sebagai duit masuk atau keluar.</p>

      <Nav current="laporan" />
    </div>
  );
}
