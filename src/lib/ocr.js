// Baca teks daripada gambar menu atau senarai harga (OCR) dengan Tesseract.js (lesen Apache 2.0).
// Gambar diproses dalam telefon dan tidak dihantar ke mana-mana server. Yang dimuat turun hanyalah
// fail enjin dan model bahasa (dari CDN jsDelivr) pada kali pertama ciri ini digunakan;
// pelayar menyimpannya untuk kegunaan seterusnya.

const SAIZ_MAKS = 2000; // piksel, sisi paling panjang. Gambar telefon yang lebih besar dikecilkan supaya pantas.

async function sediaGambar(file) {
  const bmp = await createImageBitmap(file);
  const skala = Math.min(1, SAIZ_MAKS / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * skala);
  canvas.height = Math.round(bmp.height * skala);
  const ctx = canvas.getContext('2d');
  ctx.filter = 'grayscale(1) contrast(1.2)';
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  return canvas;
}

// onProgress(peratus 0 hingga 100, mesej)
export async function bacaGambar(file, onProgress = () => {}) {
  onProgress(0, 'Menyediakan pembaca gambar...');
  const [{ createWorker }, gambar] = await Promise.all([import('tesseract.js'), sediaGambar(file)]);
  const logger = (m) => {
    if (m.status === 'recognizing text') onProgress(Math.round(m.progress * 100), 'Membaca teks dalam gambar...');
    else if (m.status && m.status.includes('load')) onProgress(0, 'Memuat turun model bahasa (sekali sahaja)...');
  };
  let worker;
  try {
    worker = await createWorker(['msa', 'eng'], 1, { logger });
  } catch {
    // Model bahasa Melayu gagal dimuat turun: guna model Inggeris sahaja (huruf Rumi yang sama).
    worker = await createWorker('eng', 1, { logger });
  }
  try {
    const { data } = await worker.recognize(gambar);
    return data.text || '';
  } finally {
    await worker.terminate();
  }
}
