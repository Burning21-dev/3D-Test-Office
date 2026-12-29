import { supabase } from './supabase';
import type {
  AssetCategory,
  AssetItem,
  AssetModel3D,
  AssetStatus,
  Builtin3DShape,
  RoomConfig,
  RoomTemplate,
  StoragePlacement,
} from '../types/asset';

interface RoomRow {
  id: string;
  name: string;
  floor_label: string | null;
  template: string;
  width: number;
  length: number;
  glb_data_url: string | null;
  glb_name: string | null;
}

interface CategoryRow {
  id: string;
  name: string;
  code_prefix: string;
  default_shape: string;
  description: string;
}

interface AssetRow {
  id: string;
  room_id: string;
  code: string;
  name: string;
  category: string;
  brand: string;
  serial: string;
  status: string;
  pos_x: number;
  pos_y: number;
  pos_z: number;
  notes: string;
  placement: string | null;
  storage_detail: string | null;
  parent_asset_id: string | null;
  model_3d: AssetModel3D | null;
  unplaced?: boolean | null;
}

function toRoomRow(room: RoomConfig): RoomRow {
  return {
    id: room.id,
    name: room.name,
    floor_label: room.floorLabel ?? null,
    template: room.template,
    width: room.width,
    length: room.length,
    glb_data_url: room.glbDataUrl ?? null,
    glb_name: room.glbName ?? null,
  };
}

function fromRoomRow(row: RoomRow): RoomConfig {
  const validTemplates: RoomTemplate[] = [
    'main_office',
    'meeting_room',
    'empty_room',
    'custom_glb',
  ];
  return {
    id: row.id,
    name: row.name,
    ...(row.floor_label ? { floorLabel: row.floor_label } : {}),
    template: validTemplates.includes(row.template as RoomTemplate)
      ? (row.template as RoomTemplate)
      : 'empty_room',
    width: Number(row.width) || 8,
    length: Number(row.length) || 11,
    ...(row.glb_data_url ? { glbDataUrl: row.glb_data_url } : {}),
    ...(row.glb_name ? { glbName: row.glb_name } : {}),
  };
}

function toCategoryRow(cat: AssetCategory): CategoryRow {
  return {
    id: cat.id,
    name: cat.name,
    code_prefix: cat.codePrefix,
    default_shape: cat.defaultShape,
    description: cat.description,
  };
}

function fromCategoryRow(row: CategoryRow): AssetCategory {
  return {
    id: row.id,
    name: row.name,
    codePrefix: row.code_prefix || 'AST',
    defaultShape: (row.default_shape || 'none') as Builtin3DShape,
    description: row.description || '',
  };
}

function toAssetRow(asset: AssetItem): AssetRow {
  return {
    id: asset.id,
    room_id: asset.roomId,
    code: asset.code,
    name: asset.name,
    category: asset.category,
    brand: asset.brand,
    serial: asset.serial,
    status: asset.status,
    pos_x: asset.position[0],
    pos_y: asset.position[1],
    pos_z: asset.position[2],
    notes: asset.notes,
    placement: asset.placement ?? 'surface',
    storage_detail: asset.storageDetail ?? null,
    parent_asset_id: asset.parentAssetId ?? null,
    model_3d: asset.model3d ?? null,
    unplaced: Boolean(asset.unplaced),
  };
}

function fromAssetRow(row: AssetRow): AssetItem {
  const validStatus: AssetStatus[] = ['Active', 'Maintenance', 'Broken'];
  const validPlacement: StoragePlacement[] = [
    'surface',
    'drawer',
    'under_desk',
    'inside_cabinet',
  ];
  const placement = validPlacement.includes(row.placement as StoragePlacement)
    ? (row.placement as StoragePlacement)
    : 'surface';

  return {
    id: row.id,
    roomId: row.room_id,
    code: row.code,
    name: row.name,
    category: row.category,
    brand: row.brand,
    serial: row.serial,
    status: validStatus.includes(row.status as AssetStatus)
      ? (row.status as AssetStatus)
      : 'Active',
    position: [Number(row.pos_x) || 0, Number(row.pos_y) || 0.78, Number(row.pos_z) || 0],
    notes: row.notes || '',
    ...(placement !== 'surface' ? { placement } : {}),
    ...(row.storage_detail ? { storageDetail: row.storage_detail } : {}),
    ...(row.parent_asset_id ? { parentAssetId: row.parent_asset_id } : {}),
    ...(row.model_3d ? { model3d: row.model_3d } : {}),
    ...(row.unplaced ? { unplaced: true } : {}),
  };
}

export interface SupabaseWorkspaceSnapshot {
  rooms: RoomConfig[];
  categories: AssetCategory[];
  assets: AssetItem[];
}

