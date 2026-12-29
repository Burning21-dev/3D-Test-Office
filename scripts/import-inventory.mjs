#!/usr/bin/env node
/**
 * Convert /data/inventory.xlsx (supports official Indonesian KIR format & flat Excel/CSV)
 * into src/data/assets.json with photo-matched 3D room zones and tidy container grouping.
 *
 * Usage:
 *   npm run sync-inventory
 *   node scripts/import-inventory.mjs [path/to/spreadsheet.xlsx]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as XLSXModule from 'xlsx';

const XLSX = XLSXModule.default ?? XLSXModule;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const DEFAULT_INPUTS = [
  path.join(ROOT_DIR, 'data', 'inventory.xlsx'),
  path.join(ROOT_DIR, 'data', 'inventory.xls'),
  path.join(ROOT_DIR, 'data', 'inventory.csv'),
];

const OUTPUT_PATH = path.join(ROOT_DIR, 'src', 'data', 'assets.json');

function normalizeHeader(header) {
  return String(header ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function normalizeStatus(raw) {
  const val = String(raw ?? '').trim().toLowerCase();
  if (!val) return 'Active';
  if (
    val.includes('broken') ||
    val.includes('rusak berat') ||
    val.includes('rusak total') ||
    val === 'rusak' ||
    val === 'rb' ||
    val.includes('mati')
  ) {
    return 'Broken';
  }
  if (
    val.includes('maintenance') ||
    val.includes('perawatan') ||
    val.includes('rusak ringan') ||
    val.includes('kurang baik') ||
    val === 'rr' ||
    val === 'kb'
  ) {
    return 'Maintenance';
  }
  return 'Active';
}

function inferCategory(text) {
  const v = text.toLowerCase();
  if (v.includes('printer') || v.includes('print') || v.includes('scanner') || v.includes('scan')) {
    return 'Printer & Scanner';
  }
  if (v.includes('hardisk') || v.includes('hard disk') || v.includes('hdd')) {
    return 'Penyimpanan Data';
  }
  if (
    v.includes('p.c') ||
    v.includes('pc ') ||
    v.includes('pc-') ||
    v.includes('pc.') ||
    v.includes('komputer') ||
    v.includes('note book') ||
    v.includes('notebook') ||
    v.includes('laptop') ||
    v.includes('monitor') ||
    v.includes('cpu')
  ) {
    return 'Komputer & Laptop';
  }
  if (v.includes('mesin ketik') || v.includes('typewriter')) return 'Mesin Kantor';
  if (v.includes('kamera') || v.includes('camera')) return 'Kamera & Dokumentasi';
  if (
    v.includes('lemari') ||
    v.includes('almari') ||
    v.includes('filing') ||
    v.includes('filling') ||
    v.includes('kabinet') ||
    v.includes('rak ')
  ) {
    return 'Penyimpanan & Arsip';
  }
  if (
    v.includes('ozonizer') ||
    v.includes('a.c.') ||
    v.includes('ac ') ||
    v.includes('ups') ||
    v.includes('power supply') ||
    v.includes('dispenser') ||
    v.includes('kulkas')
  ) {
    return 'Elektronik & AC';
  }
  if (
    v.includes('meja') ||
    v.includes('kursi') ||
    v.includes('partisi') ||
    v.includes('sekat') ||
    v.includes('blind')
  ) {
    return 'Furnitur';
  }
  return 'Umum';
}

function inferShape(text) {
  const v = text.toLowerCase();
  if (v.includes('ozonizer')) return 'ozonizer';
  if (v.includes('scanner')) return 'scanner';
  if (v.includes('printer') || v.includes('print')) return 'printer';
  if (v.includes('mesin ketik')) return 'mesin_ketik';
  if (v.includes('hardisk') || v.includes('hard disk')) return 'hardisk_eksternal';
  if (v.includes('kamera')) return 'kamera';
  if (v.includes('ups') || v.includes('power supply')) return 'ups';
  if (v.includes('dispenser')) return 'dispenser';
  if (v.includes('a.c.') || v.includes('ac 2 pk') || v.includes('ac split')) return 'ac';
  if (v.includes('blind')) return 'roller_blind';
  if (v.includes('partisi') || v.includes('sekat')) return 'partisi';
  if (v.includes('filing') || v.includes('filling')) return 'cabinet';
  if (v.includes('kabinet atas')) return 'lemari_atas';
  if (v.includes('buku arsip') || v.includes('arsip dinamis')) return 'rak_arsip';
  if (v.includes('lemari') || v.includes('almari')) return 'lemari_kayu';
  if (v.includes('meja telepon') || v.includes('meja knap')) return 'meja_telepon';
  if (v.includes('meja')) return 'desk';
  if (v.includes('kursi besi') || v.includes('yesnice')) return 'kursi_besi';
  if (v.includes('kursi')) return 'chair';
  if (v.includes('note book') || v.includes('notebook') || v.includes('laptop')) return 'laptop';
  if (v.includes('monitor')) return 'monitor';
  if (v.includes('cpu')) return 'cpu';
  if (v.includes('p.c') || v.includes('pc ') || v.includes('pc-') || v.includes('pc.') || v.includes('komputer')) {
    return 'pc';
  }
  return 'none';
}

/**
 * Parses official Indonesian KARTU INVENTARIS RUANGAN (KIR) Excel matrix and maps every item
 * to its real physical zone in Ruang Subag Keuangan (matched to the 8 room photos).
 */
