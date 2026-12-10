// Jana ikon PNG aplikasi (192 dan 512 piksel) tanpa pakej luar.
// Ikon: petak teal dengan bumbung kedai dan bar carta putih. Jalankan: npm run icons
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(out, { recursive: true });

const TEAL = [15, 118, 110];
const WHITE = [255, 255, 255];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size) {
  // Koordinat dalam unit 0..1; bentuk diletak dalam zon selamat 80% untuk ikon maskable.
  const inRect = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const pixel = (u, v) => {
    // Bumbung (trapezium)
    if (v >= 0.26 && v <= 0.36) {
      const t = (v - 0.26) / 0.1;
      if (u >= 0.3 - 0.06 * t && u <= 0.7 + 0.06 * t) return WHITE;
    }
    // Bar carta
    if (inRect(u, v, 0.3, 0.56, 0.38, 0.72)) return WHITE;
    if (inRect(u, v, 0.46, 0.48, 0.54, 0.72)) return WHITE;
    if (inRect(u, v, 0.62, 0.42, 0.7, 0.72)) return WHITE;
    if (inRect(u, v, 0.26, 0.74, 0.74, 0.77)) return WHITE;
    return TEAL;
  };
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b] = pixel((x + 0.5) / size, (y + 0.5) / size);
      const i = y * (size * 3 + 1) + 1 + x * 3;
      raw[i] = r; raw[i + 1] = g; raw[i + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

for (const s of [192, 512]) {
  writeFileSync(join(out, `icon-${s}.png`), png(s));
  console.log(`icons/icon-${s}.png`);
}
