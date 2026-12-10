import { useMemo } from 'react';
import Icon from '../components/Icon.jsx';
import { ForecastChart } from '../components/Charts.jsx';
import { Top } from '../components/ui.jsx';
import { useStore, aktif, tetapan } from '../lib/store.js';
import { MIN_DAYS, cashOutlook, salesOutlook, stockOutlook } from '../lib/forecast.js';
import { bilaLagi, rmBulat } from '../lib/format.js';

export default function Ramalan() {
  const data = useStore((s) => s.data);
  const today = new Date();

  const v = useMemo(() => {
    const transaksi = aktif(data.transaksi);
    const sales = salesOutlook(transaksi, today);
    const cash = cashOutlook(transaksi, Number(tetapan('bakiAwal', 0)) || 0, today);
    const stok = aktif(data.stok)
      .map((s) => ({ s, o: stockOutlook(aktif(data.pergerakanStok).filter((m) => m.stokId === s.id), today) }))
      .filter((x) => x.o.habisPada)
      .sort((a, b) => a.o.hariLagi - b.o.hariLagi)
      .slice(0, 6);
    return { sales, cash, stok };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const { sales, cash, stok } = v;

  if (!sales.ready) {
    const done = MIN_DAYS - sales.daysNeeded;
    return (
      <div className="screen">
        <Top title="Ramalan" />
        <div className="card">
          <h2>Ramalan sedang dikumpul</h2>
          <span style={{ fontSize: 14, lineHeight: 1.5 }}>
            Ramalan jualan memerlukan sekurang-kurangnya {MIN_DAYS} hari rekod. Anda sudah ada {done} hari. Teruskan merekod jualan setiap hari.
          </span>
          <span className="bar"><span style={{ width: `${(done / MIN_DAYS) * 100}%` }} /></span>
        </div>
        <StokCard stok={stok} today={today} />
        <Nota />
      </div>
    );
  }

  return (
    <div className="screen">
      <Top title="Ramalan" sub={`Berdasarkan ${sales.days} hari rekod jualan anda`} />

      <div className="card">
        <span className="sub">Jualan 7 hari akan datang dijangka</span>
        <span className="money" style={{ fontSize: 22 }}>{rmBulat(sales.nextWeek.low)} hingga {rmBulat(sales.nextWeek.high).replace('RM ', '')}</span>
        <ForecastChart history={sales.history} weeks={sales.weeks} />
        <span className="small">Garis putus-putus ialah anggaran tengah. Kawasan berwarna ialah julat yang paling mungkin (lebih kurang 8 daripada 10 kali).</span>
      </div>

      {cash.ready && (
        <div className="card" style={{ gap: 4 }}>
          <span className="sub">Baki duit akhir bulan dijangka</span>
          <span className="money" style={{ fontSize: 20 }}>{rmBulat(cash.low)} hingga {rmBulat(cash.high).replace('RM ', '')}</span>
          <span className="small">Baki sekarang {rmBulat(cash.now)}. {Number(tetapan('bakiAwal', 0)) ? '' : 'Tetapkan baki duit permulaan dalam Tetapan supaya angka ini lebih tepat.'}</span>
        </div>
      )}

      <StokCard stok={stok} today={today} />
      <Nota method={sales.methodLabel} />
    </div>
  );
}

function StokCard({ stok, today }) {
  if (!stok.length) return null;
  return (
    <div className="card">
      <h2>Stok dijangka habis</h2>
      {stok.map(({ s, o }) => (
        <div key={s.id} className="between" style={{ fontSize: 14 }}>
          <span>{s.nama}</span>
          <span className={`badge ${o.hariLagi <= 2 ? 'red' : o.hariLagi <= 7 ? 'amber' : 'grey'}`}>{bilaLagi(o.habisPada, today)}</span>
        </div>
      ))}
    </div>
  );
}

function Nota({ method }) {
  return (
    <div className="row" style={{ alignItems: 'flex-start', padding: '0 4px' }}>
      <Icon name="info" size={18} color="var(--muted)" />
      <span className="small">
        Ramalan ialah anggaran daripada corak jualan lalu, dikira dalam telefon anda. Data tidak dihantar ke mana-mana. Jualan sebenar boleh berbeza, terutamanya pada musim perayaan.{method ? ` Kaedah: ${method.toLowerCase()}.` : ''}
      </span>
    </div>
  );
}
