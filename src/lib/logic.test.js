import { describe, it, expect } from 'vitest';
import { mergeRecords } from './merge.js';
import { fromRow, toRow } from './schema.js';
import { summarize, periodRange, bakiSemasa, buckets } from './reports.js';
import { forecastDaily, salesOutlook, cashOutlook, stockOutlook, weekdayIndex, endOfMonthDays } from './forecast.js';
import { buildAlerts } from './alerts.js';
import { addDays, dayKey, telefonWa, rm, toLocalString } from './format.js';

const TODAY = new Date(2026, 11, 11, 15, 0); // Jumaat 11 Dis 2026

function tx(daysAgo, jenis, jumlah, extra = {}) {
  const d = addDays(TODAY, -daysAgo);
  d.setHours(10);
  return { id: `${jenis}-${daysAgo}-${jumlah}-${Math.random()}`, jenis, jumlah, tarikh: toLocalString(d), kategori: jenis === 'masuk' ? 'jualan' : 'bahan', updatedAt: 1, deleted: 0, ...extra };
}

describe('gabung rekod (sync)', () => {
  it('rekod baru di peranti dan di Sheets kedua-duanya dikekalkan', () => {
    const { merged, remoteChanged, localChanged } = mergeRecords([{ id: 'a', updatedAt: 1 }], [{ id: 'b', updatedAt: 1 }]);
    expect(merged.map((r) => r.id).sort()).toEqual(['a', 'b']);
    expect(remoteChanged).toBe(true);
    expect(localChanged).toBe(true);
  });

  it('versi paling baru menang', () => {
    const { merged } = mergeRecords([{ id: 'a', nama: 'lama', updatedAt: 1 }], [{ id: 'a', nama: 'baru', updatedAt: 2 }]);
    expect(merged[0].nama).toBe('baru');
    const r2 = mergeRecords([{ id: 'a', nama: 'baru', updatedAt: 3 }], [{ id: 'a', nama: 'lama', updatedAt: 2 }]);
    expect(r2.merged[0].nama).toBe('baru');
    expect(r2.remoteChanged).toBe(true);
  });

  it('padaman ikut disync', () => {
    const { merged } = mergeRecords([{ id: 'a', deleted: 1, updatedAt: 5 }], [{ id: 'a', deleted: 0, updatedAt: 4 }]);
    expect(merged[0].deleted).toBe(1);
  });

  it('tiada perubahan bila data sama', () => {
    const r = mergeRecords([{ id: 'a', updatedAt: 1, x: 'y' }], [{ id: 'a', updatedAt: 1, x: 'y' }]);
    expect(r.remoteChanged).toBe(false);
    expect(r.localChanged).toBe(false);
  });
});

describe('baris Sheets', () => {
  it('pergi balik tanpa berubah', () => {
    const rec = { id: 'x', jenis: 'masuk', tarikh: '2026-12-11T10:42', jumlah: 45, kategori: 'jualan', cara: 'tunai', nota: '', butiran: '[]', updatedAt: 99, deleted: 0 };
    expect(fromRow('transaksi', toRow('transaksi', rec))).toEqual(rec);
  });

  it('baris tanpa id ditolak, nombor berformat dibaca', () => {
    expect(fromRow('produk', ['', 'Karipap', 1])).toBeNull();
    expect(fromRow('produk', ['p1', 'Karipap', '1,200.50', 1, 5, 0]).harga).toBe(1200.5);
  });
});

describe('laporan', () => {
  const data = [
    tx(0, 'masuk', 100, { butiran: JSON.stringify([{ nama: 'Karipap', qty: 50, harga: 1 }, { nama: 'Kuih lapis', qty: 20, harga: 2.5 }]) }),
    tx(1, 'keluar', 30),
    tx(1, 'keluar', 20, { kategori: 'sewa' }),
    tx(40, 'masuk', 999),
    tx(0, 'masuk', 500, { deleted: 1 })
  ];

  it('untung rugi bulan ini betul dan abaikan rekod dipadam', () => {
    const { from, to } = periodRange('bulan', TODAY);
    const s = summarize(data, from, to);
    expect(s.masuk).toBe(100);
    expect(s.keluar).toBe(50);
    expect(s.untung).toBe(50);
    expect(s.margin).toBeCloseTo(0.5);
    expect(s.byKategori[0]).toMatchObject({ id: 'bahan', jumlah: 30 });
    expect(s.topProduk[0].nama).toBe('Karipap');
  });

  it('baki semasa termasuk baki awal', () => {
    expect(bakiSemasa(data, 200)).toBe(200 + 100 + 999 - 50);
  });

  it('pecahan minggu dalam bulan menjumlah sama dengan bulan', () => {
    const b = buckets(data, 'bulan', TODAY);
    expect(b.reduce((s, x) => s + x.masuk, 0)).toBe(100);
  });
});

