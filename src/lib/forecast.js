// Model ramalan asas. Semua pengiraan berlaku dalam peranti peniaga; tiada data dihantar keluar.
//
// Kaedah dipilih ikut jumlah data:
//   kurang 14 hari     tiada ramalan (data belum cukup)
//   14 hingga 27 hari  purata bergerak 14 hari
//   28 hari ke atas    pelicinan eksponen ringkas (alpha 0.3) dengan corak mingguan
//
// Julat ramalan dikira daripada ralat ramalan lalu (ralat satu hari ke hadapan),
// dengan anggaran kebarangkalian lebih kurang 80% (z = 1.28).

import { addDays, dayKey, daysBetween, startOfDay, parseDay } from './format.js';

// Bilangan hari selepas `d` hingga hari terakhir bulan itu.
export function endOfMonthDays(d) {
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return daysBetween(d, last);
}
import { bakiSemasa, round2 } from './reports.js';

export const MIN_DAYS = 14;
export const SEASONAL_DAYS = 28;
const ALPHA = 0.3;
const Z80 = 1.28;
const MAX_HISTORY = 365;

export function firstDate(transaksi) {
  let min = null;
  for (const t of transaksi) {
    if (t.deleted || !t.tarikh) continue;
    const k = dayKey(t.tarikh);
    if (!min || k < min) min = k;
  }
  return min ? parseDay(min) : null;
}

// Jumlah harian bagi n hari sebelum `end` (tidak termasuk `end`).
export function dailyTotals(transaksi, jenis, end, n) {
  const start = addDays(end, -n);
  const startK = dayKey(start);
  const endK = dayKey(end);
  const arr = new Array(n).fill(0);
  for (const t of transaksi) {
    if (t.deleted || t.jenis !== jenis) continue;
    const k = dayKey(t.tarikh);
    if (k < startK || k >= endK) continue;
    arr[daysBetween(start, parseDay(k))] += Number(t.jumlah) || 0;
  }
  return arr;
}

const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);

function stdev(a) {
  if (a.length < 2) return 0;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
}

// Indeks hari dalam minggu: 1.0 = hari biasa, 1.3 = 30% lebih tinggi, 0 = kedai tutup.
export function weekdayIndex(values, start) {
  const sums = new Array(7).fill(0);
  const counts = new Array(7).fill(0);
  values.forEach((v, i) => {
    const dow = addDays(start, i).getDay();
    sums[dow] += v;
    counts[dow]++;
  });
  const overall = mean(values);
  if (overall <= 0) return new Array(7).fill(1);
  return sums.map((s, i) => (counts[i] ? s / counts[i] / overall : 1));
}

// Ramalan harian untuk `horizon` hari bermula `fromDay` (biasanya hari ini).
// Sejarah yang digunakan ialah hari-hari sebelum hari ini sahaja (hari ini belum habis).
export function forecastDaily(transaksi, jenis, today, horizon = 28, fromOffset = 0) {
  const t0 = startOfDay(today);
  const first = firstDate(transaksi);
  const n = first ? Math.min(MAX_HISTORY, daysBetween(first, t0)) : 0;
  if (n < MIN_DAYS) return { ready: false, daysNeeded: MIN_DAYS - Math.max(0, n), days: Math.max(0, n) };

  const start = addDays(t0, -n);
  const y = dailyTotals(transaksi, jenis, t0, n);

  let idx = new Array(7).fill(1);
  let level;
  let errors = [];
  let method;

  if (n < SEASONAL_DAYS) {
    method = 'purata-bergerak';
    const last = y.slice(-14);
    level = mean(last);
    // Ralat: beza setiap hari daripada purata 7 hari sebelumnya.
    for (let i = 7; i < y.length; i++) errors.push(y[i] - mean(y.slice(i - 7, i)));
  } else {
    method = 'pelicinan-eksponen';
    const recent = Math.min(n, 84);
    idx = weekdayIndex(y.slice(-recent), addDays(start, n - recent));
    const dow = (i) => addDays(start, i).getDay();
    // Nilai awal: purata 7 hari pertama selepas dibuang kesan hari.
    const init = [];
    for (let i = 0; i < 7; i++) if (idx[dow(i)] > 0.05) init.push(y[i] / idx[dow(i)]);
    level = mean(init);
    for (let i = 7; i < y.length; i++) {
      const s = idx[dow(i)];
      errors.push(y[i] - level * s);
      if (s > 0.05) level = ALPHA * (y[i] / s) + (1 - ALPHA) * level;
    }
    errors = errors.slice(-56);
  }

  const sigma = errors.length ? Math.sqrt(mean(errors.map((e) => e * e))) : stdev(y);
  const daily = [];
  for (let h = fromOffset; h < fromOffset + horizon; h++) {
    const d = addDays(t0, h);
    daily.push({ date: d, mid: Math.max(0, level * idx[d.getDay()]) });
  }

  return {
    ready: true,
    method,
    methodLabel: method === 'purata-bergerak' ? 'Purata bergerak 14 hari' : 'Pelicinan eksponen dengan corak mingguan',
    days: n,
    sigma,
    weekdayIndex: idx,
    daily
  };
}

