export type AssetStatus = 'Active' | 'Maintenance' | 'Broken';

export type Vec3 = [number, number, number];

export type RoomTemplate = 'main_office' | 'meeting_room' | 'empty_room' | 'custom_glb';

export interface RoomConfig {
  id: string;
  name: string;
  floorLabel?: string;
  template: RoomTemplate;
  width: number;
  length: number;
  glbDataUrl?: string;
  glbName?: string;
}

export interface RoomTemplateOption {
  value: RoomTemplate;
  label: string;
  description: string;
  defaultWidth: number;
  defaultLength: number;
}

export const ROOM_TEMPLATE_OPTIONS: RoomTemplateOption[] = [
  {
    value: 'empty_room',
    label: 'Ruangan Kosong (Kustom)',
    description: 'Lantai keramik, jendela & AC — siap diisi objek 3D atau pin dari Excel.',
    defaultWidth: 8,
    defaultLength: 9,
  },
  {
    value: 'meeting_room',
    label: 'Ruang Rapat',
    description: 'Dilengkapi meja rapat, kursi keliling, layar presentasi & lemari credenza.',
    defaultWidth: 7,
    defaultLength: 9,
  },
  {
    value: 'main_office',
    label: 'Ruang Kerja Utama (Layout Foto)',
    description: 'Tata letak ruang kerja penuh sesuai foto kantor (lemari sliding, pulau meja, pantry).',
    defaultWidth: 8,
    defaultLength: 11,
  },
  {
    value: 'custom_glb',
    label: 'Upload Model 3D Ruangan (.glb)',
    description: 'Gunakan hasil scan 3D atau file Blender .glb khusus untuk ruangan ini.',
    defaultWidth: 8,
    defaultLength: 10,
  },
];

export const DEFAULT_MAIN_ROOM: RoomConfig = {
  id: 'room-utama',
  name: 'Ruang Kerja Utama',
  floorLabel: 'Lantai 1',
  template: 'main_office',
  width: 8,
  length: 11,
};

export function getRoomDefaultCamera(room: RoomConfig): { position: Vec3; target: Vec3 } {
  if (room.template === 'main_office') {
    return {
      position: [-7.4, 7.6, 8.8],
      target: [0.1, 0.7, 0.0],
    };
  }
  const span = Math.max(room.width, room.length, 6);
  return {
    position: [
      Number((-span * 0.72).toFixed(2)),
      Number((span * 0.74).toFixed(2)),
      Number((span * 0.82).toFixed(2)),
    ],
    target: [0, 0.65, 0],
  };
}

export type Builtin3DShape =
  | 'none'
  | 'printer'
  | 'desk'
  | 'chair'
  | 'mesin_ketik'
  | 'hardisk_eksternal'
  | 'kamera'
  | 'ups'
  | 'cpu'
  | 'monitor'
  | 'pc'
  | 'laptop'
  | 'cabinet'
  | 'fridge'
  | 'dispenser'
  | 'ac'
  | 'custom_glb';

export interface AssetModel3D {
  shape: Builtin3DShape;
  rotationY?: number;
  scale?: number;
  glbDataUrl?: string;
  glbName?: string;
}

export interface Model3DOption {
  shape: Builtin3DShape;
  label: string;
  pinOffsetY: number;
  glbPath?: string;
  defaultCategory?: string;
  description?: string;
}

