// Amaran dalam bahasa biasa, dibina dengan peraturan tetap daripada data dan ramalan.
import { addDays, bilaLagi, dayKey, daysBetween, parseDay, startOfDay } from './format.js';
import { rm } from './format.js';
import { stockOutlook, cashOutlook } from './forecast.js';
import { labelKategori } from './schema.js';

const KOS_NAIK_MIN = 0.15; // 15%
const KOS_ASAS_MIN = 50; // abaikan kategori yang terlalu kecil (RM)

export function buildAlerts({ transaksi, stok, pergerakanStok, hutang, bakiAwal }, today) {
  const t0 = startOfDay(today);
  const out = [];

  // Stok
  for (const s of stok) {
    if (s.deleted) continue;
    const o = stockOutlook(pergerakanStok.filter((m) => m.stokId === s.id), t0);
    if (o.baki <= 0) {
      out.push({ jenis: 'stok', tahap: 'tinggi', skrin: 'stok', teks: `${s.nama} sudah habis` });
    } else if (o.habisPada && o.hariLagi <= 7) {
      out.push({ jenis: 'stok', tahap: o.hariLagi <= 2 ? 'tinggi' : 'sederhana', skrin: 'stok', teks: `${s.nama} dijangka habis ${bilaLagi(o.habisPada, t0)}` });
    } else if (Number(s.parasRendah) > 0 && o.baki <= Number(s.parasRendah)) {
      out.push({ jenis: 'stok', tahap: 'sederhana', skrin: 'stok', teks: `Stok ${s.nama} rendah (${o.baki} ${s.unit})` });
    }
  }

  // Hutang pelanggan yang lewat
  for (const h of hutang) {
    if (h.deleted || Number(h.dibayar) || !h.tarikhJanji) continue;
    const due = parseDay(h.tarikhJanji);
    const lewat = daysBetween(due, t0);
    if (h.arah === 'mereka' && lewat > 0) {
      out.push({ jenis: 'hutang', tahap: 'sederhana', skrin: 'hutang', teks: `${h.nama} lewat bayar ${rm(h.jumlah)} (${lewat} hari)` });
    }
    if (h.arah === 'saya' && lewat >= -7) {
      const bila = lewat > 0 ? `sudah lewat ${lewat} hari` : bilaLagi(due, t0);
      out.push({ jenis: 'hutang', tahap: lewat > 0 ? 'tinggi' : 'sederhana', skrin: 'hutang', teks: `Perlu bayar ${h.nama} ${rm(h.jumlah)}, ${bila}` });
    }
  }

  // Tunai cukup untuk hutang saya bulan ini?
  const cash = cashOutlook(transaksi, bakiAwal, t0);
  if (cash.ready) {
    const endK = dayKey(new Date(t0.getFullYear(), t0.getMonth() + 1, 0));
    const owed = hutang
      .filter((h) => !h.deleted && !Number(h.dibayar) && h.arah === 'saya' && h.tarikhJanji && h.tarikhJanji <= endK)
      .reduce((s, h) => s + Number(h.jumlah || 0), 0);
    if (cash.low < owed) {
      out.push({ jenis: 'tunai', tahap: 'tinggi', skrin: 'ramalan', teks: `Duit dijangka tidak cukup untuk bayar hutang ${rm(owed)} bulan ini` });
    } else if (cash.low < 0) {
      out.push({ jenis: 'tunai', tahap: 'tinggi', skrin: 'ramalan', teks: 'Baki duit mungkin negatif sebelum akhir bulan' });
    }
  }

  // Kos naik: 30 hari terakhir berbanding 30 hari sebelumnya, ikut kategori.
  const a = dayKey(addDays(t0, -30));
  const b = dayKey(addDays(t0, -60));
  const now = new Map();
  const before = new Map();
  for (const t of transaksi) {
    if (t.deleted || t.jenis !== 'keluar') continue;
    const k = dayKey(t.tarikh);
    const m = k >= a && k < dayKey(t0) ? now : k >= b && k < a ? before : null;
    if (m) m.set(t.kategori, (m.get(t.kategori) || 0) + Number(t.jumlah || 0));
  }
  for (const [kat, v] of now) {
    const p = before.get(kat) || 0;
    if (p >= KOS_ASAS_MIN && (v - p) / p >= KOS_NAIK_MIN) {
      out.push({ jenis: 'kos', tahap: 'rendah', skrin: 'laporan', teks: `Kos ${labelKategori(kat).toLowerCase()} naik ${Math.round(((v - p) / p) * 100)}% berbanding 30 hari sebelumnya` });
    }
  }

  const order = { tinggi: 0, sederhana: 1, rendah: 2 };
  return out.sort((x, y) => order[x.tahap] - order[y.tahap]);
}