// Julat bagi jumlah beberapa hari ramalan.
export function rangeOf(daily, sigma) {
  const mid = daily.reduce((s, d) => s + d.mid, 0);
  const spread = Z80 * sigma * Math.sqrt(daily.length);
  return { mid: round2(mid), low: round2(Math.max(0, mid - spread)), high: round2(mid + spread) };
}

// Ramalan jualan untuk 4 blok 7 hari bermula hari ini, beserta sejarah 8 blok 7 hari sebelumnya.
export function salesOutlook(transaksi, today) {
  const f = forecastDaily(transaksi, 'masuk', today, 28);
  if (!f.ready) return f;
  const weeks = [0, 1, 2, 3].map((w) => {
    const days = f.daily.slice(w * 7, w * 7 + 7);
    return { start: days[0].date, ...rangeOf(days, f.sigma) };
  });
  const t0 = startOfDay(today);
  const histN = Math.min(56, Math.floor(f.days / 7) * 7);
  const hist = dailyTotals(transaksi, 'masuk', t0, histN);
  const history = [];
  for (let i = 0; i < histN; i += 7) {
    history.push({ start: addDays(t0, -histN + i), total: round2(hist.slice(i, i + 7).reduce((s, x) => s + x, 0)) });
  }
  return { ...f, weeks, history, nextWeek: weeks[0] };
}

// Baki duit dijangka pada akhir bulan.
export function cashOutlook(transaksi, bakiAwal, today) {
  const now = bakiSemasa(transaksi, bakiAwal);
  const remaining = endOfMonthDays(today); // hari selepas hari ini hingga akhir bulan
  const fi = forecastDaily(transaksi, 'masuk', today, remaining, 1);
  const fo = forecastDaily(transaksi, 'keluar', today, remaining, 1);
  if (!fi.ready || !fo.ready) return { ready: false, now, daysNeeded: fi.daysNeeded ?? fo.daysNeeded };
  if (remaining === 0) return { ready: true, now, mid: now, low: now, high: now, remaining };
  const sumIn = fi.daily.reduce((s, d) => s + d.mid, 0);
  const sumOut = fo.daily.reduce((s, d) => s + d.mid, 0);
  const mid = now + sumIn - sumOut;
  const spread = Z80 * Math.sqrt(fi.sigma ** 2 + fo.sigma ** 2) * Math.sqrt(remaining);
  return { ready: true, now, mid: round2(mid), low: round2(mid - spread), high: round2(mid + spread), remaining };
}

// Bila stok dijangka habis, berdasarkan kadar penggunaan 28 hari terakhir.
export function stockOutlook(movements, today) {
  const live = movements.filter((m) => !m.deleted);
  const baki = round2(live.reduce((s, m) => s + (Number(m.perubahan) || 0), 0));
  if (!live.length) return { baki, rate: 0, habisPada: null, hariLagi: null };
  const t0 = startOfDay(today);
  const first = live.reduce((min, m) => (dayKey(m.tarikh) < min ? dayKey(m.tarikh) : min), dayKey(live[0].tarikh));
  const span = Math.min(28, daysBetween(parseDay(first), t0));
  if (span < 3) return { baki, rate: 0, habisPada: null, hariLagi: null };
  const fromK = dayKey(addDays(t0, -span));
  const used = live
    .filter((m) => Number(m.perubahan) < 0 && dayKey(m.tarikh) >= fromK)
    .reduce((s, m) => s - Number(m.perubahan), 0);
  const rate = used / span;
  if (rate <= 0 || baki <= 0) return { baki, rate, habisPada: baki <= 0 ? t0 : null, hariLagi: baki <= 0 ? 0 : null };
  const hariLagi = Math.floor(baki / rate);
  return { baki, rate, habisPada: addDays(t0, hariLagi), hariLagi };
}
