// Struktur data aplikasi. Setiap koleksi menjadi satu tab dalam Google Sheets peniaga,
// dan setiap medan menjadi satu lajur. Susunan medan di sini ialah susunan lajur.
//
// Setiap rekod ada:
//   id         pengenal unik (UUID)
//   updatedAt  masa kemas kini terakhir (milisaat), digunakan untuk gabung data antara peranti
//   deleted    1 jika dipadam (rekod tidak dibuang terus supaya padaman ikut disync)

export const COLLECTIONS = {
  transaksi: {
    sheet: 'Transaksi',
    fields: ['id', 'jenis', 'tarikh', 'jumlah', 'kategori', 'cara', 'nota', 'butiran', 'updatedAt', 'deleted'],
    numbers: ['jumlah', 'updatedAt', 'deleted']
  },
  produk: {
    sheet: 'Produk',
    fields: ['id', 'nama', 'harga', 'aktif', 'kodBar', 'gambar', 'updatedAt', 'deleted'],
    numbers: ['harga', 'aktif', 'updatedAt', 'deleted']
  },
  stok: {
    sheet: 'Stok',
    fields: ['id', 'nama', 'unit', 'parasRendah', 'updatedAt', 'deleted'],
    numbers: ['parasRendah', 'updatedAt', 'deleted']
  },
  pergerakanStok: {
    sheet: 'PergerakanStok',
    fields: ['id', 'stokId', 'tarikh', 'perubahan', 'nota', 'updatedAt', 'deleted'],
    numbers: ['perubahan', 'updatedAt', 'deleted']
  },
  hutang: {
    sheet: 'Hutang',
    fields: ['id', 'arah', 'nama', 'telefon', 'jumlah', 'tarikhJanji', 'dibayar', 'nota', 'updatedAt', 'deleted'],
    numbers: ['jumlah', 'dibayar', 'updatedAt', 'deleted']
  },
  tetapan: {
    sheet: 'Tetapan',
    fields: ['id', 'nilai', 'updatedAt', 'deleted'],
    numbers: ['updatedAt', 'deleted']
  }
};

export const COLLECTION_NAMES = Object.keys(COLLECTIONS);

export const KATEGORI_BELANJA = [
  { id: 'bahan', label: 'Bahan' },
  { id: 'sewa', label: 'Sewa' },
  { id: 'pengangkutan', label: 'Pengangkutan' },
  { id: 'gaji', label: 'Gaji' },
  { id: 'utiliti', label: 'Utiliti' },
  { id: 'lain', label: 'Lain-lain' }
];

export const CARA_BAYAR = [
  { id: 'tunai', label: 'Tunai' },
  { id: 'edompet', label: 'e-Dompet' },
  { id: 'bank', label: 'Pindahan bank' }
];

export function labelKategori(id) {
  if (id === 'jualan') return 'Jualan';
  return KATEGORI_BELANJA.find((k) => k.id === id)?.label ?? 'Lain-lain';
}

export function labelCara(id) {
  return CARA_BAYAR.find((c) => c.id === id)?.label ?? '';
}

// Tukar rekod kepada satu baris Sheets.
export function toRow(collection, record) {
  const { fields } = COLLECTIONS[collection];
  return fields.map((f) => {
    const v = record[f];
    if (v === undefined || v === null) return '';
    return v;
  });
}

// Nombor daripada sel Sheets. Sel nombor sampai sebagai nombor. Sel teks mungkin ditulis
// peniaga sebagai "RM 3.50", "1,200.50" atau "3,50".
export function toNumber(v) {
  if (typeof v === 'number') return v;
  let t = String(v ?? '').replace(/rm/gi, '').replace(/\s/g, '');
  if (/^-?\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.');
  else t = t.replace(/,/g, '');
  const n = Number(t);
  return t === '' || Number.isNaN(n) ? NaN : n;
}

function parseRow(collection, row) {
  const { fields, numbers } = COLLECTIONS[collection];
  const rec = {};
  const blank = new Set();
  fields.forEach((f, i) => {
    let v = row[i];
    if (v === undefined || v === null || String(v).trim() === '') {
      v = '';
      blank.add(f);
    }
    if (numbers.includes(f)) {
      const n = toNumber(v);
      rec[f] = Number.isNaN(n) ? 0 : n;
    } else {
      rec[f] = String(v).trim();
    }
  });
  return { rec, blank };
}

// Tukar satu baris Sheets kepada rekod. Pulangkan null jika baris tiada id.
export function fromRow(collection, row) {
  const { rec } = parseRow(collection, row);
  return rec.id ? rec : null;
}

// Koleksi yang boleh ditambah terus dalam Google Sheets. Peniaga boleh tampal senarai
// produk atau stok ke dalam tab itu tanpa lajur id; aplikasi akan beri id baharu
// dan menulisnya semula ke Sheets pada sync seterusnya.
export const TAMBAH_DALAM_SHEETS = {
  produk: { perlu: ['nama'], lalai: { aktif: 1 } },
  stok: { perlu: ['nama'], lalai: {} }
};

// Tukar semua baris satu tab kepada rekod.
// Pulangkan { recs, invalid, assigned }: invalid = baris berisi yang diabaikan,
// assigned = baris baharu yang diberi id (perlu ditulis semula ke Sheets).
export function rowsToRecords(collection, rows, { now = Date.now(), makeId } = {}) {
  const auto = TAMBAH_DALAM_SHEETS[collection];
  const recs = [];
  let invalid = 0;
  let assigned = 0;
  for (const row of rows) {
    const { rec, blank } = parseRow(collection, row);
    if (rec.id) {
      recs.push(rec);
      continue;
    }
    const berisi = row.some((v) => v !== '' && v !== undefined && v !== null && String(v).trim() !== '');
    if (!berisi) continue;
    if (auto && makeId && auto.perlu.every((f) => !blank.has(f))) {
      for (const [f, v] of Object.entries(auto.lalai)) if (blank.has(f)) rec[f] = v;
      rec.id = makeId();
      rec.updatedAt = now;
      rec.deleted = 0;
      recs.push(rec);
      assigned++;
    } else {
      invalid++;
    }
  }
  return { recs, invalid, assigned };
}
