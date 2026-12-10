// Fungsi bantu untuk wang dan tarikh. Tarikh disimpan sebagai rentetan waktu tempatan
// 'YYYY-MM-DDTHH:mm' supaya tidak berubah hari bila zon waktu berbeza.

const HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];

export function rm(n, { decimals = 2 } = {}) {
  const v = Number(n) || 0;
  const s = Math.abs(v).toLocaleString('en-MY', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (v < 0 ? '-RM ' : 'RM ') + s;
}

export function rmBulat(n) {
  return rm(Math.round(Number(n) || 0), { decimals: 0 });
}

const pad = (n) => String(n).padStart(2, '0');

export function toLocalString(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function dayKey(d) {
  if (typeof d === 'string') return d.slice(0, 10);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDay(key) {
  const [y, m, d] = key.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d, n) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
}

export function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

// Minggu bermula hari Isnin.
export function startOfWeek(d) {
  const x = startOfDay(d);
  const dow = (x.getDay() + 6) % 7;
  return addDays(x, -dow);
}

export function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function daysBetween(a, b) {
  return Math.round((startOfDay(b) - startOfDay(a)) / 86400000);
}

export function namaHari(d) {
  return HARI[d.getDay()];
}

export function namaBulan(d) {
  return BULAN[d.getMonth()];
}

export function tarikhPendek(d) {
  if (typeof d === 'string') d = parseDay(d);
  return `${d.getDate()} ${BULAN_PENDEK[d.getMonth()]}`;
}

export function tarikhPenuh(d) {
  if (typeof d === 'string') d = parseDay(d);
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

export function masa(s) {
  const t = s.slice(11, 16);
  if (!t) return '';
  let [h, m] = t.split(':').map(Number);
  const tempoh = h < 12 ? 'pagi' : h < 14 ? 'tengah hari' : h < 19 ? 'petang' : 'malam';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(m)} ${tempoh}`;
}

// "hari Khamis", "esok", "minggu depan" untuk amaran.
export function bilaLagi(date, today) {
  const n = daysBetween(today, date);
  if (n <= 0) return 'hari ini';
  if (n === 1) return 'esok';
  if (n < 7) return `hari ${namaHari(date)}`;
  if (n < 14) return 'minggu depan';
  return `sekitar ${tarikhPendek(date)}`;
}

export function salam(d = new Date()) {
  const h = d.getHours();
  if (h < 12) return 'Selamat pagi';
  if (h < 14) return 'Selamat tengah hari';
  if (h < 19) return 'Selamat petang';
  return 'Selamat malam';
}

export function sejakMasa(ms, now = Date.now()) {
  if (!ms) return 'belum pernah';
  const s = Math.round((now - ms) / 1000);
  if (s < 60) return 'baru sahaja';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minit lalu`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} jam lalu`;
  return `${Math.round(h / 24)} hari lalu`;
}

// Nombor telefon Malaysia untuk pautan WhatsApp: 012-345 6789 menjadi 60123456789.
export function telefonWa(t) {
  let d = String(t || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = '6' + d;
  else if (!d.startsWith('60')) d = '60' + d;
  return d;
}
