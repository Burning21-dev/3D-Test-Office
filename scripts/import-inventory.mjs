#!/usr/bin/env node
/**
 * Convert /data/inventory.xlsx (or .xls / .csv) into src/data/assets.json.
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

const COLUMN_ALIASES = {
  id: ['id', 'asset_id', 'id_aset', 'no', 'nomor', 'row_id'],
  code: [
    'code',
    'kode',
    'kode_aset',
    'kode_barang',
    'kode_inventaris',
    'asset_code',
    'no_inventaris',
    'inventaris',
    'nup',
    'tag',
    'sku',
  ],
  name: [
    'name',
    'nama',
    'nama_aset',
    'nama_barang',
    'asset_name',
    'barang',
    'item',
    'uraian',
    'deskripsi',
    'description',
    'perangkat',
  ],
  category: [
    'category',
    'kategori',
    'jenis',
    'jenis_barang',
    'kelompok',
    'tipe',
    'type',
    'golongan',
  ],
  brand: ['brand', 'merk', 'merek', 'merk_tipe', 'manufacturer', 'vendor', 'model', 'pabrikan'],
  serial: ['serial', 'serial_number', 'sn', 's_n', 'no_seri', 'nomor_seri', 'seri'],
  status: ['status', 'kondisi', 'condition', 'keadaan', 'state', 'kualitas'],
  notes: [
    'notes',
    'note',
    'catatan',
    'keterangan',
    'ket',
    'remarks',
    'lokasi',
    'pic',
    'penanggung_jawab',
  ],
  x: ['x', 'pos_x', 'coord_x', 'posisi_x'],
  y: ['y', 'pos_y', 'coord_y', 'posisi_y'],
  z: ['z', 'pos_z', 'coord_z', 'posisi_z'],
  position: ['position', 'posisi', 'koordinat', 'coordinates', 'coords'],
  placement: ['placement', 'posisi_simpan', 'penempatan', 'letak', 'storage_type', 'lokasi_simpan'],
  storageDetail: ['storage_detail', 'detail_simpan', 'detail_rak', 'laci', 'rak', 'drawer', 'shelf'],
  containerCode: ['container_code', 'kode_wadah', 'parent_code', 'wadah', 'induk', 'parent_asset_id'],
};

function normalizeHeader(header) {
  return String(header ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function normalizePlacement(raw) {
  const val = String(raw ?? '').trim().toLowerCase();
  if (!val) return 'surface';
  if (val.includes('drawer') || val.includes('laci')) return 'drawer';
  if (val.includes('under') || val.includes('bawah')) return 'under_desk';
  if (
    val.includes('cabinet') ||
    val.includes('lemari') ||
    val.includes('kabinet') ||
    val.includes('rak') ||
    val.includes('inside') ||
    val.includes('dalam')
  ) {
    return 'inside_cabinet';
  }
  return 'surface';
}

export function normalizeStatus(raw) {
  const val = String(raw ?? '')
    .trim()
    .toLowerCase();

  if (!val) return 'Active';

  if (
    val.includes('broken') ||
    val.includes('rusak berat') ||
    val.includes('rusak total') ||
    val === 'rusak' ||
    val === 'rb' ||
    val.includes('mati') ||
    val.includes('damaged') ||
    val.includes('faulty') ||
    val.includes('nonaktif') ||
    val.includes('tidak berfungsi') ||
    val.includes('retired')
  ) {
    return 'Broken';
  }

  if (
    val.includes('maintenance') ||
    val.includes('perawatan') ||
    val.includes('perbaikan') ||
    val.includes('servis') ||
    val.includes('service') ||
    val.includes('rusak ringan') ||
    val.includes('kurang baik') ||
    val === 'rr' ||
    val === 'kb' ||
    val.includes('repair') ||
    val.includes('pending') ||
    val.includes('warning') ||
    val.includes('cek')
  ) {
    return 'Maintenance';
  }

  return 'Active';
}

function getField(normalizedRow, fieldName) {
  const aliases = COLUMN_ALIASES[fieldName] ?? [fieldName];
  for (const alias of aliases) {
    if (alias in normalizedRow && normalizedRow[alias] !== undefined && normalizedRow[alias] !== '') {
      return normalizedRow[alias];
    }
  }
  return undefined;
}

function parseNumber(val) {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(String(val).replace(',', '.').trim());
  return Number.isFinite(num) ? Number(num.toFixed(2)) : null;
}

function parsePosition(normalizedRow) {
  const x = parseNumber(getField(normalizedRow, 'x'));
  const y = parseNumber(getField(normalizedRow, 'y'));
  const z = parseNumber(getField(normalizedRow, 'z'));
  if (x !== null && y !== null && z !== null) {
    return [x, y, z];
  }

  const rawPos = getField(normalizedRow, 'position');
  if (rawPos !== undefined) {
    if (Array.isArray(rawPos) && rawPos.length >= 3) {
      const nums = rawPos.slice(0, 3).map(parseNumber);
      if (nums.every((n) => n !== null)) return nums;
    }
    const str = String(rawPos).replace(/^\[|\]$/g, '');
    const parts = str.split(/[,;\s]+/).map(parseNumber);
    if (parts.length >= 3 && parts.slice(0, 3).every((n) => n !== null)) {
      return parts.slice(0, 3);
    }
  }

  return null;
}

/**
 * Evenly distributes fallback coordinates inside the 8m x 11m office room
 * so no two pins ever overlap.
 */