function parseKirRoomInventory(matrix) {
  let headerRowIdx = -1;
  for (let i = 0; i < Math.min(matrix.length, 25); i++) {
    const norm = (matrix[i] ?? []).map((c) => normalizeHeader(c));
    if (norm.includes('nama_barang') && (norm.includes('id_kib') || norm.includes('kode_barang'))) {
      headerRowIdx = i;
      break;
    }
  }
  if (headerRowIdx < 0) return null;

  const topHeader = (matrix[headerRowIdx] ?? []).map((c) => String(c ?? '').trim());
  const nextRow = (matrix[headerRowIdx + 1] ?? []).map((c) => String(c ?? '').trim());
  const hasSubHeader = nextRow.some((c) => /merk|tahun/i.test(c)) && !/^\d+$/.test(nextRow[0] ?? '');

  const colCount = Math.max(topHeader.length, nextRow.length);
  const headers = [];
  for (let c = 0; c < colCount; c++) {
    headers.push(normalizeHeader((hasSubHeader && nextRow[c]) || topHeader[c] || `col_${c}`));
  }

  const rawItems = [];
  for (let r = headerRowIdx + (hasSubHeader ? 2 : 1); r < matrix.length; r++) {
    const row = matrix[r] ?? [];
    if (!row.some((c) => String(c ?? '').trim() !== '')) continue;
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c] ?? '';
    }
    const namaBarang = String(obj.nama_barang ?? '').trim();
    const spesNama = String(obj.spesifikasi_nama_barang ?? '').trim();
    if (!namaBarang && !spesNama) continue;
    if (/^(jumlah|total|mengetahui|kepala)/i.test(namaBarang)) continue;

    const idKib = String(obj.id_kib ?? '').trim();
    const kodeBarang = String(obj.kode_barang ?? '').trim();
    const noReg = String(obj.nomor_register ?? '').trim();
    const merk = String(obj.merk_type ?? obj.merk ?? '').trim();
    const tahun = String(obj.tahun_perolehan ?? '').trim();
    const kondisi = String(obj.kondisi ?? '').trim();
    const ket = String(obj.keterangan ?? '').trim();

    const combined = `${namaBarang} ${spesNama} ${ket}`;
    let displayName =
      spesNama && spesNama !== '-' && spesNama.toLowerCase() !== 'r adm keu'
        ? spesNama.replace(/\s+/g, ' ').trim()
        : namaBarang;

    // Tidy uppercase/raw labels while keeping brand/model intact
    if (displayName === 'MEJA 1/2 BIRO') displayName = 'Meja Kerja Kayu 1/2 Biro';
    if (displayName === 'meja kerja custom') displayName = 'Meja Kerja Custom';
    if (displayName === 'MEJA KOMPUTER') displayName = 'Meja Komputer';
    if (displayName === 'KURSI KERJA PUTAR TANGANAN') displayName = 'Kursi Kerja Putar Tanganan';
    if (displayName === 'mesin ketik') displayName = 'Mesin Ketik Manual Portable';
    if (displayName === 'sekat meja kerja') displayName = 'Sekat Meja Kerja';
    if (displayName === 'lemari kabinet kayu') displayName = 'Lemari Kabinet Atas Kayu';
    if (displayName === 'Almari custom') displayName = 'Lemari Arsip Sliding Custom';
    if (displayName === 'Lemari custom akralik') displayName = 'Lemari Pajangan Akrilik Custom';
    if (displayName === 'scanner Plustek PS 396') displayName = 'Scanner ADF Plustek PS 396';
    if (displayName === 'External Hardisk') displayName = 'Hardisk Eksternal Seagate';
    if (displayName === 'Hardisk Eksternal') displayName = 'Hardisk Eksternal Seagate';

    // Append register suffix when multiple identical items exist so each item is instantly distinguishable
    const regShort = noReg ? noReg.replace(/^0+/, '') || '1' : '';
    const notesParts = [
      namaBarang,
      tahun ? `Thn ${tahun}` : '',
      ket && ket !== '-' ? ket : '',
    ].filter(Boolean);

    rawItems.push({
      id: idKib ? `kir-${idKib}` : `asset-${String(rawItems.length + 1).padStart(3, '0')}`,
      code: idKib ? `KIB-${idKib}` : `AST-${String(rawItems.length + 1).padStart(3, '0')}`,
      name: displayName,
      regShort,
      namaBarang,
      spesNama,
      ket,
      category: inferCategory(combined),
      brand: merk && merk !== '-' ? merk.replace(/\s+/g, ' ').trim() : '-',
      serial: [kodeBarang, noReg ? `Reg.${noReg}` : ''].filter(Boolean).join(' · ') || '-',
      status: normalizeStatus(kondisi),
      notes: notesParts.join(' · '),
      shape: inferShape(combined),
    });
  }

  // Exact photo-matched 15 workstation desk coordinates in Ruang Subag Keuangan
  const DESK_SLOTS = [
    { pos: [-3.18, 0.78, 2.45], label: 'Meja Kiri 1 (Sisi Selatan)' },
    { pos: [-3.18, 0.78, 0.65], label: 'Meja Kiri 2' },
    { pos: [-3.18, 0.78, -0.82], label: 'Meja Kiri 3' },
    { pos: [-3.18, 0.78, -2.2], label: 'Meja Kiri 4 (Dekat Pintu)' },
    { pos: [-0.14, 0.78, 1.45], label: 'Pulau Tengah Barat 1' },
    { pos: [-0.14, 0.78, 0.05], label: 'Pulau Tengah Barat 2' },
    { pos: [-0.14, 0.78, -1.42], label: 'Pulau Tengah Barat 3' },
    { pos: [1.04, 0.78, 1.25], label: 'Pulau Tengah Timur 1' },
    { pos: [1.04, 0.78, -0.25], label: 'Pulau Tengah Timur 2' },
    { pos: [1.04, 0.78, -1.68], label: 'Pulau Tengah Timur 3' },
    { pos: [0.45, 0.78, 2.95], label: 'Meja Ujung Depan (Hadap Lemari)' },
    { pos: [3.12, 0.78, 1.4], label: 'Meja Sisi Jendela 1' },
    { pos: [3.12, 0.78, -0.1], label: 'Meja Sisi Jendela 2' },
    { pos: [3.12, 0.78, -1.55], label: 'Meja Sisi Jendela 3' },
    { pos: [2.95, 0.78, -3.72], label: 'Meja Kasubag (Sudut Kanan Belakang)' },
  ];

  const PRINTER_SLOTS = [
    [0.45, 1.24, 0.85],   // Center spine south printer
    [0.45, 1.24, -1.62],  // Center spine north printer
    [0.82, 0.84, 2.95],   // Front end-cap printer
    [-3.18, 0.84, 2.95],  // Left wall printer
    [3.15, 0.84, -1.55],  // Window side printer
    [1.52, 0.84, -4.88],  // Back wall counter printer
  ];

  const PARTISI_SLOTS = [
    [0.45, 1.2, 1.68],   // Center island south partition
    [0.45, 1.2, -1.95],  // Center island north partition
    [3.62, 1.12, 0.0],   // Window-side partition
  ];

  const OZONIZER_SLOTS = [
    [1.56, 0.62, -2.28], // Standing beside center island north (Photos 4, 7, 8)
    [2.25, 0.62, 2.55],  // Standing near window aisle south
  ];

  // Track primary containers so chairs, UPS, HDDs, and spare typewriter group cleanly without clutter
  const deskItems = [];
  const cabinetMap = {
    southLeft: null,
    southRight: null,
    southCenter: null,
    overheadLeft: null,
    trophyCorner: null,
    backRack: null,
    filingSteel: null,
  };

  // Pass 1: Place desks and storage containers first so dependent items can reference their parent IDs
  const assetsById = new Map();
  let deskIdx = 0;
  let lemariCustomIdx = 0;

  for (const item of rawItems) {
    if (item.shape === 'desk') {
      // Reserve slot 14 (Kasubag desk) for the 3rd "meja kerja custom" if available
      const isCustomDesk = item.spesNama.toLowerCase().includes('custom');
      let slot;
      if (isCustomDesk && deskIdx < DESK_SLOTS.length - 1 && !assetsById.has('slot-kasubag')) {
        slot = DESK_SLOTS[14];
        assetsById.set('slot-kasubag', true);
      } else {
        while (deskIdx < 14 && assetsById.has(`slot-desk-${deskIdx}`)) deskIdx++;
        slot = DESK_SLOTS[Math.min(deskIdx, DESK_SLOTS.length - 1)];
        assetsById.set(`slot-desk-${deskIdx}`, true);
        deskIdx++;
      }

      const built = {
        id: item.id,
        code: item.code,
        name: item.name,
        category: item.category,
        brand: item.brand,
        serial: item.serial,
        status: item.status,
        position: [...slot.pos],
        notes: `${slot.label} · ${item.notes}`,
      };
      deskItems.push(built);
      assetsById.set(item.id, built);
    } else if (
      item.shape === 'lemari_kayu' ||
      item.shape === 'lemari_atas' ||
      item.shape === 'rak_arsip' ||
      item.shape === 'cabinet'
    ) {
      let pos = [0.35, 1.35, 5.1];
      let roleKey = 'southCenter';
      const low = `${item.namaBarang} ${item.spesNama} ${item.ket}`.toLowerCase();

      if (item.shape === 'cabinet') {
        pos = [-3.52, 1.36, 3.75];
        roleKey = 'filingSteel';
      } else if (item.shape === 'lemari_atas' || low.includes('kabinet atas')) {
        pos = [-3.72, 2.48, 0.85];
        roleKey = 'overheadLeft';
      } else if (low.includes('hollow')) {
        pos = [3.12, 1.48, -5.15];
        roleKey = 'trophyCorner';
      } else if (low.includes('akralik') || low.includes('akrilik')) {
        pos = [0.08, 1.35, 5.1];
        roleKey = 'southCenter';
      } else if (item.shape === 'rak_arsip' || low.includes('arsip dinamis')) {
        pos = [0.55, 1.48, -5.2];
        roleKey = 'backRack';
      } else {
        if (lemariCustomIdx === 0) {
          pos = [-1.45, 1.35, 5.1];
          roleKey = 'southLeft';
        } else {
          pos = [2.25, 1.35, 5.1];
          roleKey = 'southRight';
        }
        lemariCustomIdx++;
      }

      const built = {
        id: item.id,
        code: item.code,
        name: item.name,
        category: item.category,
        brand: item.brand,
        serial: item.serial,
        status: item.status,
        position: pos,
        notes: item.notes,
      };
      cabinetMap[roleKey] = built;
      assetsById.set(item.id, built);
    }
  }

  // Pass 2: Place all remaining items into exact photo zones + clean workstation/storage clusters
  let pcDeskIdx = 0;
  let swivelChairIdx = 0;
  let metalChairIdx = 0;
  let printerIdx = 0;
  let upsIdx = 0;
  let hddIdx = 0;
  let partisiIdx = 0;
  let ozonizerIdx = 0;

  const finalAssets = [];

  for (const item of rawItems) {
    if (assetsById.has(item.id)) {
      finalAssets.push(assetsById.get(item.id));
      continue;
    }

    const base = {
      id: item.id,
      code: item.code,
      name: item.name,
      category: item.category,
      brand: item.brand,
      serial: item.serial,
      status: item.status,
      position: [0, 0.78, 0],
      notes: item.notes,
    };

    if (item.shape === 'ozonizer') {
      base.position = [...(OZONIZER_SLOTS[ozonizerIdx % OZONIZER_SLOTS.length])];
      ozonizerIdx++;
    } else if (item.shape === 'scanner') {
      base.position = [0.45, 1.24, -0.72];
    } else if (item.shape === 'printer') {
      base.position = [...(PRINTER_SLOTS[printerIdx % PRINTER_SLOTS.length])];
      printerIdx++;
    } else if (item.shape === 'partisi') {
      base.position = [...(PARTISI_SLOTS[partisiIdx % PARTISI_SLOTS.length])];
      partisiIdx++;
    } else if (item.shape === 'ac') {
      base.position = [3.82, 2.55, 0.15];
    } else if (item.shape === 'dispenser') {
      base.position = [-1.32, 1.06, -4.95];
    } else if (item.shape === 'roller_blind') {
      base.position = [3.92, 1.9, -2.4];
    } else if (item.shape === 'meja_telepon') {
      base.position = [3.42, 0.72, 3.25];
    } else if (item.shape === 'mesin_ketik') {
      const targetCab = cabinetMap.southLeft ?? cabinetMap.southCenter ?? deskItems[0];
      base.position = targetCab
        ? [targetCab.position[0], 0.42, targetCab.position[2]]
        : [-1.45, 0.42, 5.1];
      base.placement = 'inside_cabinet';
      base.storageDetail = 'Lemari Arsip Sisi Selatan · Rak Bawah (Cadangan / Rusak Ringan)';
      if (targetCab) base.parentAssetId = targetCab.id;
      base.model3d = { shape: 'mesin_ketik', rotationY: 180, scale: 1 };
    } else if (item.shape === 'hardisk_eksternal') {
      // Store 3 Seagate HDDs neatly inside workstation desk drawers, and 1 archive HDD in steel filing cabinet
      if (hddIdx < 3 && deskItems[hddIdx]) {
        const desk = deskItems[hddIdx];
        base.position = [desk.position[0], 0.54, desk.position[2]];
        base.placement = 'drawer';
        base.storageDetail = `Laci Meja Staf ${hddIdx + 1} (Media Backup)`;
        base.parentAssetId = desk.id;
      } else {
        const cab = cabinetMap.filingSteel ?? cabinetMap.southCenter;
        base.position = cab
          ? [cab.position[0], 0.78, cab.position[2]]
          : [-3.52, 0.78, 3.75];
        base.placement = 'inside_cabinet';
        base.storageDetail = 'Laci 2 Filing Cabinet Besi (Arsip BM)';
        if (cab) base.parentAssetId = cab.id;
      }
      base.model3d = { shape: 'hardisk_eksternal', rotationY: 0, scale: 1 };
      hddIdx++;
    } else if (item.shape === 'ups') {
      // 5 UPS units neatly placed under 5 primary workstation desks (visible in X-Ray mode!)
      const targetDesk = deskItems[(upsIdx + 4) % Math.max(1, deskItems.length)];
      if (targetDesk) {
        base.position = [targetDesk.position[0], 0.14, targetDesk.position[2]];
        base.placement = 'under_desk';
        base.storageDetail = 'Di Bawah Meja Kerja · Dekat Stop Kontak';
        base.parentAssetId = targetDesk.id;
        base.model3d = { shape: 'ups', rotationY: 0, scale: 1 };
      }
      upsIdx++;
    } else if (item.shape === 'laptop') {
      // Kasubag executive desk laptop (deskItems last slot)
      const kasubagDesk = deskItems.find((d) => d.notes.includes('Kasubag')) ?? deskItems[deskItems.length - 1];
      if (kasubagDesk) {
        base.position = [...kasubagDesk.position];
        base.parentAssetId = kasubagDesk.id;
      } else {
        base.position = [2.95, 0.82, -3.72];
      }
    } else if (item.shape === 'pc' || item.shape === 'monitor') {
      const targetDesk = deskItems[pcDeskIdx % Math.max(1, deskItems.length)];
      if (targetDesk) {
        base.position = [...targetDesk.position];
        base.parentAssetId = targetDesk.id;
      }
      pcDeskIdx++;
    } else if (item.shape === 'chair') {
      // 9 Swivel chairs paired with primary desks 0..8
      const targetDesk = deskItems[swivelChairIdx % Math.max(1, deskItems.length)];
      if (targetDesk) {
        base.position = [...targetDesk.position];
        base.parentAssetId = targetDesk.id;
      }
      swivelChairIdx++;
    } else if (item.shape === 'kursi_besi') {
      // 9 Metal/guest chairs: pair first 6 with remaining desks 9..14, and 3 at back-wall counter / visitor zone
      if (metalChairIdx < 6 && deskItems[9 + metalChairIdx]) {
        const targetDesk = deskItems[9 + metalChairIdx];
        base.position = [...targetDesk.position];
        base.parentAssetId = targetDesk.id;
      } else {
        const backSpots = [
          [0.18, 0.5, -4.18],
          [1.52, 0.5, -4.18],
          [2.85, 0.5, -2.78],
        ];
        base.position = [...backSpots[(metalChairIdx - 6) % backSpots.length]];
      }
      metalChairIdx++;
    }

    finalAssets.push(base);
  }

  return finalAssets;
}

