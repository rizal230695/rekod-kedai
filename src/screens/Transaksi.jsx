import { useMemo, useState } from 'react';
import TxItem from '../components/TxItem.jsx';
import Icon from '../components/Icon.jsx';
import { Top, toast } from '../components/ui.jsx';
import { useStore, aktif, remove } from '../lib/store.js';
import { dayKey, namaHari, tarikhPenuh, rm } from '../lib/format.js';

const PAGE = 60;

export default function Transaksi() {
  const all = useStore((s) => s.data.transaksi);
  const [limit, setLimit] = useState(PAGE);
  const [confirmId, setConfirmId] = useState(null);

  const groups = useMemo(() => {
    const list = aktif(all).sort((a, b) => b.tarikh.localeCompare(a.tarikh)).slice(0, limit);
    const map = new Map();
    for (const t of list) {
      const k = dayKey(t.tarikh);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(t);
    }
    return [...map.entries()];
  }, [all, limit]);
  const total = aktif(all).length;

  async function padam(t) {
    await remove('transaksi', t.id);
    setConfirmId(null);
    toast('Rekod dipadam');
  }

  return (
    <div className="screen">
      <Top title="Semua transaksi" sub={`${total} rekod`} />
      {!groups.length && <div className="card empty">Belum ada rekod.</div>}
      {groups.map(([k, list]) => {
        const net = list.reduce((s, t) => s + (t.jenis === 'masuk' ? 1 : -1) * Number(t.jumlah), 0);
        return (
          <div key={k} className="stack">
            <div className="between">
              <span style={{ fontSize: 13, fontWeight: 700 }}>{namaHari(new Date(k + 'T00:00'))}, {tarikhPenuh(k)}</span>
              <span className={`small ${net >= 0 ? 'pos' : 'neg'}`} style={{ fontWeight: 600 }}>Bersih {rm(net)}</span>
            </div>
            <div className="list">
              {list.map((t) => (
                <div key={t.id}>
                  <TxItem
                    t={t}
                    right={
                      <button className="icon-btn" style={{ border: 'none' }} aria-label="Padam rekod" onClick={() => setConfirmId(confirmId === t.id ? null : t.id)}>
                        <Icon name="trash" size={18} color="var(--muted)" />
                      </button>
                    }
                  />
                  {confirmId === t.id && (
                    <div className="between" style={{ padding: '0 14px 12px' }}>
                      <span className="small">Padam rekod ini?</span>
                      <div className="row" style={{ gap: 6 }}>
                        <button className="btn ghost small" onClick={() => setConfirmId(null)}>Batal</button>
                        <button className="btn danger small" onClick={() => padam(t)}>Padam</button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
      {total > limit && <button className="btn ghost" onClick={() => setLimit(limit + PAGE)}>Tunjuk lagi</button>}
    </div>
  );
}
