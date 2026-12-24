// Keadaan aplikasi dan sync.
//
// Aplikasi WAJIB ada internet (keputusan projek, 11 Dis 2026). Bila tiada talian, App.jsx
// mengunci skrin. Setiap perubahan ditulis ke memori dan IndexedDB (salinan cache untuk
// buka aplikasi dengan pantas), kemudian terus dihantar ke Google Sheets kurang sesaat
// selepas itu. Perubahan yang dibuat serentak dihantar bersama dalam satu sync
// (2 hingga 3 panggilan API), jauh di bawah had Google.

import { useSyncExternalStore } from 'react';
import { COLLECTIONS, COLLECTION_NAMES, rowsToRecords, toRow } from './schema.js';
import * as db from './db.js';
import * as g from './google.js';
import { mergeRecords } from './merge.js';
import { toLocalString } from './format.js';

const SYNC_DELAY_MS = 600;
const SYNC_INTERVAL_MS = 5 * 60 * 1000;
const BACKUP_EVERY_MS = 7 * 24 * 60 * 60 * 1000;

const emptyData = () => Object.fromEntries(COLLECTION_NAMES.map((c) => [c, []]));

let state = {
  ready: false,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  akaun: null, // { mode: 'demo' | 'google', email, spreadsheetId }
  data: emptyData(),
  sync: { status: 'idle', lastSync: 0, lastBackup: 0, message: '' }
};

const listeners = new Set();
function set(patch) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
function setSync(patch) {
  set({ sync: { ...state.sync, ...patch } });
}

export function useStore(selector = (s) => s) {
  return selector(useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => state));
}
export const getState = () => state;

// Rekod yang belum dipadam sahaja.
export function aktif(list) {
  return list.filter((r) => !r.deleted);
}

export function tetapan(key, fallback = '') {
  const r = state.data.tetapan.find((t) => t.id === key && !t.deleted);
  return r ? r.nilai : fallback;
}

// ---------- Mula ----------

let initStarted = false;

export async function init() {
  if (initStarted) return; // React StrictMode memanggil kesan dua kali semasa pembangunan
  initStarted = true;
  const akaun = (await db.getMeta('akaun')) || null;
  const syncMeta = (await db.getMeta('sync')) || {};
  const data = emptyData();
  for (const c of COLLECTION_NAMES) data[c] = await db.getAll(c);
  set({ ready: true, akaun, data, sync: { ...state.sync, lastSync: syncMeta.lastSync || 0, lastBackup: syncMeta.lastBackup || 0 } });

  window.addEventListener('online', () => {
    set({ online: true });
    scheduleSync(300);
  });
  window.addEventListener('offline', () => {
    set({ online: false });
    setSync({ status: 'luar-talian' });
  });
  setInterval(() => scheduleSync(0), SYNC_INTERVAL_MS);

  if (akaun?.mode === 'google') {
    // Cuba sambung semula tanpa popup. Jika pelayar menghalang, peniaga akan nampak butang "Sambung semula".
    g.signIn({ interactive: false, hint: akaun.email })
      .then(() => scheduleSync(0))
      .catch((e) => setSync({ status: 'perlu-sambung', message: e instanceof g.TiadaKebenaranDrive ? e.message : '' }));
  }
}

export async function setupDemo(namaKedai) {
  const akaun = { mode: 'demo', email: '', spreadsheetId: '' };
  await db.setMeta('akaun', akaun);
  set({ akaun });
  if (namaKedai) await setTetapan('namaKedai', namaKedai);
}

export async function setupGoogle(namaKedai) {
  await g.signIn({ interactive: true });
  const email = await g.getEmail().catch(() => '');
  const { id, created } = await g.findOrCreateSpreadsheet(namaKedai);
  const akaun = { mode: 'google', email, spreadsheetId: id };
  await db.setMeta('akaun', akaun);
  set({ akaun });
  // Fail sedia ada (contohnya peniaga tukar telefon): tarik data dahulu sebelum menulis apa-apa.
  if (namaKedai && created) await setTetapan('namaKedai', namaKedai);
  await syncNow();
  if (namaKedai && !tetapan('namaKedai')) await setTetapan('namaKedai', namaKedai);
}

export async function reconnect() {
  const akaun = state.akaun;
  try {
    await g.signIn({ interactive: true, hint: akaun?.email });
  } catch (e) {
    // Papar sebab sebenar (contohnya petak Drive tidak ditanda) pada butang "Sambung semula".
    if (e instanceof g.TiadaKebenaranDrive) setSync({ status: 'perlu-sambung', message: e.message });
    throw e;
  }
  await syncNow();
}