describe('ramalan', () => {
  it('tiada ramalan jika data kurang 14 hari', () => {
    const data = [5, 4, 3, 2, 1].map((d) => tx(d, 'masuk', 100));
    const f = forecastDaily(data, 'masuk', TODAY);
    expect(f.ready).toBe(false);
    expect(f.daysNeeded).toBe(9);
  });

  it('purata bergerak untuk 14 hingga 27 hari', () => {
    const data = Array.from({ length: 20 }, (_, i) => tx(i + 1, 'masuk', 100));
    const f = forecastDaily(data, 'masuk', TODAY, 7);
    expect(f.ready).toBe(true);
    expect(f.method).toBe('purata-bergerak');
    expect(f.daily[0].mid).toBeCloseTo(100);
  });

  it('jualan tetap menghasilkan ramalan tetap dengan julat sempit', () => {
    const data = Array.from({ length: 60 }, (_, i) => tx(i + 1, 'masuk', 300));
    const o = salesOutlook(data, TODAY);
    expect(o.method).toBe('pelicinan-eksponen');
    expect(o.nextWeek.mid).toBeCloseTo(2100, 0);
    expect(o.nextWeek.high - o.nextWeek.low).toBeLessThan(1);
    expect(o.history).toHaveLength(8);
  });

  it('corak mingguan dikesan: hujung minggu lebih tinggi, hari tutup jadi sifar', () => {
    const data = [];
    for (let i = 1; i <= 70; i++) {
      const dow = addDays(TODAY, -i).getDay();
      if (dow === 5) continue; // tutup hari Jumaat
      data.push(tx(i, 'masuk', dow === 0 || dow === 6 ? 400 : 200));
    }
    const f = forecastDaily(data, 'masuk', TODAY, 7);
    const byDow = Object.fromEntries(f.daily.map((d) => [d.date.getDay(), d.mid]));
    expect(byDow[6]).toBeGreaterThan(byDow[2] * 1.8);
    expect(byDow[5]).toBe(0);
  });

  it('indeks hari bernilai 1 bila tiada jualan', () => {
    expect(weekdayIndex([0, 0, 0], TODAY)).toEqual([1, 1, 1, 1, 1, 1, 1]);
  });

  it('ramalan baki akhir bulan', () => {
    const data = [];
    for (let i = 1; i <= 40; i++) {
      data.push(tx(i, 'masuk', 100));
      data.push(tx(i, 'keluar', 60));
    }
    const c = cashOutlook(data, 1000, TODAY);
    const days = endOfMonthDays(TODAY); // 20 hari selepas 11 Dis
    expect(days).toBe(20);
    expect(c.now).toBe(1000 + 40 * 40);
    expect(c.mid).toBeCloseTo(c.now + days * 40, 0);
  });
});

describe('stok', () => {
  it('jangka tarikh habis daripada kadar guna', () => {
    const mv = [{ stokId: 's', tarikh: toLocalString(addDays(TODAY, -20)), perubahan: 30, deleted: 0 }];
    for (let i = 1; i <= 20; i++) mv.push({ stokId: 's', tarikh: toLocalString(addDays(TODAY, -i)), perubahan: -1, deleted: 0 });
    const o = stockOutlook(mv, TODAY);
    expect(o.baki).toBe(10);
    expect(o.rate).toBeCloseTo(1);
    expect(o.hariLagi).toBe(10);
  });

  it('tiada jangkaan jika data kurang 3 hari', () => {
    const o = stockOutlook([{ stokId: 's', tarikh: toLocalString(TODAY), perubahan: 5, deleted: 0 }], TODAY);
    expect(o.habisPada).toBeNull();
  });
});

describe('amaran', () => {
  it('stok hampir habis dan hutang lewat', () => {
    const mv = [{ stokId: 's1', tarikh: toLocalString(addDays(TODAY, -10)), perubahan: 12, deleted: 0 }];
    for (let i = 1; i <= 10; i++) mv.push({ stokId: 's1', tarikh: toLocalString(addDays(TODAY, -i)), perubahan: -1, deleted: 0 });
    const alerts = buildAlerts({
      transaksi: [],
      stok: [{ id: 's1', nama: 'Tepung gandum', unit: 'kg', parasRendah: 0, deleted: 0 }],
      pergerakanStok: mv,
      hutang: [{ id: 'h', arah: 'mereka', nama: 'Kak Ani', jumlah: 45, tarikhJanji: dayKey(addDays(TODAY, -3)), dibayar: 0, deleted: 0 }],
      bakiAwal: 0
    }, TODAY);
    expect(alerts.map((a) => a.teks)).toEqual(expect.arrayContaining([
      'Tepung gandum dijangka habis hari Ahad',
      'Kak Ani lewat bayar RM 45.00 (3 hari)'
    ]));
  });
});

describe('format', () => {
  it('nombor WhatsApp Malaysia', () => {
    expect(telefonWa('012-345 6789')).toBe('60123456789');
    expect(telefonWa('+60 12 345 6789')).toBe('60123456789');
  });
  it('ringgit', () => {
    expect(rm(1234.5)).toBe('RM 1,234.50');
    expect(rm(-5)).toBe('-RM 5.00');
  });
});
