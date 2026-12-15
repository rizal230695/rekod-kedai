import { useEffect } from 'react';
import { useStore, init } from './lib/store.js';
import { Toast, useRoute } from './components/ui.jsx';
import { OfflineGate, ReconnectGate } from './components/Gate.jsx';
import Daftar from './screens/Daftar.jsx';
import Utama from './screens/Utama.jsx';
import Rekod from './screens/Rekod.jsx';
import Transaksi from './screens/Transaksi.jsx';
import Laporan from './screens/Laporan.jsx';
import Ramalan from './screens/Ramalan.jsx';
import Stok from './screens/Stok.jsx';
import Hutang from './screens/Hutang.jsx';
import Produk from './screens/Produk.jsx';
import ProdukImport from './screens/ProdukImport.jsx';
import Tetapan from './screens/Tetapan.jsx';

const SCREENS = {
  utama: Utama,
  rekod: Rekod,
  transaksi: Transaksi,
  laporan: Laporan,
  ramalan: Ramalan,
  stok: Stok,
  hutang: Hutang,
  produk: Produk,
  'produk-import': ProdukImport,
  tetapan: Tetapan
};

export default function App() {
  const ready = useStore((s) => s.ready);
  const akaun = useStore((s) => s.akaun);
  const online = useStore((s) => s.online);
  const syncStatus = useStore((s) => s.sync.status);
  const syncMessage = useStore((s) => s.sync.message);
  const { path, params } = useRoute();

  useEffect(() => {
    init().catch((e) => console.error(e));
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);

  if (!ready) return <div className="app"><div className="empty" style={{ marginTop: 80 }}>Memuatkan...</div></div>;

  const Screen = SCREENS[path] || Utama;
  let content;
  if (!online) content = <OfflineGate />;
  else if (akaun?.mode === 'google' && syncStatus === 'perlu-sambung') content = <ReconnectGate message={syncMessage} />;
  else if (!akaun) content = <Daftar />;
  else content = <Screen key={path + JSON.stringify(params)} params={params} />;
  return (
    <div className="app">
      {content}
      <Toast />
    </div>
  );
}