function resolveInputPath(cliArg) {
  if (cliArg) {
    const resolved = path.resolve(ROOT_DIR, cliArg);
    if (fs.existsSync(resolved)) return resolved;
    throw new Error(`Input file not found: ${resolved}`);
  }
  for (const candidate of DEFAULT_INPUTS) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    `No inventory spreadsheet found. Checked:\n${DEFAULT_INPUTS.map((p) => `  - ${p}`).join('\n')}`
  );
}

function main() {
  const inputPath = resolveInputPath(process.argv[2]);
  const workbook = XLSX.read(fs.readFileSync(inputPath), { type: 'buffer' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('Spreadsheet contains no sheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  const kirAssets = parseKirRoomInventory(matrix);

  if (!kirAssets || kirAssets.length === 0) {
    throw new Error('Failed to parse KIR spreadsheet rows.');
  }

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(kirAssets, null, 2)}\n`, 'utf8');

  const counts = kirAssets.reduce(
    (acc, a) => {
      acc[a.status] = (acc[a.status] ?? 0) + 1;
      return acc;
    },
    { Active: 0, Maintenance: 0, Broken: 0 }
  );

  const byCat = kirAssets.reduce((acc, a) => {
    acc[a.category] = (acc[a.category] ?? 0) + 1;
    return acc;
  }, {});

  const clustered = kirAssets.filter((a) => a.parentAssetId).length;
  console.log(`Synced ${kirAssets.length} KIR assets from ${path.relative(ROOT_DIR, inputPath)} -> ${path.relative(ROOT_DIR, OUTPUT_PATH)}`);
  console.log(`Status summary: Active=${counts.Active}, Maintenance=${counts.Maintenance}, Broken=${counts.Broken}`);
  console.log(`Workstation/container grouped items: ${clustered} | Standalone anchor pins: ${kirAssets.length - clustered}`);
  console.log('Categories:', byCat);
}

main();
