// Laporan untung rugi. Semua fungsi di sini tulen (tiada kesan sampingan) supaya mudah diuji.
import { labelKategori } from './schema.js';
import { addDays, dayKey, startOfDay, startOfMonth, startOfWeek, tarikhPendek, namaBulan } from './format.js';

export function periodRange(period, anchor) {
  const d = startOfDay(anchor);
  if (period === 'hari') return { from: d, to: addDays(d, 1) };
  if (period === 'minggu') {
    const s = startOfWeek(d);
    return { from: s, to: addDays(s, 7) };
  }
  if (period === 'tahun') return { from: new Date(d.getFullYear(), 0, 1), to: new Date(d.getFullYear() + 1, 0, 1) };
  const s = startOfMonth(d);
  return { from: s, to: new Date(s.getFullYear(), s.getMonth() + 1, 1) };
}

export function shiftPeriod(period, anchor, step) {
  const d = startOfDay(anchor);
  if (period === 'hari') return addDays(d, step);
  if (period === 'minggu') return addDays(d, 7 * step);
  if (period === 'tahun') return new Date(d.getFullYear() + step, d.getMonth(), 1);
  return new Date(d.getFullYear(), d.getMonth() + step, 1);
}

export function periodLabel(period, anchor) {
  const { from, to } = periodRange(period, anchor);
  if (period === 'hari') return tarikhPendek(from) + ' ' + from.getFullYear();
  if (period === 'minggu') return `${tarikhPendek(from)} hingga ${tarikhPendek(addDays(to, -1))}`;
  if (period === 'tahun') return String(from.getFullYear());
  return `${namaBulan(from)} ${from.getFullYear()}`;
}

export function inRange(t, from, to) {
  const k = dayKey(t.tarikh);
  return k >= dayKey(from) && k < dayKey(to);
}

export function parseButiran(t) {
  if (!t.butiran) return [];
  try {
    const b = JSON.parse(t.butiran);
    return Array.isArray(b) ? b : [];
  } catch {
    return [];
  }
}

export function summarize(transaksi, from, to) {
  let masuk = 0;
  let keluar = 0;
  let count = 0;
  const kat = new Map();
  const produk = new Map();
  for (const t of transaksi) {
    if (t.deleted || !inRange(t, from, to)) continue;
    count++;
    const j = Number(t.jumlah) || 0;
    if (t.jenis === 'masuk') {
      masuk += j;
      for (const b of parseButiran(t)) {
        const key = b.nama || 'Lain-lain';
        const p = produk.get(key) || { nama: key, qty: 0, jumlah: 0 };
        p.qty += Number(b.qty) || 0;
        p.jumlah += (Number(b.qty) || 0) * (Number(b.harga) || 0);
        produk.set(key, p);
      }
    } else {
      keluar += j;
      kat.set(t.kategori, (kat.get(t.kategori) || 0) + j);
    }
  }
  const untung = masuk - keluar;
  return {
    masuk: round2(masuk),
    keluar: round2(keluar),
    untung: round2(untung),
    margin: masuk > 0 ? untung / masuk : null,
    count,
    byKategori: [...kat.entries()]
      .map(([id, jumlah]) => ({ id, label: labelKategori(id), jumlah: round2(jumlah) }))
      .sort((a, b) => b.jumlah - a.jumlah),
    topProduk: [...produk.values()].sort((a, b) => b.jumlah - a.jumlah).slice(0, 5)
  };
}

// Pecahan untuk carta: hari dalam seminggu, minggu dalam sebulan, bulan dalam setahun.
export function buckets(transaksi, period, anchor) {
  const { from, to } = periodRange(period, anchor);
  const list = [];
  if (period === 'tahun') {
    for (let m = 0; m < 12; m++) {
      const s = new Date(from.getFullYear(), m, 1);
      list.push({ label: namaBulan(s).slice(0, 3), from: s, to: new Date(from.getFullYear(), m + 1, 1) });
    }
  } else if (period === 'bulan') {
    let s = from;
    let i = 1;
    while (s < to) {
      const e = addDays(s, 7) < to ? addDays(s, 7) : to;
      list.push({ label: `Mg ${i++}`, from: s, to: e });
      s = e;
    }
  } else if (period === 'minggu') {
    const nama = ['Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab', 'Aha'];
    for (let i = 0; i < 7; i++) list.push({ label: nama[i], from: addDays(from, i), to: addDays(from, i + 1) });
  } else {
    list.push({ label: 'Hari ini', from, to });
  }
  return list.map((b) => {
    const s = summarize(transaksi, b.from, b.to);
    return { label: b.label, masuk: s.masuk, keluar: s.keluar };
  });
}

// Baki duit semasa = baki permulaan (ditetapkan peniaga) + semua duit masuk - semua duit keluar.
export function bakiSemasa(transaksi, bakiAwal = 0) {
  let b = Number(bakiAwal) || 0;
  for (const t of transaksi) {
    if (t.deleted) continue;
    b += t.jenis === 'masuk' ? Number(t.jumlah) || 0 : -(Number(t.jumlah) || 0);
  }
  return round2(b);
}

export function round2(n) {
  return Math.round(n * 100) / 100;
}
