// Gambar produk untuk butang di skrin jualan.
//
// Setiap gambar dikecilkan kepada JPEG segi empat 240 piksel (biasanya 10 hingga 20 KB).
// Mod Google: fail disimpan dalam folder "Rekod Kedai" di Drive peniaga, dan lajur `gambar`
// dalam tab Produk menyimpan id fail itu. Peranti lain memuat turun gambar sekali dan
// menyimpannya dalam IndexedDB. Mod demo: gambar disimpan dalam pelayar sahaja dengan id
// "local:...", dan dimuat naik ke Drive bila peniaga menyambung akaun Google.
import * as db from './db.js';
import * as g from './google.js';
import { getState, update, newId } from './store.js';

const SAIZ = 240;
export const isTempatan = (id) => String(id).startsWith('local:');

export async function buatThumbnail(file) {
  const bmp = await createImageBitmap(file);
  const sisi = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = SAIZ;
  canvas.height = SAIZ;
  canvas.getContext('2d').drawImage(bmp, (bmp.width - sisi) / 2, (bmp.height - sisi) / 2, sisi, sisi, 0, 0, SAIZ, SAIZ);
  bmp.close?.();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gambar tidak dapat diproses.'))), 'image/jpeg', 0.8));
}

const urlCache = new Map(); // id gambar -> object URL
const sedangMuat = new Map(); // id gambar -> Promise

// Pulangkan URL gambar untuk <img>, atau '' jika tiada.
export function muatGambar(id) {
  if (!id) return Promise.resolve('');
  if (urlCache.has(id)) return Promise.resolve(urlCache.get(id));
  if (sedangMuat.has(id)) return sedangMuat.get(id);
  const p = (async () => {
    let blob = await db.getGambar(id);
    if (!blob && !isTempatan(id) && getState().akaun?.mode === 'google' && g.hasValidToken()) {
      blob = await g.downloadGambar(id);
      await db.putGambar(id, blob);
    }
    if (!blob) return '';
    const url = URL.createObjectURL(blob);
    urlCache.set(id, url);
    return url;
  })()
    .catch(() => '')
    .finally(() => sedangMuat.delete(id));
  sedangMuat.set(id, p);
  return p;
}

async function simpanBlob(blob, nama) {
  const id = getState().akaun?.mode === 'google' ? await g.uploadGambar(blob, nama) : `local:${newId()}`;
  await db.putGambar(id, blob);
  return id;
}

async function buangFail(id) {
  if (!id) return;
  await db.delGambar(id).catch(() => {});
  if (urlCache.has(id)) {
    URL.revokeObjectURL(urlCache.get(id));
    urlCache.delete(id);
  }
  if (!isTempatan(id) && getState().akaun?.mode === 'google') await g.deleteFile(id).catch(() => {});
}

// Letak atau tukar gambar produk. Gambar lama dipadam.
export async function letakGambar(produkId, file) {
  const p = getState().data.produk.find((x) => x.id === produkId);
  if (!p) return;
  const blob = await buatThumbnail(file);
  const id = await simpanBlob(blob, p.nama);
  await update('produk', produkId, { gambar: id });
  if (p.gambar && p.gambar !== id) await buangFail(p.gambar);
}

export async function buangGambar(produkId) {
  const p = getState().data.produk.find((x) => x.id === produkId);
  if (!p?.gambar) return;
  await update('produk', produkId, { gambar: '' });
  await buangFail(p.gambar);
}

// Selepas peniaga menyambung Google: naikkan gambar yang dibuat dalam mod demo.
export async function naikGambarTempatan() {
  if (getState().akaun?.mode !== 'google') return;
  for (const p of getState().data.produk) {
    if (p.deleted || !p.gambar || !isTempatan(p.gambar)) continue;
    const blob = await db.getGambar(p.gambar);
    if (!blob) {
      await update('produk', p.id, { gambar: '' });
      continue;
    }
    const id = await g.uploadGambar(blob, p.nama);
    await db.putGambar(id, blob);
    await update('produk', p.id, { gambar: id });
    await db.delGambar(p.gambar);
  }
}