// Tukar daripada mod demo kepada Google Drive. Rekod demo dibawa bersama.
// Gambar produk mod demo dinaikkan oleh pemanggil (naikGambarTempatan dalam gambar.js), kerana
// gambar.js mengimport store.js dan import balik dari sini akan membentuk kitaran.
export async function upgradeToGoogle() {
  await setupGoogle(tetapan('namaKedai'));
}

export async function logout() {
  g.signOut();
  await db.clearDevice();
  set({ akaun: null, data: emptyData(), sync: { status: 'idle', lastSync: 0, lastBackup: 0, message: '' } });
}

// ---------- Ubah data ----------

let changeCounter = 0;

async function save(collection, records) {
  const map = new Map(state.data[collection].map((r) => [r.id, r]));
  for (const r of records) map.set(r.id, r);
  set({ data: { ...state.data, [collection]: [...map.values()] } });
  await db.putMany(collection, records);
  changeCounter++;
  scheduleSync(SYNC_DELAY_MS);
}

// Ganti data dalam memori selepas tulisan pukal ke IndexedDB (contohnya data contoh).
export function replaceData(data) {
  set({ data });
  changeCounter++;
  scheduleSync(SYNC_DELAY_MS);
}

export function newId() {
  return crypto.randomUUID();
}

export async function add(collection, fields) {
  const rec = { id: newId(), ...fields, updatedAt: Date.now(), deleted: 0 };
  await save(collection, [rec]);
  return rec;
}

// Tambah banyak rekod sekali gus (contohnya senarai produk yang ditampal). Satu sync sahaja.
export async function addMany(collection, list) {
  const now = Date.now();
  const recs = list.map((fields) => ({ id: newId(), ...fields, updatedAt: now, deleted: 0 }));
  if (recs.length) await save(collection, recs);
  return recs;
}

export async function updateMany(collection, patches) {
  const now = Date.now();
  const recs = [];
  for (const { id, ...patch } of patches) {
    const old = state.data[collection].find((r) => r.id === id);
    if (old) recs.push({ ...old, ...patch, updatedAt: now });
  }
  if (recs.length) await save(collection, recs);
}

export async function update(collection, id, patch) {
  const old = state.data[collection].find((r) => r.id === id);
  if (!old) return;
  await save(collection, [{ ...old, ...patch, updatedAt: Date.now() }]);
}

export async function remove(collection, id) {
  await update(collection, id, { deleted: 1 });
}

export async function setTetapan(key, nilai) {
  const old = state.data.tetapan.find((t) => t.id === key);
  await save('tetapan', [{ ...(old || {}), id: key, nilai: String(nilai), updatedAt: Date.now(), deleted: 0 }]);
}

// Rekod pergerakan stok dan, jika ada, kurangkan stok automatik.
export async function addStokMovement(stokId, perubahan, nota = '') {
  return add('pergerakanStok', { stokId, tarikh: toLocalString(new Date()), perubahan: Number(perubahan), nota });
}

// ---------- Sync ----------

let timer = null;
let running = false;

export function scheduleSync(delay = SYNC_DELAY_MS) {
  if (state.akaun?.mode !== 'google') return;
  clearTimeout(timer);
  timer = setTimeout(() => syncNow().catch(() => {}), delay);
}

function sortForSheet(collection, recs) {
  if (collection === 'transaksi' || collection === 'pergerakanStok') {
    return [...recs].sort((a, b) => String(a.tarikh).localeCompare(String(b.tarikh)));
  }
  return recs;
}

