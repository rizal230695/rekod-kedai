// Data contoh untuk mencuba aplikasi dalam mod demo: 60 hari jualan dan belanja,
// dengan jualan lebih tinggi pada hujung minggu supaya ramalan corak mingguan boleh dilihat.
// Nama dan angka adalah rekaan untuk demonstrasi sahaja.
import { getState, setTetapan, newId, replaceData } from './store.js';
import * as db from './db.js';
import { addDays, toLocalString } from './format.js';

export async function isiDataContoh() {
  const now = Date.now();
  const rec = (f) => ({ id: newId(), ...f, updatedAt: now, deleted: 0 });

  const produk = [
    rec({ nama: 'Nasi lemak', harga: 3, aktif: 1 }),
    rec({ nama: 'Kuih lapis', harga: 1.5, aktif: 1 }),
    rec({ nama: 'Karipap', harga: 1, aktif: 1 }),
    rec({ nama: 'Seri muka', harga: 1.5, aktif: 1 }),
    rec({ nama: 'Onde-onde', harga: 1, aktif: 1 }),
    rec({ nama: 'Air kotak', harga: 1.2, aktif: 1 })
  ];
  const stok = [
    rec({ nama: 'Tepung gandum', unit: 'kg', parasRendah: 5 }),
    rec({ nama: 'Santan', unit: 'kotak', parasRendah: 6 }),
    rec({ nama: 'Gula', unit: 'kg', parasRendah: 5 })
  ];

  // Penjana nombor rawak berbiji tetap supaya data sama setiap kali.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const transaksi = [];
  const pergerakan = [];
  const today = new Date();
  stok.forEach((s, i) => pergerakan.push(rec({ stokId: s.id, tarikh: toLocalString(addDays(today, -60)), perubahan: [12, 30, 30][i], nota: 'Stok awal' })));

  for (let d = 60; d >= 1; d--) {
    const day = addDays(today, -d);
    const dow = day.getDay();
    // Tambah stok setiap 7 hari (sebelum semakan hari tutup, supaya tidak terlangkau).
    if (d % 7 === 0) stok.forEach((s, i) => pergerakan.push(rec({ stokId: s.id, tarikh: toLocalString(day), perubahan: [7, 8, 3][i], nota: 'Tambah stok' })));
    if (dow === 5) continue; // tutup hari Jumaat
    const f = dow === 0 || dow === 6 ? 1.6 : 1;
    const butiran = produk.map((p, i) => ({ produkId: p.id, nama: p.nama, harga: p.harga, qty: Math.round([25, 20, 30, 15, 20, 10][i] * f * (0.8 + rnd() * 0.4)) }));
    const jumlah = Math.round(butiran.reduce((s, b) => s + b.qty * b.harga, 0) * 100) / 100;
    day.setHours(11, 0);
    transaksi.push(rec({ jenis: 'masuk', tarikh: toLocalString(day), jumlah, kategori: 'jualan', cara: rnd() < 0.7 ? 'tunai' : 'edompet', nota: '', butiran: JSON.stringify(butiran) }));
    day.setHours(7, 30);
    transaksi.push(rec({ jenis: 'keluar', tarikh: toLocalString(day), jumlah: Math.round(jumlah * (0.45 + rnd() * 0.1)), kategori: 'bahan', cara: 'tunai', nota: 'Beli bahan', butiran: '' }));
    stok.forEach((s, i) => pergerakan.push(rec({ stokId: s.id, tarikh: toLocalString(day), perubahan: -Math.round([1, 1, 0.5][i] * f * 10) / 10, nota: 'Guna' })));
  }
  for (const m of [60, 30]) {
    const day = addDays(today, -m);
    day.setHours(9, 0);
    transaksi.push(rec({ jenis: 'keluar', tarikh: toLocalString(day), jumlah: 900, kategori: 'sewa', cara: 'bank', nota: 'Sewa gerai', butiran: '' }));
  }

  const hutang = [
    rec({ arah: 'mereka', nama: 'Kak Ani', telefon: '', jumlah: 45, tarikhJanji: toLocalString(addDays(today, -3)).slice(0, 10), dibayar: 0, nota: '' }),
    rec({ arah: 'mereka', nama: 'Restoran Pak Mat', telefon: '', jumlah: 320, tarikhJanji: toLocalString(addDays(today, 4)).slice(0, 10), dibayar: 0, nota: '' }),
    rec({ arah: 'saya', nama: 'Pembekal santan', telefon: '', jumlah: 96, tarikhJanji: toLocalString(addDays(today, 5)).slice(0, 10), dibayar: 0, nota: '' })
  ];

  const s = getState();
  await db.putMany('produk', produk);
  await db.putMany('stok', stok);
  await db.putMany('pergerakanStok', pergerakan);
  await db.putMany('transaksi', transaksi);
  await db.putMany('hutang', hutang);
  // Muat semula keadaan daripada IndexedDB.
  const data = { ...s.data };
  for (const c of ['produk', 'stok', 'pergerakanStok', 'transaksi', 'hutang']) data[c] = await db.getAll(c);
  replaceData(data);
  if (!Number(s.data.tetapan.find((t) => t.id === 'bakiAwal')?.nilai)) await setTetapan('bakiAwal', 2000);
}
