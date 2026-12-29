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
  name: 'Ruang Subag Keuangan',
  floorLabel: 'Lt. 1 Sayap Barat',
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
  | 'kursi_besi'
  | 'meja_telepon'
  | 'pc'
  | 'laptop'
  | 'monitor'
  | 'cpu'
  | 'scanner'
  | 'ozonizer'
  | 'ups'
  | 'hardisk_eksternal'
  | 'mesin_ketik'
  | 'kamera'
  | 'partisi'
  | 'lemari_kayu'
  | 'lemari_atas'
  | 'rak_arsip'
  | 'cabinet'
  | 'ac'
  | 'dispenser'
  | 'roller_blind'
  | 'fridge'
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
    pinOffsetY: 0.36,
    glbPath: '/models/printer.glb',
    defaultCategory: 'Printer & Scanner',
    description: 'Printer EcoTank / All-in-One (Brother / Epson) dengan baki kertas & indikator tinta.',
  },
  {
    shape: 'scanner',
    label: 'Scanner Dokumen ADF (.glb)',
    pinOffsetY: 0.3,
    glbPath: '/models/scanner.glb',
    defaultCategory: 'Printer & Scanner',
    description: 'Scanner lembar otomatis Plustek PS 396 dengan baki input atas & penampung depan.',
  },
  {
    shape: 'pc',
    label: 'PC All-in-One (.glb)',
    pinOffsetY: 0.52,
    glbPath: '/models/pc-aio.glb',
    defaultCategory: 'Komputer & Laptop',
    description: 'Komputer PC All-in-One (Asus / Lenovo) lengkap dengan keyboard & mouse.',
  },
  {
    shape: 'laptop',
    label: 'Notebook / Laptop (.glb)',
    pinOffsetY: 0.28,
    glbPath: '/models/laptop.glb',
    defaultCategory: 'Komputer & Laptop',
    description: 'Laptop kerja portabel (Dell Inspiron) dengan layar terbuka & trackpad.',
  },
  {
    shape: 'monitor',
    label: 'Monitor LCD / LED (.glb)',
    pinOffsetY: 0.52,
    glbPath: '/models/monitor.glb',
    defaultCategory: 'Komputer & Laptop',
    description: 'Monitor widescreen LG bezel tipis dengan dudukan aluminium.',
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
    shape: 'desk',
    label: 'Meja Kerja Kayu (.glb)',
    pinOffsetY: 0.82,
    glbPath: '/models/meja.glb',
    defaultCategory: 'Furnitur',
    description: 'Meja kerja kayu mahoni 1/2 biro beralas hijau dengan 3 laci samping berkunci.',
  },
  {
    shape: 'meja_telepon',
    label: 'Meja Telepon / Knap (.glb)',
    pinOffsetY: 0.84,
    glbPath: '/models/meja-telepon.glb',
    defaultCategory: 'Furnitur',
    description: 'Meja samping / meja telepon kayu kompak dengan laci atas, rak bawah & pesawat telepon.',
  },
  {
    shape: 'chair',
    label: 'Kursi Kerja Putar (.glb)',
    pinOffsetY: 1.05,
    glbPath: '/models/kursi.glb',
    defaultCategory: 'Furnitur',
    description: 'Kursi kerja putar bertanganan (Indachi / Donati) 5 roda dengan sandaran ergonomis.',
  },
  {
    shape: 'kursi_besi',
    label: 'Kursi Besi / Metal (.glb)',
    pinOffsetY: 0.94,
    glbPath: '/models/kursi-besi.glb',
    defaultCategory: 'Furnitur',
    description: 'Kursi kantor rangka besi/krom 4 kaki (Yesnice) dengan dudukan & sandaran spon hitam.',
  },
  {
    shape: 'partisi',
    label: 'Partisi / Sekat Meja (.glb)',
    pinOffsetY: 1.24,
    glbPath: '/models/partisi.glb',
    defaultCategory: 'Furnitur',
    description: 'Sekat meja kerja kayu gelap dengan top counter & sayap partisi akrilik putih.',
  },
  {
    shape: 'lemari_kayu',
    label: 'Lemari Kayu Sliding (.glb)',
    pinOffsetY: 2.2,
    glbPath: '/models/lemari-kayu.glb',
    defaultCategory: 'Penyimpanan & Arsip',
    description: 'Lemari arsip custom kayu espresso dengan pintu sliding krem bergaris & kabinet atas.',
  },
  {
    shape: 'lemari_atas',
    label: 'Lemari Kabinet Atas (.glb)',
    pinOffsetY: 0.78,
    glbPath: '/models/lemari-atas.glb',
    defaultCategory: 'Penyimpanan & Arsip',
    description: 'Lemari kabinet gantung dinding 4 pintu warna cokelat gelap / charcoal.',
  },
  {
    shape: 'rak_arsip',
    label: 'Rak Buku Arsip Dinamis (.glb)',
    pinOffsetY: 1.62,
    glbPath: '/models/rak-arsip.glb',
    defaultCategory: 'Penyimpanan & Arsip',
    description: 'Rak arsip terbuka 4 susun kombinasi rangka cokelat & ambalan kayu oak beserta ordner.',
  },
  {
    shape: 'cabinet',
    label: 'Filing Cabinet Besi (.glb)',
    pinOffsetY: 1.4,
    glbPath: '/models/filing-cabinet.glb',
    defaultCategory: 'Penyimpanan & Arsip',
    description: 'Filing cabinet besi 4 laci tarik lengkap dengan slot label arsip & kunci sentral.',
  },
  {
    shape: 'ozonizer',
    label: 'Ozonizer / Air Purifier (.glb)',
    pinOffsetY: 0.68,
    glbPath: '/models/ozonizer.glb',
    defaultCategory: 'Elektronik & AC',
    description: 'Unit Ozonizer / pembersih udara ruangan silinder putih dengan kisi atas hitam & LED status.',
  },
  {
    shape: 'ups',
    label: 'UPS Cadangan Daya (.glb)',
    pinOffsetY: 0.32,
    glbPath: '/models/ups.glb',
    defaultCategory: 'Elektronik & AC',
    description: 'Unit Power Supply / UPS ICA CE 1200 dengan layar LCD status & indikator daya hijau.',
  },
  {
    shape: 'ac',
    label: 'Unit AC Split (.glb)',
    pinOffsetY: 0.38,
    glbPath: '/models/ac-split.glb',
    defaultCategory: 'Elektronik & AC',
    description: 'Unit indoor AC Split dinding (Panasonic 2 PK) dengan kisi udara & lampu indikator.',
  },
  {
    shape: 'dispenser',
    label: 'Dispenser Galon Bawah (.glb)',
    pinOffsetY: 1.1,
    glbPath: '/models/dispenser.glb',
    defaultCategory: 'Elektronik & AC',
    description: 'Dispenser air Polytron galon bawah dengan panel keran panas/normal/dingin.',
  },
  {
    shape: 'roller_blind',
    label: 'Vertikal / Roller Blind (.glb)',
    pinOffsetY: 1.4,
    glbPath: '/models/roller-blind.glb',
    defaultCategory: 'Furnitur',
    description: 'Tirai jendela roller blind warna hijau sage dengan rel kaset aluminium & rantai tarik.',
  },
  {
    shape: 'hardisk_eksternal',
    label: 'Hardisk Eksternal (.glb)',
    pinOffsetY: 0.12,
    glbPath: '/models/hardisk-eksternal.glb',
    defaultCategory: 'Penyimpanan Data',
    description: 'Hardisk eksternal portabel Seagate berbalut metal dengan LED status & kabel USB.',
  },
  {
    shape: 'mesin_ketik',
    label: 'Mesin Ketik Manual (.glb)',
    pinOffsetY: 0.36,
    glbPath: '/models/mesin-ketik.glb',
    defaultCategory: 'Mesin Kantor',
    description: 'Mesin ketik manual portabel (11-13 inci) lengkap dengan roller kertas & tuts bertingkat.',
  },
  {
    shape: 'kamera',
    label: 'Kamera DSLR / Mirrorless (.glb)',
    pinOffsetY: 0.24,
    glbPath: '/models/kamera.glb',
    defaultCategory: 'Kamera & Dokumentasi',
    description: 'Kamera dokumentasi dengan lensa zoom, viewfinder & hotshoe.',
  },
  { shape: 'fridge', label: 'Kulkas 2 Pintu', pinOffsetY: 1.52, defaultCategory: 'Elektronik & AC' },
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
    defaultShape: 'pc',
    description: 'PC All-in-One, PC Unit, CPU Tower, Monitor, dan Notebook/Laptop operasional.',
  },
  {
    id: 'cat-printer',
    name: 'Printer & Scanner',
    codePrefix: 'PRN',
    defaultShape: 'printer',
    description: 'Printer inkjet/All-in-One (Brother, Epson) dan Scanner dokumen ADF Plustek.',
  },
  {
    id: 'cat-furnitur',
    name: 'Furnitur',
    codePrefix: 'FRN',
    defaultShape: 'desk',
    description: 'Meja kerja kayu, meja komputer/telepon, kursi putar, kursi besi, partisi & roller blind.',
  },
  {
    id: 'cat-arsip',
    name: 'Penyimpanan & Arsip',
    codePrefix: 'ARS',
    defaultShape: 'lemari_kayu',
    description: 'Lemari kayu custom, lemari kabinet atas, rak arsip dinamis, dan filing cabinet besi.',
  },
  {
    id: 'cat-elektronik',
    name: 'Elektronik & AC',
    codePrefix: 'ELK',
    defaultShape: 'ups',
    description: 'AC Split, Ozonizer, UPS Line Interactive, Dispenser galon bawah, dan elektronik ruangan.',
  },
  {
    id: 'cat-storage',
    name: 'Penyimpanan Data',
    codePrefix: 'STR',
    defaultShape: 'hardisk_eksternal',
    description: 'Hardisk eksternal, SSD portabel, dan media backup arsip digital.',
  },
  {
    id: 'cat-mesin',
    name: 'Mesin Kantor',
    codePrefix: 'MSN',
    defaultShape: 'mesin_ketik',
    description: 'Mesin ketik manual portabel dan perangkat administrasi perkantoran.',
  },
  {
    id: 'cat-kamera',
    name: 'Kamera & Dokumentasi',
    codePrefix: 'KAM',
    defaultShape: 'kamera',
    description: 'Kamera DSLR/Mirrorless, lensa, tripod, dan perlengkapan dokumentasi.',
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
  unplaced?: boolean;
}

export type AppView = 'hero' | 'map' | 'master' | 'settings';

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