function generateSpacedPositions(count) {
  if (count <= 0) return [];
  const xMin = -3.1;
  const xMax = 3.1;
  const zMin = -4.2;
  const zMax = 4.2;

  const aspect = (xMax - xMin) / (zMax - zMin);
  const cols = Math.max(1, Math.ceil(Math.sqrt(count * aspect)));
  const rows = Math.max(1, Math.ceil(count / cols));

  const positions = [];
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const tx = cols === 1 ? 0.5 : col / (cols - 1);
    const tz = rows === 1 ? 0.5 : row / (rows - 1);
    const x = Number((xMin + tx * (xMax - xMin)).toFixed(2));
    const z = Number((zMin + tz * (zMax - zMin)).toFixed(2));
    positions.push([x, 0.85, z]);
  }
  return positions;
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
  const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  const normalizedRows = rawRows
    .map((row) => {
      const out = {};
      for (const [key, val] of Object.entries(row)) {
        out[normalizeHeader(key)] = val;
      }
      return out;
    })
    .filter((row) => Object.values(row).some((v) => String(v ?? '').trim() !== ''));

  const missingCoordIndexes = [];
  const parsedCoords = normalizedRows.map((row, index) => {
    const pos = parsePosition(row);
    if (!pos) missingCoordIndexes.push(index);
    return pos;
  });

  const fallbackPositions = generateSpacedPositions(missingCoordIndexes.length);
  const fallbackMap = new Map();
  missingCoordIndexes.forEach((rowIdx, idx) => {
    fallbackMap.set(rowIdx, fallbackPositions[idx]);
  });

  const rawContainerRefs = [];

  const assets = normalizedRows.map((row, index) => {
    const rawId = getField(row, 'id');
    const rawCode = getField(row, 'code');
    const rawName = getField(row, 'name');
    const rawCategory = getField(row, 'category');
    const rawBrand = getField(row, 'brand');
    const rawSerial = getField(row, 'serial');
    const rawStatus = getField(row, 'status');
    const rawNotes = getField(row, 'notes');
    const rawPlacement = getField(row, 'placement');
    const rawStorageDetail = getField(row, 'storageDetail');
    const rawContainerCode = getField(row, 'containerCode');

    const numStr = String(index + 1).padStart(3, '0');
    const id = rawId ? String(rawId).trim() : `asset-${numStr}`;
    const code = rawCode ? String(rawCode).trim() : `AST-${numStr}`;
    const name = rawName ? String(rawName).trim() : `Aset Kantor ${numStr}`;
    const category = rawCategory ? String(rawCategory).trim() : 'Umum';
    const brand = rawBrand ? String(rawBrand).trim() : '-';
    const serial = rawSerial ? String(rawSerial).trim() : '-';
    const status = normalizeStatus(rawStatus);
    const position = parsedCoords[index] ?? fallbackMap.get(index) ?? [0, 0.85, 0];
    const notes = rawNotes ? String(rawNotes).trim() : '';
    const placement = normalizePlacement(rawPlacement);
    const storageDetail = rawStorageDetail ? String(rawStorageDetail).trim() : '';

    rawContainerRefs.push(rawContainerCode ? String(rawContainerCode).trim() : undefined);

    return {
      id,
      code,
      name,
      category,
      brand,
      serial,
      status,
      position,
      notes,
      ...(placement !== 'surface' ? { placement } : {}),
      ...(storageDetail ? { storageDetail } : {}),
    };
  });

  const byCode = new Map(assets.map((a) => [a.code.toUpperCase(), a]));
  const byId = new Map(assets.map((a) => [a.id, a]));
  assets.forEach((asset, idx) => {
    const ref = rawContainerRefs[idx];
    if (!ref) return;
    const parent = byId.get(ref) ?? byCode.get(ref.toUpperCase());
    if (parent && parent.id !== asset.id) {
      asset.parentAssetId = parent.id;
      if (!parsedCoords[idx]) {
        asset.position = [...parent.position];
      }
      if (!asset.placement) {
        asset.placement = 'inside_cabinet';
      }
    }
  });

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(assets, null, 2)}\n`, 'utf8');

  const counts = assets.reduce(
    (acc, a) => {
      acc[a.status] = (acc[a.status] ?? 0) + 1;
      return acc;
    },
    { Active: 0, Maintenance: 0, Broken: 0 }
  );

  console.log(`Synced ${assets.length} assets from ${path.relative(ROOT_DIR, inputPath)} -> ${path.relative(ROOT_DIR, OUTPUT_PATH)}`);
  console.log(`Status summary: Active=${counts.Active}, Maintenance=${counts.Maintenance}, Broken=${counts.Broken}`);
}

main();
