import * as XLSX from 'xlsx';
import {
  DEFAULT_MAIN_ROOM,
  type AssetCategory,
  type AssetItem,
  type AssetStatus,
  type Builtin3DShape,
  type RoomConfig,
  type RoomTemplate,
  type Vec3,
} from '../types/asset';

const COLUMN_ALIASES: Record<string, string[]> = {
  id: ['id', 'asset_id', 'id_aset', 'id_kib', 'no', 'nomor', 'row_id'],
  roomId: ['room_id', 'roomid', 'id_ruangan'],
  code: [
    'code',
    'kode',
    'kode_aset',
    'kode_inventaris',
    'id_kib',
    'asset_code',
    'no_inventaris',
    'inventaris',
    'nup',
    'tag',
    'sku',
    'kode_barang',
  ],
  name: [
    'spesifikasi_nama_barang',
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
  brand: [
    'brand',
    'merk_type',
    'merk',
    'merek',
    'merk_tipe',
    'manufacturer',
    'vendor',
    'model',
    'pabrikan',
  ],
  serial: ['serial', 'serial_number', 'sn', 's_n', 'no_seri', 'nomor_seri', 'seri', 'kode_barang'],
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
  unplaced: ['unplaced', 'belum_dipetakan'],
};

function normalizeHeader(header: string): string {
  return String(header ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function normalizePlacement(
  raw: unknown
): NonNullable<AssetItem['placement']> {
  const val = String(raw ?? '')
    .trim()
    .toLowerCase();

  if (!val) return 'surface';

  if (val.includes('drawer') || val.includes('laci')) {
    return 'drawer';
  }
  if (val.includes('under') || val.includes('bawah')) {
    return 'under_desk';
  }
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

export function inferCategoryFromKirText(text: string): string {
  const v = text.toLowerCase();
  if (v.includes('printer') || v.includes('print') || v.includes('scanner') || v.includes('scan')) {
    return 'Printer & Scanner';
  }
  if (
    v.includes('hardisk') ||
    v.includes('hard disk') ||
    v.includes('hdd') ||
    v.includes('ssd')
  ) {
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
  if (v.includes('mesin ketik') || v.includes('typewriter')) {
    return 'Mesin Kantor';
  }
  if (v.includes('kamera') || v.includes('camera')) {
    return 'Kamera & Dokumentasi';
  }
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

export function inferShapeFromText(raw: unknown): Builtin3DShape {
  const v = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ');
  if (!v) return 'none';
  if (v.includes('ozonizer') || v.includes('purifier')) return 'ozonizer';
  if (v.includes('scanner')) return 'scanner';
  if (v.includes('printer') || v.includes('print')) return 'printer';
  if (v.includes('mesin ketik') || v.includes('ketik') || v.includes('typewriter')) return 'mesin_ketik';
  if (v.includes('hardisk') || v.includes('hard disk') || v.includes('hdd') || v.includes('external disk')) {
    return 'hardisk_eksternal';
  }
  if (v.includes('kamera') || v.includes('camera')) return 'kamera';
  if (v.includes('ups') || v.includes('power supply')) return 'ups';
  if (v.includes('dispenser')) return 'dispenser';
  if (v.includes('a.c.') || v === 'ac' || v.includes('ac split') || v.includes('ac 2 pk') || v.includes('ac 1')) {
    return 'ac';
  }
  if (v.includes('roller blind') || v.includes('vertikal blind') || v.includes('blind')) {
    return 'roller_blind';
  }
  if (v.includes('partisi') || v.includes('sekat')) return 'partisi';
  if (v.includes('filing') || v.includes('filling')) return 'cabinet';
  if (v.includes('kabinet atas') || v.includes('lemari atas')) return 'lemari_atas';
  if (v.includes('rak') || v.includes('buku arsip') || v.includes('arsip dinamis')) return 'rak_arsip';
  if (v.includes('lemari') || v.includes('almari') || v.includes('cabinet')) return 'lemari_kayu';
  if (v.includes('meja telepon') || v.includes('meja knap') || v.includes('telepon')) return 'meja_telepon';
  if (v.includes('meja') || v === 'desk') return 'desk';
  if (v.includes('kursi besi') || v.includes('kursi metal') || v.includes('yesnice')) return 'kursi_besi';
  if (v.includes('kursi') || v === 'chair') return 'chair';
  if (v.includes('note book') || v.includes('notebook') || v.includes('laptop')) return 'laptop';
  if (v.includes('monitor') || v.includes('layar')) return 'monitor';
  if (v.includes('cpu') || v.includes('tower')) return 'cpu';
  if (v.includes('p.c') || v.includes('pc ') || v.includes('pc-') || v.includes('pc.') || v.includes('aio') || v.includes('komputer')) {
    return 'pc';
  }
  if (v.includes('kulkas') || v.includes('fridge')) return 'fridge';
  return 'none';
}

function parseNum(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const parsed = Number(String(val).replace(',', '.').trim());
  return Number.isFinite(parsed) ? Number(parsed.toFixed(2)) : null;
}

export function generateSpacedPositions(
  count: number,
  roomWidth = 8,
  roomLength = 11
): Vec3[] {
  if (count <= 0) return [];
  const padX = Math.min(0.9, roomWidth * 0.14);
  const padZ = Math.min(1.0, roomLength * 0.14);
  const xMin = -roomWidth / 2 + padX;
  const xMax = roomWidth / 2 - padX;
  const zMin = -roomLength / 2 + padZ;
  const zMax = roomLength / 2 - padZ;

  const spanX = Math.max(1, xMax - xMin);
  const spanZ = Math.max(1, zMax - zMin);
  const aspect = spanX / spanZ;
  const cols = Math.max(1, Math.ceil(Math.sqrt(count * aspect)));
  const rows = Math.max(1, Math.ceil(count / cols));

  const positions: Vec3[] = [];
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const tx = cols === 1 ? 0.5 : col / (cols - 1);
    const tz = rows === 1 ? 0.5 : row / (rows - 1);
    const x = Number((xMin + tx * spanX).toFixed(2));
    const z = Number((zMin + tz * spanZ).toFixed(2));
    positions.push([x, 0.78, z]);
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

/**
 * Detects and extracts structured rows + room metadata from official Indonesian
 * KARTU INVENTARIS RUANGAN (KIR) Excel sheets (which have metadata headers in rows 1-8
 * and a 2-row merged column header with Merk/Type & Tahun Perolehan).
 */
function tryParseKirMatrix(matrix: unknown[][]): {
  isKir: boolean;
  roomName?: string;
  floorLabel?: string;
  rows: Record<string, unknown>[];
} {
  let headerRowIdx = -1;
  let roomName: string | undefined;
  let floorLabel: string | undefined;

  const scanLimit = Math.min(matrix.length, 25);
  for (let i = 0; i < scanLimit; i++) {
    const row = matrix[i] ?? [];
    const joined = row.map((c) => String(c ?? '').trim()).join(' ');
    const lower = joined.toLowerCase();

    if (lower.includes('nama ruangan')) {
      const valCell = row.find((c) => String(c ?? '').trim().startsWith(':')) ?? row[row.length - 1];
      const cleaned = String(valCell ?? '')
        .replace(/^:\s*/, '')
        .trim();
      if (cleaned) {
        const parts = cleaned.split('/').map((p) => p.trim()).filter(Boolean);
        roomName = parts.length > 0 ? parts[parts.length - 1] : cleaned;
        if (parts.length >= 2) {
          floorLabel = parts.slice(0, -1).join(' · ').replace(/Gedung\s+Gedung/i, 'Gedung');
        }
      }
    }

    const normCells = row.map((c) => normalizeHeader(String(c ?? '')));
    if (
      normCells.includes('nama_barang') &&
      (normCells.includes('id_kib') ||
        normCells.includes('kode_barang') ||
        normCells.includes('nomor_register'))
    ) {
      headerRowIdx = i;
      break;
    }
  }

  if (headerRowIdx < 0) {
    return { isKir: false, rows: [] };
  }

  const topHeader = (matrix[headerRowIdx] ?? []).map((c) => String(c ?? '').trim());
  const nextRow = (matrix[headerRowIdx + 1] ?? []).map((c) => String(c ?? '').trim());
  const hasSubHeader =
    nextRow.some((c) => /merk|tahun/i.test(c)) &&
    !(/^\d+$/.test(nextRow[0] ?? ''));

  const colCount = Math.max(topHeader.length, nextRow.length);
  const mergedHeaders: string[] = [];
  for (let c = 0; c < colCount; c++) {
    const sub = hasSubHeader ? (nextRow[c] ?? '') : '';
    const main = topHeader[c] ?? '';
    mergedHeaders.push(sub || main || `col_${c}`);
  }

  const dataStartIdx = headerRowIdx + (hasSubHeader ? 2 : 1);
  const rows: Record<string, unknown>[] = [];

  for (let r = dataStartIdx; r < matrix.length; r++) {
    const rawRow = matrix[r] ?? [];
    if (!rawRow.some((c) => String(c ?? '').trim() !== '')) continue;

    const obj: Record<string, unknown> = {};
    for (let c = 0; c < mergedHeaders.length; c++) {
      obj[normalizeHeader(mergedHeaders[c])] = rawRow[c] ?? '';
    }

    const namaBarang = String(obj.nama_barang ?? '').trim();
    const spesNama = String(obj.spesifikasi_nama_barang ?? '').trim();
    const idKib = String(obj.id_kib ?? '').trim();
    if (!namaBarang && !spesNama) continue;
    if (/^(jumlah|total|mengetahui|kepala)/i.test(namaBarang)) continue;

    const kodeBarang = String(obj.kode_barang ?? '').trim();
    const noReg = String(obj.nomor_register ?? '').trim();
    const merk = String(obj.merk_type ?? obj.merk ?? '').trim();
    const tahun = String(obj.tahun_perolehan ?? '').trim();
    const kondisi = String(obj.kondisi ?? '').trim();
    const ket = String(obj.keterangan ?? '').trim();

    const combinedText = `${namaBarang} ${spesNama} ${ket}`;
    const displayName =
      spesNama && spesNama !== '-' && spesNama.toLowerCase() !== 'r adm keu'
        ? spesNama.replace(/\s+/g, ' ').trim()
        : namaBarang;

    const serialParts = [kodeBarang, noReg ? `Reg.${noReg}` : ''].filter(Boolean);
    const noteParts = [
      namaBarang && namaBarang.toLowerCase() !== displayName.toLowerCase() ? namaBarang : '',
      tahun ? `Thn ${tahun}` : '',
      ket && ket !== '-' ? ket : '',
    ].filter(Boolean);

    const shape = inferShapeFromText(combinedText);

    rows.push({
      id: idKib ? `kir-${idKib}` : undefined,
      code: idKib ? `KIB-${idKib}` : kodeBarang || undefined,
      name: displayName,
      category: inferCategoryFromKirText(combinedText),
      brand: merk && merk !== '-' ? merk.replace(/\s+/g, ' ').trim() : '-',
      serial: serialParts.join(' · ') || '-',
      status: kondisi || 'Baik',
      notes: noteParts.join(' · '),
      ...(shape !== 'none'
        ? {
            model3d: {
              shape,
              rotationY: 0,
              scale: 1,
            },
          }
        : {}),
    });
  }

  return { isKir: true, roomName, floorLabel, rows };
}

function parseBooleanFlag(raw: unknown): boolean | undefined {
  if (typeof raw === 'boolean') return raw;
  const val = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (!val) return undefined;
  if (val === 'true' || val === '1' || val === 'yes' || val === 'ya') return true;
  if (val === 'false' || val === '0' || val === 'no' || val === 'tidak') return false;
  return undefined;
}

function normalizeRowsToAssets(
  rawRows: Record<string, unknown>[],
  defaultRoomId: string,
  roomWidth = 8,
  roomLength = 11
): { assets: AssetItem[]; hadMissingCoords: boolean; unplacedCount: number } {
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

  const fallbacks = generateSpacedPositions(missingIndices.length, roomWidth, roomLength);
  const fallbackMap = new Map<number, Vec3>();
  missingIndices.forEach((rowIdx, i) => {
    fallbackMap.set(rowIdx, fallbacks[i]);
  });

  const usedIds = new Set<string>();
  const rawContainerRefs: Array<string | undefined> = [];

  const assets: AssetItem[] = normalizedRows.map((row, index) => {
    const numStr = String(index + 1).padStart(3, '0');
    const rawId = getField(row, 'id');
    const rawRoomId = getField(row, 'roomId');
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
    const explicitUnplaced = parseBooleanFlag(getField(row, 'unplaced'));

    let id = rawId ? String(rawId).trim() : `asset-${numStr}`;
    while (usedIds.has(id)) {
      id = `${id}-${index + 1}`;
    }
    usedIds.add(id);
    rawContainerRefs.push(rawContainerCode ? String(rawContainerCode).trim() : undefined);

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

    const placement = normalizePlacement(rawPlacement);
    const storageDetail = rawStorageDetail ? String(rawStorageDetail).trim() : '';
    const hasExplicitCoords = parsedCoords[index] !== null;
    const isUnplaced =
      explicitUnplaced !== undefined ? explicitUnplaced : !hasExplicitCoords;

    return {
      id,
      roomId: rawRoomId ? String(rawRoomId).trim() : defaultRoomId,
      code: rawCode ? String(rawCode).trim() : `AST-${numStr}`,
      name: rawName ? String(rawName).trim() : `Aset Kantor ${numStr}`,
      category: rawCategory ? String(rawCategory).trim() : 'Umum',
      brand: rawBrand ? String(rawBrand).trim() : '-',
      serial: rawSerial ? String(rawSerial).trim() : '-',
      status: normalizeStatus(rawStatus),
      position: parsedCoords[index] ?? fallbackMap.get(index) ?? [0, 0.78, 0],
      notes: rawNotes ? String(rawNotes).trim() : '',
      ...(placement !== 'surface' ? { placement } : {}),
      ...(storageDetail ? { storageDetail } : {}),
      ...(model3d ? { model3d } : {}),
      ...(isUnplaced ? { unplaced: true } : {}),
    };
  });

  // Resolve containerCode / parent_asset_id links and inherit parent coordinates if row had no explicit x/y/z
  const byCode = new Map<string, AssetItem>();
  const byId = new Map<string, AssetItem>();
  for (const a of assets) {
    byCode.set(a.code.toUpperCase(), a);
    byId.set(a.id, a);
  }

  assets.forEach((asset, idx) => {
    const ref = rawContainerRefs[idx];
    if (!ref) return;
    const parent = byId.get(ref) ?? byCode.get(ref.toUpperCase());
    if (parent && parent.id !== asset.id) {
      asset.parentAssetId = parent.id;
      if (!parsedCoords[idx]) {
        asset.position = [...parent.position];
        if (!parent.unplaced) {
          delete asset.unplaced;
        }
      }
      if (!asset.placement) {
        asset.placement = 'inside_cabinet';
      }
    }
  });

  const unplacedCount = assets.filter((a) => a.unplaced).length;
  return { assets, hadMissingCoords: missingIndices.length > 0, unplacedCount };
}

function getDateStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function slugifyName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'ruangan'
  );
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

export function exportWorkspaceToJson(
  rooms: RoomConfig[],
  assets: AssetItem[],
  categories?: AssetCategory[]
): void {
  const payload = {
    version: 3,
    exportedAt: new Date().toISOString(),
    rooms,
    ...(categories ? { categories } : {}),
    assets,
  };
  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, `peta-aset-kantor-backup-${getDateStamp()}.json`);
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportCategoriesToCsv(categories: AssetCategory[]): void {
  const headers = ['id', 'name', 'code_prefix', 'default_shape', 'description'];
  const lines = [headers.join(',')];
  for (const cat of categories) {
    lines.push(
      [cat.id, cat.name, cat.codePrefix, cat.defaultShape, cat.description]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, `master-kategori-aset-${getDateStamp()}.csv`);
}

export async function parseCategoryImportFile(
  file: File
): Promise<Array<Omit<AssetCategory, 'id'>>> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  let rawRows: Record<string, unknown>[] = [];

  if (ext === 'json') {
    const parsed: unknown = JSON.parse(await file.text());
    const arr = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          'categories' in parsed &&
          Array.isArray((parsed as { categories: unknown }).categories)
        ? (parsed as { categories: unknown[] }).categories
        : null;
    if (!arr) throw new Error('File JSON kategori harus berupa array daftar kategori.');
    rawRows = arr.filter(
      (r): r is Record<string, unknown> => typeof r === 'object' && r !== null
    );
  } else if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const first = wb.SheetNames[0];
    if (!first) throw new Error('Spreadsheet tidak memiliki lembar kerja.');
    rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[first], { defval: '' });
  } else {
    throw new Error('Gunakan file .xlsx, .xls, .csv, atau .json untuk master kategori.');
  }

  const results: Array<Omit<AssetCategory, 'id'>> = [];
  const seenNames = new Set<string>();

  for (const raw of rawRows) {
    const norm: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) {
      norm[normalizeHeader(k)] = v;
    }
    const nameVal =
      norm.name ?? norm.nama ?? norm.nama_kategori ?? norm.kategori ?? norm.category ?? norm.jenis;
    const name = String(nameVal ?? '').trim();
    if (!name || seenNames.has(name.toLowerCase())) continue;
    seenNames.add(name.toLowerCase());

    const prefixVal =
      norm.code_prefix ?? norm.codeprefix ?? norm.prefix ?? norm.kode ?? norm.kode_prefix;
    const rawPrefix = String(prefixVal ?? '').trim().toUpperCase();
    const codePrefix =
      rawPrefix ||
      name
        .replace(/[^a-zA-Z]/g, '')
        .slice(0, 3)
        .toUpperCase() ||
      'AST';

    const shapeVal = norm.default_shape ?? norm.defaultshape ?? norm.model_3d ?? norm.model ?? norm.glb;
    const descVal = norm.description ?? norm.deskripsi ?? norm.keterangan ?? norm.catatan;

    results.push({
      name,
      codePrefix,
      defaultShape: inferShapeFromText(shapeVal),
      description: String(descVal ?? '').trim(),
    });
  }

  if (results.length === 0) {
    throw new Error('Tidak ditemukan baris kategori valid (pastikan ada kolom "name" atau "kategori").');
  }
  return results;
}

export function exportAssetsToCsv(assets: AssetItem[], roomName?: string): void {
  const headers = [
    'id',
    'code',
    'name',
    'category',
    'brand',
    'serial',
    'status',
    'notes',
    'x',
    'y',
    'z',
    'placement',
    'storage_detail',
    'container_code',
  ];
  const lines = [headers.join(',')];
  const idToCode = new Map(assets.map((a) => [a.id, a.code]));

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
      asset.unplaced ? '' : asset.position[0],
      asset.unplaced ? '' : asset.position[1],
      asset.unplaced ? '' : asset.position[2],
      asset.placement ?? 'surface',
      asset.storageDetail ?? '',
      asset.parentAssetId ? (idToCode.get(asset.parentAssetId) ?? asset.parentAssetId) : '',
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const suffix = roomName ? `-${slugifyName(roomName)}` : '';
  triggerDownload(blob, `inventaris${suffix}-${getDateStamp()}.csv`);
}

export interface ParsedImportPayload {
  kind: 'workspace_backup' | 'room_sheet';
  rooms?: RoomConfig[];
  categories?: AssetCategory[];
  assets: AssetItem[];
  suggestedRoomName: string;
  suggestedFloorLabel?: string;
  detectedKir?: boolean;
  unplacedCount?: number;
}

function inferRoomNameFromFilename(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  if (!base) return 'Ruangan Baru';
  return base
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function normalizeRoomConfig(raw: Record<string, unknown>, idx: number): RoomConfig {
  const validTemplates: RoomTemplate[] = [
    'main_office',
    'meeting_room',
    'empty_room',
    'custom_glb',
  ];
  const tpl = validTemplates.includes(raw.template as RoomTemplate)
    ? (raw.template as RoomTemplate)
    : 'empty_room';

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `room-${idx + 1}`,
    name:
      typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : `Ruangan ${idx + 1}`,
    floorLabel: typeof raw.floorLabel === 'string' ? raw.floorLabel.trim() : undefined,
    template: tpl,
    width: typeof raw.width === 'number' && raw.width >= 3 ? raw.width : 8,
    length: typeof raw.length === 'number' && raw.length >= 3 ? raw.length : 10,
    glbDataUrl: typeof raw.glbDataUrl === 'string' ? raw.glbDataUrl : undefined,
    glbName: typeof raw.glbName === 'string' ? raw.glbName : undefined,
  };
}

export async function parseImportFile(
  file: File,
  targetRoom: RoomConfig = DEFAULT_MAIN_ROOM
): Promise<ParsedImportPayload> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const suggestedRoomName = inferRoomNameFromFilename(file.name);

  if (ext === 'json') {
    const text = await file.text();
    const parsed: unknown = JSON.parse(text);

    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'rooms' in parsed &&
      'assets' in parsed &&
      Array.isArray((parsed as { rooms: unknown }).rooms) &&
      Array.isArray((parsed as { assets: unknown }).assets)
    ) {
      const rawRooms = (parsed as { rooms: unknown[] }).rooms.filter(
        (r): r is Record<string, unknown> => typeof r === 'object' && r !== null
      );
      const rooms = rawRooms.map(normalizeRoomConfig);
      if (rooms.length === 0) rooms.push(DEFAULT_MAIN_ROOM);

      const rawAssets = (parsed as { assets: unknown[] }).assets.filter(
        (item): item is Record<string, unknown> => typeof item === 'object' && item !== null
      );
      const { assets, unplacedCount } = normalizeRowsToAssets(
        rawAssets,
        rooms[0].id,
        rooms[0].width,
        rooms[0].length
      );

      const validRoomIds = new Set(rooms.map((r) => r.id));
      const fixedAssets = assets.map((a) =>
        validRoomIds.has(a.roomId) ? a : { ...a, roomId: rooms[0].id }
      );

      let categories: AssetCategory[] | undefined;
      if (
        'categories' in parsed &&
        Array.isArray((parsed as { categories: unknown }).categories)
      ) {
        categories = (parsed as { categories: unknown[] }).categories
          .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
          .map((c, idx) => ({
            id: typeof c.id === 'string' && c.id ? c.id : `cat-${idx + 1}`,
            name: typeof c.name === 'string' && c.name ? c.name : `Kategori ${idx + 1}`,
            codePrefix: typeof c.codePrefix === 'string' && c.codePrefix ? c.codePrefix : 'AST',
            defaultShape: inferShapeFromText(c.defaultShape),
            description: typeof c.description === 'string' ? c.description : '',
          }));
      }

      return {
        kind: 'workspace_backup',
        rooms,
        ...(categories && categories.length > 0 ? { categories } : {}),
        assets: fixedAssets,
        suggestedRoomName,
        unplacedCount,
      };
    }

    const list = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          'assets' in parsed &&
          Array.isArray((parsed as { assets: unknown }).assets)
        ? (parsed as { assets: unknown[] }).assets
        : null;

    if (!list) {
      throw new Error('Format JSON harus berupa array daftar aset atau backup multi-ruangan.');
    }

    const rows = list.filter(
      (item): item is Record<string, unknown> => typeof item === 'object' && item !== null
    );
    const { assets, unplacedCount } = normalizeRowsToAssets(
      rows,
      targetRoom.id,
      targetRoom.width,
      targetRoom.length
    );
    if (assets.length === 0) {
      throw new Error('File JSON tidak berisi data aset yang valid.');
    }
    return { kind: 'room_sheet', assets, suggestedRoomName, unplacedCount };
  }

  if (ext === 'csv' || ext === 'xlsx' || ext === 'xls') {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('File spreadsheet tidak memiliki lembar kerja (sheet).');
    }
    const sheet = workbook.Sheets[firstSheetName];

    // 1. Check if this spreadsheet uses official Indonesian KIR (Kartu Inventaris Ruangan) format
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    const kir = tryParseKirMatrix(matrix);
    if (kir.isKir && kir.rows.length > 0) {
      const { assets, unplacedCount } = normalizeRowsToAssets(
        kir.rows,
        targetRoom.id,
        targetRoom.width,
        targetRoom.length
      );
      return {
        kind: 'room_sheet',
        assets,
        suggestedRoomName: kir.roomName || suggestedRoomName,
        suggestedFloorLabel: kir.floorLabel,
        detectedKir: true,
        unplacedCount,
      };
    }

    // 2. Otherwise parse standard flat table spreadsheet/CSV
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    const { assets, unplacedCount } = normalizeRowsToAssets(
      rows,
      targetRoom.id,
      targetRoom.width,
      targetRoom.length
    );
    if (assets.length === 0) {
      throw new Error('Tidak ditemukan baris aset yang valid pada file tersebut.');
    }
    return { kind: 'room_sheet', assets, suggestedRoomName, unplacedCount };
  }

  throw new Error('Format file tidak didukung. Gunakan file .xlsx, .xls, .csv, atau .json.');
}
