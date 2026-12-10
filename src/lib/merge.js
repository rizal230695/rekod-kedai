// Gabung rekod dalam peranti dengan rekod dalam Google Sheets.
// Peraturan: bagi setiap id, rekod dengan updatedAt paling baru menang.
// Ini membolehkan peniaga guna dua peranti (contohnya telefon dan komputer)
// tanpa kehilangan rekod, selagi mereka tidak mengubah rekod yang sama pada masa yang sama.

export function mergeRecords(local, remote) {
  const byId = new Map();
  for (const r of remote) byId.set(r.id, r);
  let remoteChanged = false;
  let localChanged = false;

  for (const l of local) {
    const r = byId.get(l.id);
    if (!r) {
      byId.set(l.id, l);
      remoteChanged = true;
    } else if ((l.updatedAt || 0) > (r.updatedAt || 0)) {
      byId.set(l.id, l);
      remoteChanged = true;
    } else if ((r.updatedAt || 0) > (l.updatedAt || 0)) {
      localChanged = true;
    } else if (!sameRecord(l, r)) {
      // Masa sama tetapi isi berbeza (jarang berlaku, contohnya diubah manual dalam Sheets).
      // Simpan versi Sheets supaya pembetulan manual peniaga dihormati.
      localChanged = true;
    }
  }

  const localIds = new Set(local.map((l) => l.id));
  for (const r of remote) if (!localIds.has(r.id)) localChanged = true;

  const merged = [...byId.values()];
  return { merged, remoteChanged, localChanged };
}

function sameRecord(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) if (String(a[k] ?? '') !== String(b[k] ?? '')) return false;
  return true;
}
