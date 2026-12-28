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
  | 'desk'
  | 'chair'
  | 'pc'
  | 'laptop'
  | 'printer'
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
}

export const MODEL_3D_OPTIONS: Model3DOption[] = [
  { shape: 'none', label: 'Hanya Pin (Tanpa Objek 3D)', pinOffsetY: 0 },
  { shape: 'desk', label: 'Meja Kerja', pinOffsetY: 0.8 },
  { shape: 'chair', label: 'Kursi Kantor', pinOffsetY: 0.96 },
  { shape: 'pc', label: 'PC Desktop & Monitor', pinOffsetY: 0.48 },
  { shape: 'laptop', label: 'Laptop', pinOffsetY: 0.28 },
  { shape: 'printer', label: 'Printer / Scanner', pinOffsetY: 0.28 },
  { shape: 'cabinet', label: 'Lemari Arsip', pinOffsetY: 1.38 },
  { shape: 'fridge', label: 'Kulkas 2 Pintu', pinOffsetY: 1.52 },
  { shape: 'dispenser', label: 'Dispenser Air', pinOffsetY: 1.04 },
  { shape: 'ac', label: 'Unit AC Split', pinOffsetY: 0.36 },
  { shape: 'custom_glb', label: 'Upload Model .glb Custom', pinOffsetY: 1.05 },
];

export function getModelPinOffsetY(model3d?: AssetModel3D): number {
  if (!model3d || model3d.shape === 'none') return 0;
  const option = MODEL_3D_OPTIONS.find((m) => m.shape === model3d.shape);
  const base = option?.pinOffsetY ?? 0.6;
  const scale = model3d.scale ?? 1;
  return Number((base * scale).toFixed(2));
}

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
