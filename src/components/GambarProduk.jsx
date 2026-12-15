import { useEffect, useState } from 'react';
import { muatGambar } from '../lib/gambar.js';

// Papar gambar produk. Tiada apa dipaparkan jika produk tiada gambar atau gambar gagal dimuat.
export default function GambarProduk({ id, className = '', alt = '' }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let hidup = true;
    setUrl('');
    muatGambar(id).then((u) => hidup && setUrl(u));
    return () => {
      hidup = false;
    };
  }, [id]);
  if (!id) return null;
  if (!url) return <span className={`${className} gambar-kosong`} aria-hidden="true" />;
  return <img src={url} alt={alt} className={className} loading="lazy" />;
}
