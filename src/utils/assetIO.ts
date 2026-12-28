import * as XLSX from 'xlsx';
import type { AssetItem, AssetStatus, Vec3 } from '../types/asset';

const COLUMN_ALIASES: Record<string, string[]> = {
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
};

function normalizeHeader(header: string): string {
  return String(header ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function normalizeStatus(raw: unknown): AssetStatus {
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

function parseNum(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const parsed = Number(String(val).replace(',', '.').trim());
  return Number.isFinite(parsed) ? Number(parsed.toFixed(2)) : null;
}

export function generateSpacedPositions(count: number): Vec3[] {
  if (count <= 0) return [];
  const xMin = -3.1;
  const xMax = 3.1;
  const zMin = -4.2;
  const zMax = 4.2;

  const aspect = (xMax - xMin) / (zMax - zMin);
  const cols = Math.max(1, Math.ceil(Math.sqrt(count * aspect)));
  const rows = Math.max(1, Math.ceil(count / cols));

  const positions: Vec3[] = [];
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

function getField(row: Record<string, unknown>, fieldName: string): unknown {
  const aliases = COLUMN_ALIASES[fieldName] ?? [fieldName];
  for (const alias of aliases) {
    if (alias in row && row[alias] !== undefined && row[alias] !== '') {
      return row[alias];
    }
  }
  return undefined;
}

function parseRowPosition(row: Record<string, unknown>): Vec3 | null {
  const x = parseNum(getField(row, 'x'));
  const y = parseNum(getField(row, 'y'));
  const z = parseNum(getField(row, 'z'));
  if (x !== null && y !== null && z !== null) {
    return [x, y, z];
  }

  const rawPos = getField(row, 'position');
  if (rawPos !== undefined) {
    if (Array.isArray(rawPos) && rawPos.length >= 3) {
      const nums = rawPos.slice(0, 3).map(parseNum);
      if (nums.every((n): n is number => n !== null)) {
        return [nums[0], nums[1], nums[2]];
      }
    }
    const str = String(rawPos).replace(/^\[|\]$/g, '');
    const parts = str.split(/[,;\s]+/).map(parseNum);
    if (parts.length >= 3 && parts.slice(0, 3).every((n): n is number => n !== null)) {
      return [parts[0] as number, parts[1] as number, parts[2] as number];
    }
  }

  return null;
}

function normalizeRowsToAssets(rawRows: Record<string, unknown>[]): AssetItem[] {
  const normalizedRows = rawRows
    .map((row) => {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(row)) {
        out[normalizeHeader(k)] = v;
      }
      return out;
    })
    .filter((row) => Object.values(row).some((v) => String(v ?? '').trim() !== ''));

  const missingIndices: number[] = [];
  const parsedCoords = normalizedRows.map((row, idx) => {
    const pos = parseRowPosition(row);
    if (!pos) missingIndices.push(idx);
    return pos;
  });

  const fallbacks = generateSpacedPositions(missingIndices.length);
  const fallbackMap = new Map<number, Vec3>();
  missingIndices.forEach((rowIdx, i) => {
    fallbackMap.set(rowIdx, fallbacks[i]);
  });

  const usedIds = new Set<string>();

  return normalizedRows.map((row, index) => {
    const numStr = String(index + 1).padStart(3, '0');
    const rawId = getField(row, 'id');
    const rawCode = getField(row, 'code');
    const rawName = getField(row, 'name');
    const rawCategory = getField(row, 'category');
    const rawBrand = getField(row, 'brand');
    const rawSerial = getField(row, 'serial');
    const rawStatus = getField(row, 'status');
    const rawNotes = getField(row, 'notes');

    let id = rawId ? String(rawId).trim() : `asset-${numStr}`;
    while (usedIds.has(id)) {
      id = `${id}-${index + 1}`;
    }
    usedIds.add(id);

    let model3d: AssetItem['model3d'];
    const rawModel = row['model3d'];
    if (
      typeof rawModel === 'object' &&
      rawModel !== null &&
      'shape' in rawModel &&
      typeof (rawModel as { shape: unknown }).shape === 'string'
    ) {
      const m = rawModel as Record<string, unknown>;
      model3d = {
        shape: m.shape as NonNullable<AssetItem['model3d']>['shape'],
        rotationY: typeof m.rotationY === 'number' ? m.rotationY : 0,
        scale: typeof m.scale === 'number' ? m.scale : 1,
        glbDataUrl: typeof m.glbDataUrl === 'string' ? m.glbDataUrl : undefined,
        glbName: typeof m.glbName === 'string' ? m.glbName : undefined,
      };
    }

    return {
      id,
      code: rawCode ? String(rawCode).trim() : `AST-${numStr}`,
      name: rawName ? String(rawName).trim() : `Aset Kantor ${numStr}`,
      category: rawCategory ? String(rawCategory).trim() : 'Umum',
      brand: rawBrand ? String(rawBrand).trim() : '-',
      serial: rawSerial ? String(rawSerial).trim() : '-',
      status: normalizeStatus(rawStatus),
      position: parsedCoords[index] ?? fallbackMap.get(index) ?? [0, 0.85, 0],
      notes: rawNotes ? String(rawNotes).trim() : '',
      ...(model3d ? { model3d } : {}),
    };
  });
}

function getDateStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAssetsToJson(assets: AssetItem[]): void {
  const jsonText = JSON.stringify(assets, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, `peta-aset-kantor-${getDateStamp()}.json`);
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportAssetsToCsv(assets: AssetItem[]): void {
  const headers = ['id', 'code', 'name', 'category', 'brand', 'serial', 'status', 'notes', 'x', 'y', 'z'];
  const lines = [headers.join(',')];

  for (const asset of assets) {
    const row = [
      asset.id,
      asset.code,
      asset.name,
      asset.category,
      asset.brand,
      asset.serial,
      asset.status,
      asset.notes,
      asset.position[0],
      asset.position[1],
      asset.position[2],
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  // Include UTF-8 BOM so Microsoft Excel opens Indonesian characters cleanly
  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, `inventaris-aset-kantor-${getDateStamp()}.csv`);
}

export async function parseImportFile(file: File): Promise<AssetItem[]> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

  if (ext === 'json') {
    const text = await file.text();
    const parsed: unknown = JSON.parse(text);
    const list = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          'assets' in parsed &&
          Array.isArray((parsed as { assets: unknown }).assets)
        ? (parsed as { assets: unknown[] }).assets
        : null;

    if (!list) {
      throw new Error('Format JSON harus berupa array daftar aset.');
    }

    const rows = list.filter(
      (item): item is Record<string, unknown> => typeof item === 'object' && item !== null
    );
    const assets = normalizeRowsToAssets(rows);
    if (assets.length === 0) {
      throw new Error('File JSON tidak berisi data aset yang valid.');
    }
    return assets;
  }

  if (ext === 'csv' || ext === 'xlsx' || ext === 'xls') {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('File spreadsheet tidak memiliki lembar kerja (sheet).');
    }
    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    const assets = normalizeRowsToAssets(rows);
    if (assets.length === 0) {
      throw new Error('Tidak ditemukan baris aset yang valid pada file tersebut.');
    }
    return assets;
  }

  throw new Error('Format file tidak didukung. Gunakan file .json, .csv, atau .xlsx.');
}
