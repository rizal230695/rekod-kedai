import { describe, it, expect } from 'vitest';
import { bacaBaris, bacaSenarai, padankan } from './senarai.js';
import { rowsToRecords, toNumber, COLLECTIONS } from './schema.js';

describe('bacaBaris: senarai produk yang ditampal', () => {
  const kes = [
    ['Nasi lemak, 3.50', 'Nasi lemak', 3.5],
    ['Nasi lemak 3.50', 'Nasi lemak', 3.5],
    ['Nasi lemak RM3.50', 'Nasi lemak', 3.5],
    ['Nasi lemak - RM 3', 'Nasi lemak', 3],
    ['2. Karipap ........ RM 1.00', 'Karipap', 1],
    ['• Kuih seri muka 50 sen', 'Kuih seri muka', 0.5],
    ['Teh tarik\t2.00', 'Teh tarik', 2],
    ['Kopi O 1,20', 'Kopi O', 1.2],
    ['100 Plus 2.50', '100 Plus', 2.5],
    ['Air mineral 1 ringgit', 'Air mineral', 1],
    ['Kek lapis 1,200.00', 'Kek lapis', 1200]
  ];
  for (const [baris, nama, harga] of kes) {
    it(`"${baris.replace('\t', '<TAB>')}"`, () => {
      expect(bacaBaris(baris)).toEqual({ nama, harga });
    });
  }

  it('baris tanpa harga dikekalkan dengan harga null', () => {
    expect(bacaBaris('7Up')).toEqual({ nama: '7Up', harga: null });
    expect(bacaBaris('Gula 1kg')).toEqual({ nama: 'Gula 1kg', harga: null });
  });

  it('abaikan baris kosong, tajuk dan nombor sahaja', () => {
    expect(bacaSenarai('Nama, Harga\n\n3.50\n---\nRoti canai 1.50')).toEqual([{ nama: 'Roti canai', harga: 1.5 }]);
  });
});

describe('padankan dengan produk sedia ada', () => {
  const sedia = [
    { id: 'a', nama: 'Nasi Lemak', harga: 3, deleted: 0 },
    { id: 'b', nama: 'Karipap', harga: 1, deleted: 0 },
    { id: 'c', nama: 'Milo kotak', harga: 2.2, kodBar: '9556001234567', deleted: 0 },
    { id: 'd', nama: 'Lama', harga: 1, deleted: 1 }
  ];
  it('tanda baru, tukar harga dan sama; gabung nama berulang', () => {
    const r = padankan(bacaSenarai('nasi lemak 3.50\nKaripap 1\nLama 2\nPopia 1\npopia 1.20'), sedia);
    expect(r.map((x) => [x.nama, x.status, x.harga])).toEqual([
      ['nasi lemak', 'harga', 3.5],
      ['Karipap', 'sama', 1],
      ['Lama', 'baru', 2],
      ['popia', 'baru', 1.2]
    ]);
    expect(r[0].produkId).toBe('a');
    expect(r[0].hargaLama).toBe(3);
  });
  it('padan ikut kod bar walaupun nama berbeza', () => {
    const r = padankan([{ nama: 'Milo 200ml', harga: 2.5, kodBar: '9556001234567' }], sedia);
    expect(r[0]).toMatchObject({ status: 'harga', produkId: 'c' });
  });
});

describe('baris yang ditambah terus dalam Google Sheets', () => {
  const f = COLLECTIONS.produk.fields; // id, nama, harga, aktif, kodBar, updatedAt, deleted
  const baris = (o) => f.map((k) => o[k] ?? '');
  let n = 0;
  const makeId = () => `baru-${++n}`;

  it('beri id kepada produk tanpa id, aktif secara lalai', () => {
    const rows = [
      baris({ id: 'x1', nama: 'Nasi lemak', harga: 3, aktif: 1, updatedAt: 5 }),
      baris({ nama: 'Kuih koci', harga: 'RM 1.20' }),
      baris({ nama: '', harga: 2 }),
      baris({})
    ];
    const r = rowsToRecords('produk', rows, { now: 99, makeId });
    expect(r.assigned).toBe(1);
    expect(r.invalid).toBe(1); // harga tanpa nama
    expect(r.recs).toHaveLength(2);
    expect(r.recs[1]).toMatchObject({ id: 'baru-1', nama: 'Kuih koci', harga: 1.2, aktif: 1, updatedAt: 99, deleted: 0 });
  });

  it('transaksi tanpa id masih diabaikan', () => {
    const rows = [COLLECTIONS.transaksi.fields.map((k) => (k === 'jumlah' ? 10 : k === 'jenis' ? 'masuk' : ''))];
    const r = rowsToRecords('transaksi', rows, { makeId });
    expect(r).toMatchObject({ assigned: 0, invalid: 1 });
  });

  it('toNumber terima format wang biasa', () => {
    expect(toNumber('RM 3.50')).toBe(3.5);
    expect(toNumber('1,200.50')).toBe(1200.5);
    expect(toNumber('3,50')).toBe(3.5);
    expect(Number.isNaN(toNumber('abc'))).toBe(true);
  });
});
