// Sambungan ke Google: log masuk (Google Identity Services), Google Drive dan Google Sheets.
//
// Skop yang diminta:
//   drive.file  akses HANYA kepada fail yang dicipta oleh aplikasi ini. Aplikasi tidak boleh
//               membaca fail lain dalam Drive peniaga. Skop ini tidak memerlukan penilaian
//               keselamatan berbayar daripada Google.
//   openid email  untuk memaparkan akaun mana yang disambung.
//
// Tiada server: token akses disimpan dalam memori pelayar sahaja.

import { COLLECTIONS, COLLECTION_NAMES } from './schema.js';

export const CLIENT_ID = import.meta.env?.VITE_GOOGLE_CLIENT_ID || '';
export const googleConfigured = () => Boolean(CLIENT_ID);

const SKOP_DRIVE = 'https://www.googleapis.com/auth/drive.file';
const SCOPES = `${SKOP_DRIVE} openid email`;
export const MESEJ_TIADA_DRIVE =
  'Kebenaran Google Drive tidak diberi, jadi rekod tidak boleh disimpan. Sila sambung semula dan tanda petak kebenaran Google Drive sebelum tekan Continue.';
const DRIVE = 'https://www.googleapis.com/drive/v3';
const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
const APP_KEY = 'rekodkedai';
const MAX_SANDARAN = 8;

let tokenClient = null;
let accessToken = null;
let expiresAt = 0;
let pending = null;
// true selepas peniaga tidak menanda petak Drive: permintaan seterusnya paksa skrin kebenaran dipapar semula.
let driveDitolak = false;

// Google kini membenarkan peniaga menyahtanda kebenaran satu per satu. Token tetap diberi walaupun
// petak Drive tidak ditanda, jadi skop dalam respons perlu disemak.
export function adaSkopDrive(scope) {
  return String(scope || '').split(/\s+/).includes(SKOP_DRIVE);
}

function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Tidak dapat memuatkan log masuk Google. Semak sambungan internet.'));
    document.head.appendChild(s);
  });
}

// interactive = true bila peniaga menekan butang (popup dibenarkan pelayar).
export async function signIn({ interactive = true, hint } = {}) {
  if (!CLIENT_ID) throw new Error('Client ID Google belum ditetapkan.');
  await loadGis();
  if (!tokenClient) {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPES,
      callback: () => {}
    });
  }
  return new Promise((resolve, reject) => {
    pending = { resolve, reject };
    tokenClient.callback = (resp) => {
      if (resp.error) {
        pending?.reject(new Error(resp.error_description || resp.error));
      } else if (!adaSkopDrive(resp.scope)) {
        driveDitolak = true;
        accessToken = null;
        expiresAt = 0;
        pending?.reject(new TiadaKebenaranDrive(MESEJ_TIADA_DRIVE));
      } else {
        driveDitolak = false;
        accessToken = resp.access_token;
        expiresAt = Date.now() + (Number(resp.expires_in) || 3600) * 1000 - 60000;
        pending?.resolve(accessToken);
      }
      pending = null;
    };
    tokenClient.error_callback = (err) => {
      pending?.reject(new Error(err?.message || 'Log masuk dibatalkan.'));
      pending = null;
    };
    const prompt = !interactive ? '' : driveDitolak ? 'consent' : 'select_account';
    tokenClient.requestAccessToken({ prompt, login_hint: hint });
  });
}

export function hasValidToken() {
  return Boolean(accessToken) && Date.now() < expiresAt;
}

export function signOut() {
  if (accessToken && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(accessToken, () => {});
  }
  accessToken = null;
  expiresAt = 0;
}

export class NeedsSignIn extends Error {}
export class TiadaKebenaranDrive extends NeedsSignIn {}

