import { useEffect, useRef, useState } from 'react';
import { kesan, dapatkanPengesan } from '../lib/kodbar.js';

// Pengimbas kod bar. Kamera belakang dibuka bila komponen dipaparkan dan ditutup bila ditutup.
// berterusan = true: terus mengimbas selepas setiap kod (untuk skrin jualan dan tambah banyak produk).
// Kod yang sama diabaikan selama 1.5 saat supaya satu imbasan tidak dikira dua kali.
export default function Pengimbas({ onKod, berterusan = false, nota = '' }) {
  const video = useRef(null);
  const akhir = useRef({ kod: '', masa: 0 });
  const onKodRef = useRef(onKod);
  onKodRef.current = onKod;
  const [status, setStatus] = useState('mula'); // mula | kamera | ralat | siap
  const [ralat, setRalat] = useState('');

  function terima(kod) {
    if (!kod) return false;
    const now = Date.now();
    if (kod === akhir.current.kod && now - akhir.current.masa < 1500) return false;
    akhir.current = { kod, masa: now };
    navigator.vibrate?.(60);
    onKodRef.current(kod);
    return true;
  }

  useEffect(() => {
    let stream = null;
    let timer = null;
    let hidup = true;
    let sibuk = false;

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('tiada-kamera');
        const [s] = await Promise.all([
          navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false }),
          dapatkanPengesan()
        ]);
        if (!hidup) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        video.current.srcObject = s;
        await video.current.play();
        setStatus('kamera');
        timer = setInterval(async () => {
          if (sibuk || !video.current || video.current.readyState < 2) return;
          sibuk = true;
          try {
            const kod = await kesan(video.current);
            if (terima(kod) && !berterusan) {
              clearInterval(timer);
              setStatus('siap');
            }
          } catch {
            // bingkai gagal dibaca; cuba bingkai seterusnya
          } finally {
            sibuk = false;
          }
        }, 250);
      } catch (e) {
        if (!hidup) return;
        setStatus('ralat');
        setRalat(
          e?.name === 'NotAllowedError'
            ? 'Kebenaran kamera ditolak. Benarkan kamera dalam tetapan pelayar, atau pilih gambar kod bar di bawah.'
            : 'Kamera tidak dapat dibuka pada peranti ini. Anda boleh pilih gambar kod bar di bawah.'
        );
      }
    })();

    return () => {
      hidup = false;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [berterusan]);

  async function dariGambar(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const bmp = await createImageBitmap(file);
      const kod = await kesan(bmp);
      if (kod) terima(kod);
      else setRalat('Tiada kod bar dijumpai dalam gambar itu. Cuba gambar yang lebih dekat dan terang.');
    } catch {
      setRalat('Gambar tidak dapat dibaca.');
    }
  }

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="pengimbas" style={{ display: status === 'ralat' ? 'none' : 'block' }}>
        <video ref={video} muted playsInline />
        <div className="pengimbas-garis" aria-hidden="true" />
        {status === 'mula' && <div className="pengimbas-teks">Membuka kamera...</div>}
      </div>
      {status === 'kamera' && <span className="small">Halakan kamera ke kod bar. {nota}</span>}
      {ralat && <div className="alert">{ralat}</div>}
      <label className="btn ghost small" style={{ alignSelf: 'flex-start' }}>
        Pilih gambar kod bar
        <input type="file" accept="image/*" onChange={dariGambar} style={{ display: 'none' }} />
      </label>
    </div>
  );
}