export const MODEL_3D_OPTIONS: Model3DOption[] = [
  { shape: 'none', label: 'Hanya Pin (Tanpa Objek 3D)', pinOffsetY: 0 },
  {
    shape: 'printer',
    label: 'Printer Multifungsi (.glb)',
    pinOffsetY: 0.34,
    glbPath: '/models/printer.glb',
    defaultCategory: 'Printer & Scanner',
    description: 'Printer EcoTank flatbed dengan baki kertas belakang & indikator tinta.',
  },
  {
    shape: 'desk',
    label: 'Meja Kerja (.glb)',
    pinOffsetY: 0.8,
    glbPath: '/models/meja.glb',
    defaultCategory: 'Furnitur',
    description: 'Meja kerja kayu mahoni dengan alas hijau & 3 laci samping.',
  },
  {
    shape: 'chair',
    label: 'Kursi Kantor (.glb)',
    pinOffsetY: 1.02,
    glbPath: '/models/kursi.glb',
    defaultCategory: 'Furnitur',
    description: 'Kursi putar ergonomis 5 roda dengan sandaran punggung & tangan.',
  },
  {
    shape: 'mesin_ketik',
    label: 'Mesin Ketik (.glb)',
    pinOffsetY: 0.36,
    glbPath: '/models/mesin-ketik.glb',
    defaultCategory: 'Mesin Kantor',
    description: 'Mesin ketik kantor klasik lengkap dengan roller kertas & tuts bertingkat.',
  },
  {
    shape: 'hardisk_eksternal',
    label: 'Hardisk Eksternal (.glb)',
    pinOffsetY: 0.12,
    glbPath: '/models/hardisk-eksternal.glb',
    defaultCategory: 'Penyimpanan Data',
    description: 'Media backup portabel berbalut metal dengan indikator LED & kabel USB.',
  },
  {
    shape: 'kamera',
    label: 'Kamera DSLR / Mirrorless (.glb)',
    pinOffsetY: 0.24,
    glbPath: '/models/kamera.glb',
    defaultCategory: 'Kamera & Dokumentasi',
    description: 'Kamera dokumentasi dengan lensa zoom, viewfinder & hotshoe.',
  },
  {
    shape: 'ups',
    label: 'UPS Cadangan Daya (.glb)',
    pinOffsetY: 0.32,
    glbPath: '/models/ups.glb',
    defaultCategory: 'Elektronik & AC',
    description: 'Unit UPS tower dengan layar LCD status & indikator daya hijau.',
  },
  {
    shape: 'cpu',
    label: 'CPU Tower (.glb)',
    pinOffsetY: 0.48,
    glbPath: '/models/cpu.glb',
    defaultCategory: 'Komputer & Laptop',
    description: 'Unit CPU desktop mid-tower dengan panel depan & port USB.',
  },
  {
    shape: 'monitor',
    label: 'Monitor LCD / LED (.glb)',
    pinOffsetY: 0.52,
    glbPath: '/models/monitor.glb',
    defaultCategory: 'Komputer & Laptop',
    description: 'Monitor widescreen bezel tipis dengan dudukan aluminium.',
  },
  { shape: 'pc', label: 'Paket PC + Keyboard', pinOffsetY: 0.48, defaultCategory: 'Komputer & Laptop' },
  { shape: 'laptop', label: 'Laptop', pinOffsetY: 0.28, defaultCategory: 'Komputer & Laptop' },
  { shape: 'cabinet', label: 'Lemari Arsip Besi', pinOffsetY: 1.38, defaultCategory: 'Penyimpanan & Arsip' },
  { shape: 'fridge', label: 'Kulkas 2 Pintu', pinOffsetY: 1.52, defaultCategory: 'Elektronik & AC' },
  { shape: 'dispenser', label: 'Dispenser Air', pinOffsetY: 1.04, defaultCategory: 'Elektronik & AC' },
  { shape: 'ac', label: 'Unit AC Split', pinOffsetY: 0.36, defaultCategory: 'Elektronik & AC' },
  { shape: 'custom_glb', label: 'Upload Model .glb Custom', pinOffsetY: 1.05 },
];

export const GLB_CATALOG_MODELS = MODEL_3D_OPTIONS.filter((opt) => Boolean(opt.glbPath));

export function getGlbPathForShape(shape: Builtin3DShape): string | undefined {
  return MODEL_3D_OPTIONS.find((m) => m.shape === shape)?.glbPath;
}

export function getModelPinOffsetY(model3d?: AssetModel3D): number {
  if (!model3d || model3d.shape === 'none') return 0;
  const option = MODEL_3D_OPTIONS.find((m) => m.shape === model3d.shape);
  const base = option?.pinOffsetY ?? 0.6;
  const scale = model3d.scale ?? 1;
  return Number((base * scale).toFixed(2));
}

export interface AssetCategory {
  id: string;
  name: string;
  codePrefix: string;
  defaultShape: Builtin3DShape;
  description: string;
}

export const DEFAULT_CATEGORIES: AssetCategory[] = [
  {
    id: 'cat-komputer',
    name: 'Komputer & Laptop',
    codePrefix: 'KOM',
    defaultShape: 'monitor',
    description: 'PC All-in-One, Desktop, CPU Tower, Monitor, dan Laptop operasional.',
  },
  {
    id: 'cat-printer',
    name: 'Printer & Scanner',
    codePrefix: 'PRN',
    defaultShape: 'printer',
    description: 'Printer inkjet EcoTank, laser, dot matrix, dan pemindai dokumen.',
  },
  {
    id: 'cat-furnitur',
    name: 'Furnitur',
    codePrefix: 'FRN',
    defaultShape: 'desk',
    description: 'Meja kerja, kursi kantor, lemari pajangan, dan kabinet dinding.',
  },
  {
    id: 'cat-arsip',
    name: 'Penyimpanan & Arsip',
    codePrefix: 'ARS',
    defaultShape: 'cabinet',
    description: 'Lemari arsip besi, lemari vertikal, dan lemari sliding dokumen.',
  },
  {
    id: 'cat-elektronik',
    name: 'Elektronik & AC',
    codePrefix: 'ELK',
    defaultShape: 'ups',
    description: 'AC split, UPS, kulkas kantor, dispenser, proyektor, dan perangkat jaringan.',
  },
  {
    id: 'cat-kamera',
    name: 'Kamera & Dokumentasi',
    codePrefix: 'KAM',
    defaultShape: 'kamera',
    description: 'Kamera DSLR/Mirrorless, lensa, tripod, dan perlengkapan dokumentasi.',
  },
  {
    id: 'cat-storage',
    name: 'Penyimpanan Data',
    codePrefix: 'STR',
    defaultShape: 'hardisk_eksternal',
    description: 'Hardisk eksternal, SSD portabel, NAS, dan media backup arsip.',
  },
  {
    id: 'cat-mesin',
    name: 'Mesin Kantor',
    codePrefix: 'MSN',
    defaultShape: 'mesin_ketik',
    description: 'Mesin ketik, mesin penghancur kertas, dan alat administrasi kantor.',
  },
];