export async function syncNow() {
  const akaun = state.akaun;
  if (akaun?.mode !== 'google' || running) return;
  if (!navigator.onLine) return setSync({ status: 'luar-talian' });
  if (!g.hasValidToken()) return setSync({ status: 'perlu-sambung' });

  running = true;
  setSync({ status: 'menyegerak', message: '' });
  try {
    const startCounter = changeCounter;
    const remoteRows = await g.readAll(akaun.spreadsheetId);

    let needWrite = false;
    let invalidTotal = 0;
    const merged = {};
    for (const c of COLLECTION_NAMES) {
      // Baris yang ditambah terus dalam Sheets tanpa id diberi id di sini, kemudian ditulis semula.
      const { recs, invalid, assigned } = rowsToRecords(c, remoteRows[c], { makeId: newId });
      invalidTotal += invalid;
      const m = mergeRecords(state.data[c], recs);
      merged[c] = m.merged;
      if (m.remoteChanged || assigned) needWrite = true;
    }
    set({ data: merged });
    for (const c of COLLECTION_NAMES) await db.replaceAll(c, merged[c]);

    if (needWrite) {
      const rows = Object.fromEntries(COLLECTION_NAMES.map((c) => [c, sortForSheet(c, merged[c]).map((r) => toRow(c, r))]));
      await g.writeAll(akaun.spreadsheetId, rows);
    }

    const now = Date.now();
    let lastBackup = state.sync.lastBackup;
    if (now - lastBackup > BACKUP_EVERY_MS && merged.transaksi.length) {
      await g.makeBackup(akaun.spreadsheetId);
      lastBackup = now;
    }
    await db.setMeta('sync', { lastSync: now, lastBackup });
    setSync({
      status: 'ok',
      lastSync: now,
      lastBackup,
      message: invalidTotal ? `${invalidTotal} baris dalam Google Sheets diabaikan kerana maklumat tidak lengkap. Untuk produk dan stok, pastikan lajur nama diisi.` : ''
    });
    if (changeCounter !== startCounter) scheduleSync(SYNC_DELAY_MS);
  } catch (e) {
    if (e instanceof g.NeedsSignIn) setSync({ status: 'perlu-sambung', message: e.message });
    else if (!navigator.onLine || e instanceof TypeError) {
      // TypeError daripada fetch = sambungan gagal (contohnya WiFi tanpa internet sebenar).
      set({ online: false });
      setSync({ status: 'luar-talian' });
    } else setSync({ status: 'ralat', message: e.message });
  } finally {
    running = false;
  }
}

// Semak semula sambungan bila peniaga tekan "Cuba lagi" pada skrin tiada internet.
export async function checkOnline() {
  if (!navigator.onLine) return set({ online: false });
  if (state.akaun?.mode === 'google') {
    set({ online: true });
    await syncNow();
    return;
  }
  try {
    // Mod demo: semak capaian ke Google dengan permintaan ringan.
    await fetch('https://www.googleapis.com/generate_204', { mode: 'no-cors', cache: 'no-store' });
    set({ online: true });
  } catch {
    set({ online: false });
  }
}

export async function backupNow() {
  if (state.akaun?.mode !== 'google') throw new Error('Sandaran ke Google Drive hanya tersedia selepas sambung akaun Google.');
  await syncNow();
  await g.makeBackup(state.akaun.spreadsheetId);
  const lastBackup = Date.now();
  await db.setMeta('sync', { lastSync: state.sync.lastSync, lastBackup });
  setSync({ lastBackup });
}

export const listBackups = () => g.listBackups();

// Pulihkan data daripada salinan sandaran. Semua rekod semasa digantikan dengan isi sandaran.
// Rekod yang tiada dalam sandaran ditanda dipadam supaya peranti lain juga ikut dipulihkan.
export async function restoreBackup(backupId) {
  const rows = await g.readAll(backupId);
  const now = Date.now();
  const data = {};
  for (const c of COLLECTION_NAMES) {
    const { recs } = rowsToRecords(c, rows[c], { makeId: newId });
    const ids = new Set(recs.map((r) => r.id));
    const restored = recs.map((r) => ({ ...r, updatedAt: now }));
    const gone = state.data[c].filter((r) => !ids.has(r.id)).map((r) => ({ ...r, deleted: 1, updatedAt: now }));
    data[c] = [...restored, ...gone];
  }
  set({ data });
  for (const c of COLLECTION_NAMES) await db.replaceAll(c, data[c]);
  const out = Object.fromEntries(COLLECTION_NAMES.map((c) => [c, sortForSheet(c, data[c]).map((r) => toRow(c, r))]));
  await g.writeAll(state.akaun.spreadsheetId, out);
  setSync({ status: 'ok', lastSync: Date.now() });
}

// Eksport CSV untuk dibuka dalam Excel atau diberi kepada akauntan.
export function exportCsv(collection) {
  const fields = COLLECTIONS[collection].fields.filter((f) => f !== 'deleted');
  const rows = aktif(state.data[collection]);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [fields.map(esc).join(','), ...rows.map((r) => fields.map((f) => esc(r[f])).join(','))];
  return '﻿' + lines.join('\r\n');
}