// Ralat 403 "Request had insufficient authentication scopes" daripada API Google.
export function skopTidakCukup(j) {
  const e = j?.error;
  if (!e) return false;
  const sebab = (e.details || []).some((d) => d?.reason === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT')
    || (e.errors || []).some((d) => d?.reason === 'insufficientPermissions');
  return sebab || /insufficient authentication scopes/i.test(e.message || '');
}

// Permintaan ke Google dengan token. Pulangkan Response yang berjaya, atau baling ralat.
async function authFetch(url, { method = 'GET', query, headers = {}, body } = {}) {
  if (!hasValidToken()) throw new NeedsSignIn('Sila sambung semula akaun Google.');
  const u = new URL(url);
  if (query) for (const [k, v] of Object.entries(query)) {
    if (Array.isArray(v)) v.forEach((x) => u.searchParams.append(k, x));
    else if (v !== undefined) u.searchParams.set(k, v);
  }
  const res = await fetch(u, { method, headers: { Authorization: `Bearer ${accessToken}`, ...headers }, body });
  if (res.status === 401) {
    accessToken = null;
    throw new NeedsSignIn('Sesi Google tamat. Sila sambung semula.');
  }
  if (!res.ok) {
    let msg = `Ralat Google (${res.status})`;
    let j = null;
    try {
      j = await res.json();
      if (j.error?.message) msg += `: ${j.error.message}`;
    } catch { /* abaikan */ }
    if (res.status === 403 && skopTidakCukup(j)) {
      // Token tanpa skop Drive (contohnya diberi sebelum semakan dalam signIn wujud).
      accessToken = null;
      expiresAt = 0;
      driveDitolak = true;
      throw new TiadaKebenaranDrive(MESEJ_TIADA_DRIVE);
    }
    const e = new Error(msg);
    e.status = res.status;
    throw e;
  }
  return res;
}

async function api(url, { method = 'GET', body, query } = {}) {
  const res = await authFetch(url, {
    method,
    query,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  if (res.status === 204) return null;
  return res.json();
}

export async function getEmail() {
  const j = await api('https://www.googleapis.com/oauth2/v3/userinfo');
  return j.email || '';
}

async function findByAppProperty(value, extraQ = '') {
  const q = `appProperties has { key='${APP_KEY}' and value='${value}' } and trashed = false${extraQ}`;
  const j = await api(`${DRIVE}/files`, {
    query: { q, fields: 'files(id,name,createdTime)', orderBy: 'createdTime desc', spaces: 'drive', pageSize: 100 }
  });
  return j.files || [];
}

async function createFile(meta) {
  return api(`${DRIVE}/files`, { method: 'POST', query: { fields: 'id,name' }, body: meta });
}

// Cari fail data peniaga, atau cipta yang baru (dengan folder "Rekod Kedai").
export async function findOrCreateSpreadsheet(namaKedai) {
  const existing = await findByAppProperty('data');
  if (existing.length) {
    await ensureSheets(existing[0].id);
    return { id: existing[0].id, created: false };
  }
  const folder = await getOrCreateFolder();
  const file = await createFile({
    name: `Rekod Kedai${namaKedai ? ' - ' + namaKedai : ''}`,
    mimeType: 'application/vnd.google-apps.spreadsheet',
    parents: [folder],
    appProperties: { [APP_KEY]: 'data' }
  });
  await ensureSheets(file.id, { fresh: true });
  return { id: file.id, created: true };
}

async function getOrCreateFolder() {
  const found = await findByAppProperty('folder');
  if (found.length) return found[0].id;
  const f = await createFile({
    name: 'Rekod Kedai',
    mimeType: 'application/vnd.google-apps.folder',
    appProperties: { [APP_KEY]: 'folder' }
  });
  return f.id;
}

// Pastikan setiap koleksi ada tab sendiri dengan baris tajuk.
async function ensureSheets(spreadsheetId, { fresh = false } = {}) {
  const info = await api(`${SHEETS}/${spreadsheetId}`, { query: { fields: 'sheets.properties' } });
  const existing = info.sheets.map((s) => s.properties);
  const titles = new Set(existing.map((p) => p.title));
  const wanted = COLLECTION_NAMES.map((c) => COLLECTIONS[c].sheet);
  const missing = wanted.filter((t) => !titles.has(t));
  if (!missing.length) return;

  const requests = missing.map((title) => ({
    addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } }
  }));
  const res = await api(`${SHEETS}/${spreadsheetId}:batchUpdate`, { method: 'POST', body: { requests } });

  const follow = [];
  res.replies.forEach((r) => {
    const sheetId = r.addSheet.properties.sheetId;
    // Baris tajuk dilindungi dengan amaran sahaja: peniaga masih boleh mengubahnya,
    // tetapi Google akan memberi amaran dahulu.
    follow.push({
      addProtectedRange: {
        protectedRange: {
          range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
          description: 'Tajuk lajur Rekod Kedai. Jangan ubah supaya aplikasi boleh membaca data.',
          warningOnly: true
        }
      }
    });
  });
  if (fresh) {
    // Buang tab kosong lalai ("Sheet1" atau "Helaian1") bagi fail baharu.
    for (const p of existing) if (!wanted.includes(p.title)) follow.push({ deleteSheet: { sheetId: p.sheetId } });
  }
  if (follow.length) await api(`${SHEETS}/${spreadsheetId}:batchUpdate`, { method: 'POST', body: { requests: follow } });

  await api(`${SHEETS}/${spreadsheetId}/values:batchUpdate`, {
    method: 'POST',
    body: {
      valueInputOption: 'RAW',
      data: missing.map((title) => {
        const c = COLLECTION_NAMES.find((n) => COLLECTIONS[n].sheet === title);
        return { range: `${title}!A1`, values: [COLLECTIONS[c].fields] };
      })
    }
  });
}

// Baca semua tab. Pulangkan { [koleksi]: [[nilai lajur ikut susunan schema], ...] }.
// Lajur dipadankan ikut tajuk, jadi aplikasi masih berfungsi jika peniaga menyusun semula lajur.
export async function readAll(spreadsheetId) {
  const ranges = COLLECTION_NAMES.map((c) => COLLECTIONS[c].sheet);
  const j = await api(`${SHEETS}/${spreadsheetId}/values:batchGet`, {
    query: { ranges, valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'FORMATTED_STRING' }
  });
  const out = {};
  COLLECTION_NAMES.forEach((c, i) => {
    const values = j.valueRanges?.[i]?.values || [];
    const header = (values[0] || []).map((h) => String(h).trim());
    const { fields } = COLLECTIONS[c];
    const idx = fields.map((f) => header.indexOf(f));
    out[c] = values.slice(1).map((row) => idx.map((k) => (k >= 0 ? row[k] : '')));
  });
  return out;
}

// Tulis semua tab. Data ditulis dahulu, kemudian baris lebihan di bawahnya dikosongkan,
// supaya fail tidak pernah kosong jika sambungan terputus di tengah jalan.
export async function writeAll(spreadsheetId, rowsByCollection) {
  const data = COLLECTION_NAMES.map((c) => ({
    range: `${COLLECTIONS[c].sheet}!A1`,
    values: [COLLECTIONS[c].fields, ...rowsByCollection[c]]
  }));
  await api(`${SHEETS}/${spreadsheetId}/values:batchUpdate`, {
    method: 'POST',
    body: { valueInputOption: 'RAW', data }
  });
  const ranges = COLLECTION_NAMES.map((c) => `${COLLECTIONS[c].sheet}!A${rowsByCollection[c].length + 2}:Z`);
  await api(`${SHEETS}/${spreadsheetId}/values:batchClear`, { method: 'POST', body: { ranges } });
}

// Gambar produk: fail JPEG kecil dalam folder "Rekod Kedai". Pulangkan id fail Drive.
export async function uploadGambar(blob, nama) {
  const folder = await getOrCreateFolder();
  const meta = { name: `Gambar produk - ${nama || 'tanpa nama'}.jpg`, mimeType: 'image/jpeg', parents: [folder], appProperties: { [APP_KEY]: 'gambar' } };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
  form.append('file', blob);
  const res = await authFetch('https://www.googleapis.com/upload/drive/v3/files', {
    method: 'POST',
    query: { uploadType: 'multipart', fields: 'id' },
    body: form
  });
  return (await res.json()).id;
}

export async function downloadGambar(fileId) {
  const res = await authFetch(`${DRIVE}/files/${fileId}`, { query: { alt: 'media' } });
  return res.blob();
}

export async function deleteFile(fileId) {
  await authFetch(`${DRIVE}/files/${fileId}`, { method: 'DELETE' });
}

export function spreadsheetUrl(id) {
  return `https://docs.google.com/spreadsheets/d/${id}/edit`;
}

// Sandaran: salinan penuh fail data dalam folder yang sama. Hanya 8 salinan terbaru disimpan.
export async function makeBackup(spreadsheetId) {
  const folder = await getOrCreateFolder();
  const d = new Date();
  const label = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const copy = await api(`${DRIVE}/files/${spreadsheetId}/copy`, {
    method: 'POST',
    query: { fields: 'id,name,createdTime' },
    body: { name: `Sandaran Rekod Kedai ${label}`, parents: [folder], appProperties: { [APP_KEY]: 'backup' } }
  });
  const all = await findByAppProperty('backup');
  for (const old of all.slice(MAX_SANDARAN)) {
    await api(`${DRIVE}/files/${old.id}`, { method: 'DELETE' });
  }
  return copy;
}

export async function listBackups() {
  return findByAppProperty('backup');
}