export type StoragePlacement = 'surface' | 'drawer' | 'under_desk' | 'inside_cabinet';

export interface PlacementMeta {
  value: StoragePlacement;
  label: string;
  shortLabel: string;
  placeholder: string;
}

export const PLACEMENT_META: Record<StoragePlacement, PlacementMeta> = {
  surface: {
    value: 'surface',
    label: 'Di Atas Permukaan',
    shortLabel: 'Permukaan',
    placeholder: '',
  },
  drawer: {
    value: 'drawer',
    label: 'Di Dalam Laci',
    shortLabel: 'Dalam Laci',
    placeholder: 'Contoh: Laci 1 Atas, Laci Kanan',
  },
  under_desk: {
    value: 'under_desk',
    label: 'Di Bawah Meja',
    shortLabel: 'Bawah Meja',
    placeholder: 'Contoh: Bawah Meja Kanan, Dekat Stop Kontak',
  },
  inside_cabinet: {
    value: 'inside_cabinet',
    label: 'Di Dalam Lemari / Kabinet',
    shortLabel: 'Dalam Lemari',
    placeholder: 'Contoh: Rak Tengah, Pintu 2, Laci 3',
  },
};

export const PLACEMENT_LIST: StoragePlacement[] = [
  'surface',
  'drawer',
  'under_desk',
  'inside_cabinet',
];

export interface AssetItem {
  id: string;
  roomId: string;
  code: string;
  name: string;
  category: string;
  brand: string;
  serial: string;
  status: AssetStatus;
  position: Vec3;
  notes: string;
  model3d?: AssetModel3D;
  placement?: StoragePlacement;
  storageDetail?: string;
  parentAssetId?: string;
}

export type AppView = 'landing' | 'map' | 'master';

export type InteractionMode = 'view' | 'place' | 'reposition';

export type CameraPresetKey = 'overview' | 'top' | 'wardrobe' | 'window' | 'pantry';

export interface CameraGoal {
  position: Vec3;
  target: Vec3;
  requestId: number;
}

export interface StatusMeta {
  value: AssetStatus;
  label: string;
  color: string;
  ringColor: string;
  softBg: string;
  softText: string;
  softBorder: string;
}

export const STATUS_META: Record<AssetStatus, StatusMeta> = {
  Active: {
    value: 'Active',
    label: 'Aktif',
    color: '#10b981',
    ringColor: '#34d399',
    softBg: '#ecfdf5',
    softText: '#047857',
    softBorder: '#a7f3d0',
  },
  Maintenance: {
    value: 'Maintenance',
    label: 'Perawatan',
    color: '#f59e0b',
    ringColor: '#fbbf24',
    softBg: '#fffbeb',
    softText: '#b45309',
    softBorder: '#fde68a',
  },
  Broken: {
    value: 'Broken',
    label: 'Rusak',
    color: '#ef4444',
    ringColor: '#f87171',
    softBg: '#fef2f2',
    softText: '#b91c1c',
    softBorder: '#fecaca',
  },
};

export const STATUS_LIST: AssetStatus[] = ['Active', 'Maintenance', 'Broken'];

export const DEFAULT_CAMERA_VIEW: { position: Vec3; target: Vec3 } = {
  position: [-7.4, 7.6, 8.8],
  target: [0.1, 0.7, 0.0],
};

export const CAMERA_PRESETS: Record<
  CameraPresetKey,
  { label: string; position: Vec3; target: Vec3 }
> = {
  overview: {
    label: 'Isometrik',
    position: [-7.4, 7.6, 8.8],
    target: [0.1, 0.7, 0.0],
  },
  top: {
    label: 'Denah Atas',
    position: [0.0, 13.8, 0.6],
    target: [0.0, 0.2, 0.0],
  },
  wardrobe: {
    label: 'Area Lemari',
    position: [-3.2, 3.6, -1.8],
    target: [0.4, 1.1, 4.4],
  },
  window: {
    label: 'Area Jendela',
    position: [-2.8, 3.8, 4.8],
    target: [2.6, 1.0, 0.1],
  },
  pantry: {
    label: 'Area Pantry & Rak',
    position: [1.6, 3.6, 2.2],
    target: [-0.4, 1.0, -4.6],
  },
};
