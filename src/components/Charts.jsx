// Carta ringkas dalam SVG, tanpa pustaka luar.
import { rm } from '../lib/format.js';

function niceMax(v) {
  if (v <= 0) return 100;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

function shortRm(v) {
  if (v >= 1000) return `${Math.round((v / 1000) * 10) / 10}k`;
  return String(Math.round(v));
}

// Bar berkembar: duit masuk (teal) dan duit keluar (oren) bagi setiap tempoh.
export function BarsInOut({ data, label }) {
  const W = 320, H = 150, left = 36, base = 120, top = 10;
  const max = niceMax(Math.max(...data.map((d) => Math.max(d.masuk, d.keluar)), 0));
  const group = (W - left) / Math.max(1, data.length);
  const bw = Math.min(20, group / 2 - 4);
  const y = (v) => base - (v / max) * (base - top);
  const ticks = [0, max / 2, max];
  const desc = data.map((d) => `${d.label}: masuk ${rm(d.masuk)}, keluar ${rm(d.keluar)}`).join('; ');
  const labelEvery = data.length > 8 ? 2 : 1;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}. ${desc}`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={left} x2={W} y1={y(t)} y2={y(t)} stroke={t === 0 ? '#AEB4AC' : '#E4E7E2'} />
          <text x={left - 6} y={y(t) + 4} fontSize="10.5" fill="#5B635F" textAnchor="end">{shortRm(t)}</text>
        </g>
      ))}
      {data.map((d, i) => {
        const gx = left + i * group + group / 2;
        return (
          <g key={i}>
            <rect x={gx - bw - 2} y={y(d.masuk)} width={bw} height={Math.max(0, base - y(d.masuk))} rx="3" fill="#0F766E" />
            <rect x={gx + 2} y={y(d.keluar)} width={bw} height={Math.max(0, base - y(d.keluar))} rx="3" fill="#EE9A5D" />
            {i % labelEvery === 0 && <text x={gx} y={H - 12} fontSize="11" fill="#4A524E" textAnchor="middle">{d.label}</text>}
          </g>
        );
      })}
    </svg>
  );
}

// Sejarah jualan mingguan (garis hitam) dan ramalan (garis putus-putus dengan julat).
export function ForecastChart({ history, weeks }) {
  const W = 320, H = 156, left = 40, right = 310, top = 10, base = 124;
  const all = [...history.map((h) => h.total), ...weeks.map((w) => w.high), ...weeks.map((w) => w.low)];
  const max = niceMax(Math.max(...all, 1));
  const min = 0;
  const n = history.length + weeks.length;
  const x = (i) => left + (i * (right - left)) / Math.max(1, n - 1);
  const y = (v) => base - ((v - min) / (max - min)) * (base - top);
  const hi = history.length - 1;
  const histPts = history.map((h, i) => `${x(i)},${y(h.total)}`).join(' ');
  const lastH = history.length ? history[hi].total : weeks[0].mid;
  const startX = history.length ? x(hi) : x(0);
  const fx = (i) => x(history.length + i);
  const midPts = [`${startX},${y(lastH)}`, ...weeks.map((w, i) => `${fx(i)},${y(w.mid)}`)].join(' ');
  const band = [
    `${startX},${y(lastH)}`,
    ...weeks.map((w, i) => `${fx(i)},${y(w.high)}`),
    ...weeks.map((w, i) => `${fx(i)},${y(w.low)}`).reverse()
  ].join(' ');
  const ticks = [0, max / 2, max];
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Jualan mingguan ${history.length} minggu lalu dan julat ramalan ${weeks.length} minggu akan datang`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={left} x2={W} y1={y(t)} y2={y(t)} stroke="#E4E7E2" />
          <text x={left - 6} y={y(t) + 4} fontSize="10.5" fill="#5B635F" textAnchor="end">{shortRm(t)}</text>
        </g>
      ))}
      <polygon points={band} fill="#0F766E" fillOpacity="0.14" />
      {history.length > 1 && <polyline points={histPts} fill="none" stroke="#1B1F1D" strokeWidth="2" strokeLinejoin="round" />}
      <polyline points={midPts} fill="none" stroke="#0F766E" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
      <line x1={startX} x2={startX} y1={top - 2} y2={base + 4} stroke="#AEB4AC" strokeDasharray="3 3" />
      {history.length > 0 && <circle cx={startX} cy={y(lastH)} r="3.5" fill="#1B1F1D" />}
      {history.length > 0 && <text x={left} y={H - 8} fontSize="11" fill="#4A524E">{history.length} minggu lalu</text>}
      <text x={startX - 6} y={H - 8} fontSize="11" fill="#1B1F1D" fontWeight="600" textAnchor="end">Hari ini</text>
      <text x={right} y={H - 8} fontSize="11" fill="#0F766E" fontWeight="600" textAnchor="end">{weeks.length} minggu depan</text>
    </svg>
  );
}
