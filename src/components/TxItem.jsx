import Icon from './Icon.jsx';
import { masa, rm } from '../lib/format.js';
import { labelCara, labelKategori } from '../lib/schema.js';
import { parseButiran } from '../lib/reports.js';

export function txTitle(t) {
  if (t.jenis === 'masuk') {
    const b = parseButiran(t);
    if (b.length === 1) return `${b[0].nama} x ${b[0].qty}`;
    if (b.length > 1) return `${b[0].nama} x ${b[0].qty} dan ${b.length - 1} lagi`;
    return t.nota || 'Jualan';
  }
  return t.nota || labelKategori(t.kategori);
}

export default function TxItem({ t, right }) {
  const masuk = t.jenis === 'masuk';
  const detail = [masa(t.tarikh), masuk ? labelCara(t.cara) : labelKategori(t.kategori).toLowerCase()].filter(Boolean).join(', ');
  return (
    <div className="item">
      <div className={`dot ${masuk ? 'in' : 'out'}`}>
        <Icon name={masuk ? 'up' : 'down'} size={16} stroke={2.4} color={masuk ? 'var(--teal)' : 'var(--orange)'} />
      </div>
      <div className="grow">
        <span className="t">{txTitle(t)}</span>
        <span className="s">{detail}</span>
      </div>
      <span style={{ fontSize: 14, fontWeight: 700 }} className={masuk ? 'pos' : 'neg'}>
        {masuk ? '+' : '-'}{rm(t.jumlah)}
      </span>
      {right}
    </div>
  );
}