export interface SupabaseCounts {
  rooms: number;
  categories: number;
  assets: number;
}

export function isSchemaMissingError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('pgrst205') ||
    msg.includes('42p01') ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  );
}

async function deleteStaleIds(
  table: 'assets' | 'categories' | 'rooms',
  keepIds: Set<string>
): Promise<void> {
  if (!supabase) return;
  const { data, error } = await supabase.from(table).select('id');
  if (error) throw new Error(`Gagal memeriksa data lama (${table}): ${error.message}`);

  const staleIds = ((data ?? []) as Array<{ id: string }>)
    .map((r) => r.id)
    .filter((id) => !keepIds.has(id));

  const chunkSize = 100;
  for (let i = 0; i < staleIds.length; i += chunkSize) {
    const chunk = staleIds.slice(i, i + chunkSize);
    const { error: delErr } = await supabase.from(table).delete().in('id', chunk);
    if (delErr) throw new Error(`Gagal menghapus data lama (${table}): ${delErr.message}`);
  }
}

export async function fetchSupabaseCounts(): Promise<SupabaseCounts> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi (.env belum diisi).');

  const [roomsRes, catsRes, assetsRes] = await Promise.all([
    supabase.from('rooms').select('id', { count: 'exact', head: true }),
    supabase.from('categories').select('id', { count: 'exact', head: true }),
    supabase.from('assets').select('id', { count: 'exact', head: true }),
  ]);

  if (roomsRes.error) throw new Error(roomsRes.error.message);
  if (catsRes.error) throw new Error(catsRes.error.message);
  if (assetsRes.error) throw new Error(assetsRes.error.message);

  return {
    rooms: roomsRes.count ?? 0,
    categories: catsRes.count ?? 0,
    assets: assetsRes.count ?? 0,
  };
}

export async function pullWorkspaceFromSupabase(): Promise<SupabaseWorkspaceSnapshot> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi (.env belum diisi).');

  const [roomsRes, catsRes, assetsRes] = await Promise.all([
    supabase.from('rooms').select('*').order('created_at', { ascending: true }),
    supabase.from('categories').select('*').order('name', { ascending: true }),
    supabase.from('assets').select('*').order('created_at', { ascending: true }),
  ]);

  if (roomsRes.error) throw new Error(roomsRes.error.message);
  if (catsRes.error) throw new Error(catsRes.error.message);
  if (assetsRes.error) throw new Error(assetsRes.error.message);

  return {
    rooms: ((roomsRes.data ?? []) as RoomRow[]).map(fromRoomRow),
    categories: ((catsRes.data ?? []) as CategoryRow[]).map(fromCategoryRow),
    assets: ((assetsRes.data ?? []) as AssetRow[]).map(fromAssetRow),
  };
}

export async function pushWorkspaceToSupabase(
  snapshot: SupabaseWorkspaceSnapshot
): Promise<SupabaseCounts> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi (.env belum diisi).');

  // 1. Upsert rooms first (assets reference rooms.id)
  if (snapshot.rooms.length > 0) {
    const { error } = await supabase
      .from('rooms')
      .upsert(snapshot.rooms.map(toRoomRow), { onConflict: 'id' });
    if (error) throw new Error(`Gagal sinkronisasi ruangan: ${error.message}`);
  }

  // 2. Upsert categories
  if (snapshot.categories.length > 0) {
    const { error } = await supabase
      .from('categories')
      .upsert(snapshot.categories.map(toCategoryRow), { onConflict: 'id' });
    if (error) throw new Error(`Gagal sinkronisasi kategori: ${error.message}`);
  }

  // 3. Upsert assets in safe chunks of 100 rows
  const chunkSize = 100;
  const assetRows = snapshot.assets.map(toAssetRow);
  for (let i = 0; i < assetRows.length; i += chunkSize) {
    const chunk = assetRows.slice(i, i + chunkSize);
    const { error } = await supabase.from('assets').upsert(chunk, { onConflict: 'id' });
    if (error) throw new Error(`Gagal sinkronisasi aset: ${error.message}`);
  }

  // 4. Remove rows deleted locally (in FK-safe order: assets -> categories -> rooms)
  await deleteStaleIds('assets', new Set(snapshot.assets.map((a) => a.id)));
  await deleteStaleIds('categories', new Set(snapshot.categories.map((c) => c.id)));
  await deleteStaleIds('rooms', new Set(snapshot.rooms.map((r) => r.id)));

  return {
    rooms: snapshot.rooms.length,
    categories: snapshot.categories.length,
    assets: snapshot.assets.length,
  };
}
