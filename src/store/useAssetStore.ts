import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import initialAssetsData from '../data/assets.json';
import {
  CAMERA_PRESETS,
  DEFAULT_CATEGORIES,
  DEFAULT_MAIN_ROOM,
  getRoomDefaultCamera,
  type AssetCategory,
  type AssetItem,
  type AssetStatus,
  type Builtin3DShape,
  type CameraGoal,
  type CameraPresetKey,
  type InteractionMode,
  type RoomConfig,
  type StoragePlacement,
  type Vec3,
} from '../types/asset';
import { generateSpacedPositions } from '../utils/assetIO';

const DEFAULT_ASSETS: AssetItem[] = (initialAssetsData as Omit<AssetItem, 'roomId'>[]).map(
  (item) => ({
    ...item,
    roomId: DEFAULT_MAIN_ROOM.id,
  })
);

export interface ToastMessage {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

export type CloudSyncStatus =
  | 'local'
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'schema_missing'
  | 'error';

interface AssetStoreState {
  rooms: RoomConfig[];
  activeRoomId: string;
  categories: AssetCategory[];
  assets: AssetItem[];
  selectedAssetId: string | null;
  hoveredAssetId: string | null;
  searchQuery: string;
  categoryFilter: string;
  statusFilter: AssetStatus | 'ALL';
  placementFilter: StoragePlacement | 'ALL' | 'UNPLACED';
  interactionMode: InteractionMode;
  pendingPlacement: Vec3 | null;
  pendingParentAssetId: string | null;
  pendingDefaultPlacement: StoragePlacement;
  pendingDefaultShape: Builtin3DShape;
  showAllLabels: boolean;
  xrayMode: boolean;
  cameraGoal: CameraGoal | null;
  glbAvailable: boolean;
  roomModelMode: 'auto' | 'procedural' | 'glb';
  toast: ToastMessage | null;
  cloudSyncStatus: CloudSyncStatus;
  cloudReady: boolean;
  cloudLastSyncedAt: string | null;
  cloudSyncError: string | null;

  // Room management
  setActiveRoom: (roomId: string) => void;
  addRoom: (
    input: Omit<RoomConfig, 'id'>,
    initialRoomAssets?: AssetItem[]
  ) => RoomConfig;
  updateRoom: (roomId: string, patch: Partial<Omit<RoomConfig, 'id'>>) => void;
  deleteRoom: (roomId: string) => void;

  // Master Category CRUD
  addCategory: (input: Omit<AssetCategory, 'id'>) => AssetCategory;
  updateCategory: (id: string, patch: Partial<Omit<AssetCategory, 'id'>>) => void;
  deleteCategory: (id: string) => void;
  importCategories: (
    incoming: Array<Omit<AssetCategory, 'id'>>,
    mode: 'merge' | 'replace'
  ) => void;

  // Selection & camera
  selectAsset: (id: string | null, focusCamera?: boolean) => void;
  focusOnPosition: (pos: Vec3) => void;
  resetCameraView: () => void;
  setCameraPreset: (preset: CameraPresetKey) => void;
  clearCameraGoal: () => void;
  setHoveredAsset: (id: string | null) => void;

  // Filters & modes
  setSearchQuery: (query: string) => void;
  setCategoryFilter: (category: string) => void;
  setStatusFilter: (status: AssetStatus | 'ALL') => void;
  setPlacementFilter: (placement: StoragePlacement | 'ALL' | 'UNPLACED') => void;
  togglePlaceMode: () => void;
  startPlaceWithModel: (shape: Builtin3DShape) => void;
  startPlaceExistingAsset: (assetId: string) => void;
  startRepositionMode: () => void;
  unplaceAsset: (assetId: string) => void;
  startAddInsideAsset: (parentAssetId: string, defaultPlacement?: StoragePlacement) => void;
  cancelInteractionMode: () => void;
  setPendingPlacement: (position: Vec3 | null) => void;

  // Asset CRUD & imports
  addAsset: (input: Omit<AssetItem, 'id' | 'roomId'> & { roomId?: string }) => AssetItem;
  updateAsset: (
    id: string,
    patch: Partial<Omit<AssetItem, 'id'>>,
    options?: { silent?: boolean }
  ) => void;
  deleteAsset: (id: string) => void;
  importAssetsIntoRoom: (
    roomId: string,
    incoming: AssetItem[],
    mode: 'replace' | 'append'
  ) => void;
  restoreWorkspaceBackup: (
    rooms: RoomConfig[],
    assets: AssetItem[],
    categories?: AssetCategory[]
  ) => void;
  hydrateFromSupabase: (
    rooms: RoomConfig[],
    assets: AssetItem[],
    categories?: AssetCategory[]
  ) => void;
  resetToDefaultAssets: () => void;

  // View settings, cloud sync & toast
  toggleShowAllLabels: () => void;
  toggleXrayMode: () => void;
  setGlbAvailable: (available: boolean) => void;
  setRoomModelMode: (mode: 'auto' | 'procedural' | 'glb') => void;
  setCloudSyncState: (patch: {
    cloudSyncStatus?: CloudSyncStatus;
    cloudReady?: boolean;
    cloudLastSyncedAt?: string | null;
    cloudSyncError?: string | null;
  }) => void;
  showToast: (message: string, tone?: 'success' | 'info' | 'error') => void;
  clearToast: () => void;
}

let cameraRequestCounter = 1;
let toastCounter = 1;

function computeFocusCameraForPosition(pos: Vec3): { position: Vec3; target: Vec3 } {
  const [x, y, z] = pos;
  const offsetX = x >= 0 ? -2.4 : 2.4;
  const offsetZ = z >= 0 ? -2.6 : 2.6;
  const camX = Math.max(-9.5, Math.min(9.5, x + offsetX));
  const camY = Math.max(2.3, Math.min(5.6, y + 2.2));
  const camZ = Math.max(-9.5, Math.min(9.5, z + offsetZ));

  return {
    position: [Number(camX.toFixed(2)), Number(camY.toFixed(2)), Number(camZ.toFixed(2))],
    target: [x, Math.max(0.55, y + 0.35), z],
  };
}

function generateUniqueRoomId(existing: RoomConfig[], name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);
  const base = `room-${slug || 'baru'}`;
  const used = new Set(existing.map((r) => r.id));
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

function generateUniqueCategoryId(existing: AssetCategory[], name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);
  const base = `cat-${slug || 'baru'}`;
  const used = new Set(existing.map((c) => c.id));
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

function mergeCategoryNames(
  existing: AssetCategory[],
  incomingAssets: AssetItem[]
): AssetCategory[] {
  const next = [...existing];
  const existingNames = new Set(next.map((c) => c.name.toLowerCase()));
  for (const item of incomingAssets) {
    const catName = item.category?.trim();
    if (!catName || existingNames.has(catName.toLowerCase())) continue;
    existingNames.add(catName.toLowerCase());
    next.push({
      id: generateUniqueCategoryId(next, catName),
      name: catName,
      codePrefix:
        catName
          .replace(/[^a-zA-Z]/g, '')
          .slice(0, 3)
          .toUpperCase() || 'AST',
      defaultShape: 'none',
      description: 'Kategori otomatis dari impor data aset.',
    });
  }
  return next;
}

function makeUniqueAssetsForRoom(
  existingAllAssets: AssetItem[],
  incoming: AssetItem[],
  roomId: string
): AssetItem[] {
  const usedIds = new Set(existingAllAssets.map((a) => a.id));
  const idRemap = new Map<string, string>();
  let counter = existingAllAssets.length + 1;

  const firstPass = incoming.map((item) => {
    let nextId = item.id && !usedIds.has(item.id) ? item.id : '';
    if (!nextId) {
      while (usedIds.has(`asset-${String(counter).padStart(3, '0')}`)) {
        counter += 1;
      }
      nextId = `asset-${String(counter).padStart(3, '0')}`;
    }
    usedIds.add(nextId);
    idRemap.set(item.id, nextId);
    return {
      ...item,
      id: nextId,
      roomId,
    };
  });

  return firstPass.map((item) => {
    if (!item.parentAssetId) return item;
    const remapped = idRemap.get(item.parentAssetId);
    return remapped ? { ...item, parentAssetId: remapped } : item;
  });
}

function generateNextAssetId(existing: AssetItem[]): string {
  const existingIds = new Set(existing.map((a) => a.id));
  let n = existing.length + 1;
  while (existingIds.has(`asset-${String(n).padStart(3, '0')}`)) {
    n += 1;
  }
  return `asset-${String(n).padStart(3, '0')}`;
}

export function generateNextAssetCode(existingInRoom: AssetItem[], prefix = 'AST'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'AST';
  const existingCodes = new Set(existingInRoom.map((a) => a.code.toUpperCase()));
  let n = existingInRoom.length + 1;
  while (existingCodes.has(`${cleanPrefix}-${String(n).padStart(3, '0')}`)) {
    n += 1;
  }
  return `${cleanPrefix}-${String(n).padStart(3, '0')}`;
}

export const useAssetStore = create<AssetStoreState>()(
  persist(
    (set, get) => ({
      rooms: [DEFAULT_MAIN_ROOM],
      activeRoomId: DEFAULT_MAIN_ROOM.id,
      categories: DEFAULT_CATEGORIES,
      assets: DEFAULT_ASSETS,
      selectedAssetId: null,
      hoveredAssetId: null,
      searchQuery: '',
      categoryFilter: 'ALL',
      statusFilter: 'ALL',
      placementFilter: 'ALL',
      interactionMode: 'view',
      pendingPlacement: null,
      pendingParentAssetId: null,
      pendingDefaultPlacement: 'surface',
      pendingDefaultShape: 'none',
      showAllLabels: false,
      xrayMode: false,
      cameraGoal: null,
      glbAvailable: false,
      roomModelMode: 'auto',
      toast: null,
      cloudSyncStatus: 'idle',
      cloudReady: false,
      cloudLastSyncedAt: null,
      cloudSyncError: null,

      setActiveRoom: (roomId) => {
        const room = get().rooms.find((r) => r.id === roomId);
        if (!room) return;
        const cam = getRoomDefaultCamera(room);
        set({
          activeRoomId: room.id,
          selectedAssetId: null,
          hoveredAssetId: null,
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
          pendingDefaultPlacement: 'surface',
          pendingDefaultShape: 'none',
          searchQuery: '',
          categoryFilter: 'ALL',
          statusFilter: 'ALL',
          placementFilter: 'ALL',
          cameraGoal: {
            position: [...cam.position],
            target: [...cam.target],
            requestId: ++cameraRequestCounter,
          },
        });
      },

      addRoom: (input, initialRoomAssets) => {
        const state = get();
        const newRoom: RoomConfig = {
          ...input,
          id: generateUniqueRoomId(state.rooms, input.name),
        };

        let addedAssets: AssetItem[] = [];
        if (initialRoomAssets && initialRoomAssets.length > 0) {
          const halfW = newRoom.width / 2 - 0.4;
          const halfL = newRoom.length / 2 - 0.4;
          const placedIndices: number[] = [];
          initialRoomAssets.forEach((a, idx) => {
            if (!a.unplaced) placedIndices.push(idx);
          });
          const outOfBounds = placedIndices.some((idx) => {
            const a = initialRoomAssets[idx];
            return Math.abs(a.position[0]) > halfW || Math.abs(a.position[2]) > halfL;
          });
          const fallbackPos = outOfBounds
            ? generateSpacedPositions(placedIndices.length, newRoom.width, newRoom.length)
            : null;
          const placedPosMap = new Map<number, Vec3>();
          if (fallbackPos) {
            placedIndices.forEach((origIdx, i) => {
              placedPosMap.set(origIdx, fallbackPos[i]);
            });
          }
          const positioned = initialRoomAssets.map((a, idx) => {
            if (a.unplaced) return a;
            const nextPos = placedPosMap.get(idx);
            return nextPos ? { ...a, position: nextPos } : a;
          });
          addedAssets = makeUniqueAssetsForRoom(state.assets, positioned, newRoom.id);
        }

        const unplacedAdded = addedAssets.filter((a) => a.unplaced).length;

        const nextCategories =
          addedAssets.length > 0
            ? mergeCategoryNames(state.categories, addedAssets)
            : state.categories;

        const cam = getRoomDefaultCamera(newRoom);
        set({
          rooms: [...state.rooms, newRoom],
          activeRoomId: newRoom.id,
          categories: nextCategories,
          assets: [...addedAssets, ...state.assets],
          selectedAssetId: null,
          hoveredAssetId: null,
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
          pendingDefaultPlacement: 'surface',
          pendingDefaultShape: 'none',
          searchQuery: '',
          categoryFilter: 'ALL',
          statusFilter: 'ALL',
          placementFilter: 'ALL',
          cameraGoal: {
            position: [...cam.position],
            target: [...cam.target],
            requestId: ++cameraRequestCounter,
          },
          toast: {
            id: ++toastCounter,
            message:
              addedAssets.length > 0
                ? unplacedAdded > 0
                  ? `Ruangan "${newRoom.name}" dibuat (${addedAssets.length} aset, ${unplacedAdded} masuk antrean Belum Dipetakan).`
                  : `Ruangan "${newRoom.name}" dibuat dengan ${addedAssets.length} aset.`
                : `Ruangan "${newRoom.name}" berhasil ditambahkan.`,
            tone: 'success',
          },
        });

        return newRoom;
      },

      updateRoom: (roomId, patch) => {
        const rooms = get().rooms.map((room) =>
          room.id === roomId ? { ...room, ...patch } : room
        );
        const updated = rooms.find((r) => r.id === roomId);
        const cam = updated ? getRoomDefaultCamera(updated) : null;

        set({
          rooms,
          ...(cam && get().activeRoomId === roomId
            ? {
                cameraGoal: {
                  position: [...cam.position],
                  target: [...cam.target],
                  requestId: ++cameraRequestCounter,
                },
              }
            : {}),
          toast: {
            id: ++toastCounter,
            message: 'Pengaturan ruangan berhasil diperbarui.',
            tone: 'success',
          },
        });
      },

      deleteRoom: (roomId) => {
        const state = get();
        if (state.rooms.length <= 1) {
          set({
            toast: {
              id: ++toastCounter,
              message: 'Minimal harus ada satu ruangan yang tersisa.',
              tone: 'error',
            },
          });
          return;
        }

        const target = state.rooms.find((r) => r.id === roomId);
        const remainingRooms = state.rooms.filter((r) => r.id !== roomId);
        const nextActive =
          state.activeRoomId === roomId
            ? remainingRooms[0]
            : remainingRooms.find((r) => r.id === state.activeRoomId) ?? remainingRooms[0];
        const cam = getRoomDefaultCamera(nextActive);

        set({
          rooms: remainingRooms,
          activeRoomId: nextActive.id,
          assets: state.assets.filter((a) => a.roomId !== roomId),
          selectedAssetId: null,
          hoveredAssetId: null,
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
          cameraGoal: {
            position: [...cam.position],
            target: [...cam.target],
            requestId: ++cameraRequestCounter,
          },
          toast: {
            id: ++toastCounter,
            message: target
              ? `Ruangan "${target.name}" dan seluruh asetnya telah dihapus.`
              : 'Ruangan telah dihapus.',
            tone: 'info',
          },
        });
      },

      addCategory: (input) => {
        const state = get();
        const trimmedName = input.name.trim();
        const existing = state.categories.find(
          (c) => c.name.toLowerCase() === trimmedName.toLowerCase()
        );
        if (existing) {
          set({
            toast: {
              id: ++toastCounter,
              message: `Kategori "${trimmedName}" sudah ada.`,
              tone: 'error',
            },
          });
          return existing;
        }

        const created: AssetCategory = {
          id: generateUniqueCategoryId(state.categories, trimmedName),
          name: trimmedName,
          codePrefix: (input.codePrefix || 'AST').trim().toUpperCase(),
          defaultShape: input.defaultShape ?? 'none',
          description: input.description.trim(),
        };

        set({
          categories: [...state.categories, created],
          toast: {
            id: ++toastCounter,
            message: `Kategori "${created.name}" berhasil ditambahkan.`,
            tone: 'success',
          },
        });
        return created;
      },

      updateCategory: (id, patch) => {
        const state = get();
        const target = state.categories.find((c) => c.id === id);
        if (!target) return;

        const nextName = patch.name !== undefined ? patch.name.trim() : target.name;
        const renamed = nextName && nextName !== target.name;

        set({
          categories: state.categories.map((c) =>
            c.id === id
              ? {
                  ...c,
                  ...patch,
                  name: nextName || c.name,
                  codePrefix:
                    patch.codePrefix !== undefined
                      ? patch.codePrefix.trim().toUpperCase() || c.codePrefix
                      : c.codePrefix,
                  description:
                    patch.description !== undefined ? patch.description.trim() : c.description,
                }
              : c
          ),
          // Cascade renamed category to all existing assets seamlessly
          assets: renamed
            ? state.assets.map((a) => (a.category === target.name ? { ...a, category: nextName } : a))
            : state.assets,
          categoryFilter:
            renamed && state.categoryFilter === target.name ? nextName : state.categoryFilter,
          toast: {
            id: ++toastCounter,
            message: `Kategori "${nextName || target.name}" berhasil diperbarui.`,
            tone: 'success',
          },
        });
      },

      deleteCategory: (id) => {
        const state = get();
        const target = state.categories.find((c) => c.id === id);
        if (!target) return;

        if (state.categories.length <= 1) {
          set({
            toast: {
              id: ++toastCounter,
              message: 'Minimal harus ada satu kategori tersisa.',
              tone: 'error',
            },
          });
          return;
        }

        const remaining = state.categories.filter((c) => c.id !== id);
        const fallbackName = remaining[0]?.name ?? 'Umum';

        set({
          categories: remaining,
          assets: state.assets.map((a) =>
            a.category === target.name ? { ...a, category: fallbackName } : a
          ),
          categoryFilter: state.categoryFilter === target.name ? 'ALL' : state.categoryFilter,
          toast: {
            id: ++toastCounter,
            message: `Kategori "${target.name}" telah dihapus.`,
            tone: 'info',
          },
        });
      },

      importCategories: (incoming, mode) => {
        const state = get();
        const baseList = mode === 'replace' ? [] : [...state.categories];
        const byLower = new Map(baseList.map((c) => [c.name.toLowerCase(), c]));

        let addedCount = 0;
        let updatedCount = 0;

        for (const item of incoming) {
          const key = item.name.trim().toLowerCase();
          if (!key) continue;
          const existing = byLower.get(key);
          if (existing) {
            existing.codePrefix = item.codePrefix || existing.codePrefix;
            existing.defaultShape =
              item.defaultShape !== 'none' ? item.defaultShape : existing.defaultShape;
            if (item.description) existing.description = item.description;
            updatedCount += 1;
          } else {
            const created: AssetCategory = {
              id: generateUniqueCategoryId(baseList, item.name),
              name: item.name.trim(),
              codePrefix: item.codePrefix || 'AST',
              defaultShape: item.defaultShape ?? 'none',
              description: item.description ?? '',
            };
            baseList.push(created);
            byLower.set(key, created);
            addedCount += 1;
          }
        }

        if (baseList.length === 0) return;

        set({
          categories: baseList,
          toast: {
            id: ++toastCounter,
            message:
              mode === 'replace'
                ? `Master kategori diganti (${baseList.length} kategori).`
                : `Impor kategori selesai (+${addedCount} baru, ${updatedCount} diperbarui).`,
            tone: 'success',
          },
        });
      },

      selectAsset: (id, focusCamera = true) => {
        if (!id) {
          set({
            selectedAssetId: null,
            interactionMode: 'view',
            pendingPlacement: null,
            pendingParentAssetId: null,
            pendingDefaultPlacement: 'surface',
            pendingDefaultShape: 'none',
          });
          return;
        }
        const asset = get().assets.find((a) => a.id === id);
        if (!asset) return;

        const nextGoal =
          focusCamera && !asset.unplaced
            ? { ...computeFocusCameraForPosition(asset.position), requestId: ++cameraRequestCounter }
            : get().cameraGoal;

        set({
          activeRoomId: asset.roomId,
          selectedAssetId: id,
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
          pendingDefaultPlacement: 'surface',
          pendingDefaultShape: 'none',
          cameraGoal: nextGoal,
        });
      },

      focusOnPosition: (pos) => {
        set({
          cameraGoal: {
            ...computeFocusCameraForPosition(pos),
            requestId: ++cameraRequestCounter,
          },
        });
      },

      resetCameraView: () => {
        const activeRoom =
          get().rooms.find((r) => r.id === get().activeRoomId) ?? DEFAULT_MAIN_ROOM;
        const cam = getRoomDefaultCamera(activeRoom);
        set({
          cameraGoal: {
            position: [...cam.position],
            target: [...cam.target],
            requestId: ++cameraRequestCounter,
          },
        });
      },

      setCameraPreset: (preset) => {
        const activeRoom =
          get().rooms.find((r) => r.id === get().activeRoomId) ?? DEFAULT_MAIN_ROOM;

        if (activeRoom.template !== 'main_office') {
          const span = Math.max(activeRoom.width, activeRoom.length, 6);
          if (preset === 'overview') {
            const cam = getRoomDefaultCamera(activeRoom);
            set({
              cameraGoal: {
                position: [...cam.position],
                target: [...cam.target],
                requestId: ++cameraRequestCounter,
              },
            });
            return;
          }
          if (preset === 'top') {
            set({
              cameraGoal: {
                position: [0, Number((span * 1.25).toFixed(2)), 0.5],
                target: [0, 0.2, 0],
                requestId: ++cameraRequestCounter,
              },
            });
            return;
          }
          if (preset === 'window') {
            set({
              cameraGoal: {
                position: [
                  Number((-span * 0.45).toFixed(2)),
                  3.6,
                  Number((span * 0.45).toFixed(2)),
                ],
                target: [activeRoom.width * 0.3, 1.0, 0],
                requestId: ++cameraRequestCounter,
              },
            });
            return;
          }
        }

        const config = CAMERA_PRESETS[preset];
        set({
          cameraGoal: {
            position: [...config.position],
            target: [...config.target],
            requestId: ++cameraRequestCounter,
          },
        });
      },

      clearCameraGoal: () => set({ cameraGoal: null }),

      setHoveredAsset: (id) => set({ hoveredAssetId: id }),

      setSearchQuery: (query) => set({ searchQuery: query }),

      setCategoryFilter: (category) => set({ categoryFilter: category }),

      setStatusFilter: (status) => set({ statusFilter: status }),

      setPlacementFilter: (placement) => set({ placementFilter: placement }),

      togglePlaceMode: () => {
        const current = get().interactionMode;
        if (current === 'place') {
          set({
            interactionMode: 'view',
            pendingPlacement: null,
            pendingParentAssetId: null,
            pendingDefaultPlacement: 'surface',
            pendingDefaultShape: 'none',
          });
        } else {
          set({
            interactionMode: 'place',
            selectedAssetId: null,
            pendingPlacement: null,
            pendingParentAssetId: null,
            pendingDefaultPlacement: 'surface',
            pendingDefaultShape: 'none',
          });
        }
      },

      startPlaceWithModel: (shape) => {
        set({
          interactionMode: 'place',
          selectedAssetId: null,
          pendingPlacement: null,
          pendingParentAssetId: null,
          pendingDefaultPlacement: 'surface',
          pendingDefaultShape: shape,
        });
      },

      startPlaceExistingAsset: (assetId) => {
        const asset = get().assets.find((a) => a.id === assetId);
        if (!asset) return;
        set({
          activeRoomId: asset.roomId,
          selectedAssetId: asset.id,
          interactionMode: 'reposition',
          pendingPlacement: null,
          pendingParentAssetId: null,
          pendingDefaultPlacement: asset.placement ?? 'surface',
          pendingDefaultShape: 'none',
          toast: {
            id: ++toastCounter,
            message: `Klik lantai, meja, atau lemari di 3D untuk menaruh "${asset.name}".`,
            tone: 'info',
          },
        });
      },

      startRepositionMode: () => {
        if (!get().selectedAssetId) return;
        set({ interactionMode: 'reposition', pendingPlacement: null });
      },

      unplaceAsset: (assetId) => {
        const target = get().assets.find((a) => a.id === assetId);
        if (!target) return;
        set((state) => ({
          assets: state.assets.map((a) => {
            if (a.id === assetId) {
              return { ...a, unplaced: true, parentAssetId: undefined };
            }
            if (a.parentAssetId === assetId) {
              return { ...a, parentAssetId: undefined };
            }
            return a;
          }),
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
          toast: {
            id: ++toastCounter,
            message: `"${target.name}" dipindahkan ke antrean Belum Dipetakan.`,
            tone: 'info',
          },
        }));
      },

      startAddInsideAsset: (parentAssetId, defaultPlacement) => {
        const parent = get().assets.find((a) => a.id === parentAssetId);
        if (!parent) return;
        const inferredPlacement: StoragePlacement =
          defaultPlacement ??
          (parent.category.toLowerCase().includes('penyimpanan') ||
          parent.name.toLowerCase().includes('lemari') ||
          parent.name.toLowerCase().includes('kabinet')
            ? 'inside_cabinet'
            : 'drawer');

        set({
          interactionMode: 'place',
          selectedAssetId: null,
          pendingPlacement: [...parent.position],
          pendingParentAssetId: parent.id,
          pendingDefaultPlacement: inferredPlacement,
          pendingDefaultShape: 'none',
        });
      },

      cancelInteractionMode: () => {
        set({
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
          pendingDefaultPlacement: 'surface',
          pendingDefaultShape: 'none',
        });
      },

      setPendingPlacement: (position) => {
        set({ pendingPlacement: position });
      },

      addAsset: (input) => {
        const state = get();
        const targetRoomId = input.roomId ?? state.activeRoomId;
        const newAsset: AssetItem = {
          ...input,
          roomId: targetRoomId,
          id: generateNextAssetId(state.assets),
        };
        const nextCategories = mergeCategoryNames(state.categories, [newAsset]);
        set({
          categories: nextCategories,
          assets: [newAsset, ...state.assets],
          selectedAssetId: newAsset.id,
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
          pendingDefaultPlacement: 'surface',
          pendingDefaultShape: 'none',
          cameraGoal: newAsset.unplaced
            ? state.cameraGoal
            : {
                ...computeFocusCameraForPosition(newAsset.position),
                requestId: ++cameraRequestCounter,
              },
          toast: {
            id: ++toastCounter,
            message: newAsset.unplaced
              ? `Aset "${newAsset.name}" ditambahkan ke antrean Belum Dipetakan.`
              : `Aset "${newAsset.name}" berhasil ditambahkan ke peta 3D.`,
            tone: 'success',
          },
        });
        return newAsset;
      },

      updateAsset: (id, patch, options) => {
        set((state) => {
          const prevTarget = state.assets.find((a) => a.id === id);
          const placesAsset =
            patch.unplaced !== true &&
            (patch.position !== undefined || Boolean(patch.parentAssetId));
          let placedName: string | null = null;

          const updatedAssets = state.assets.map((asset) => {
            if (asset.id === id) {
              const nextUnplaced =
                patch.unplaced === true
                  ? true
                  : placesAsset || patch.unplaced === false
                    ? undefined
                    : asset.unplaced;
              const nextAsset: AssetItem = {
                ...asset,
                ...patch,
                unplaced: nextUnplaced,
              };
              if (prevTarget?.unplaced && !nextAsset.unplaced) {
                placedName = nextAsset.name;
              }
              return nextAsset;
            }
            if (asset.parentAssetId === id && (patch.position || patch.roomId)) {
              return {
                ...asset,
                ...(patch.position ? { position: [...patch.position] as Vec3 } : {}),
                ...(patch.roomId ? { roomId: patch.roomId } : {}),
              };
            }
            return asset;
          });

          const nextCategories = patch.category
            ? mergeCategoryNames(state.categories, [
                { ...(state.assets[0] ?? DEFAULT_ASSETS[0]), category: patch.category },
              ])
            : state.categories;

          return {
            categories: nextCategories,
            assets: updatedAssets,
            interactionMode: state.interactionMode === 'reposition' ? 'view' : state.interactionMode,
            ...(options?.silent
              ? {}
              : {
                  toast: {
                    id: ++toastCounter,
                    message: placedName
                      ? `Aset "${placedName}" berhasil dipetakan di 3D.`
                      : 'Perubahan aset berhasil disimpan.',
                    tone: 'success',
                  },
                }),
          };
        });
      },

      deleteAsset: (id) => {
        const target = get().assets.find((a) => a.id === id);
        set((state) => ({
          assets: state.assets
            .filter((a) => a.id !== id)
            .map((a) => (a.parentAssetId === id ? { ...a, parentAssetId: undefined } : a)),
          selectedAssetId: state.selectedAssetId === id ? null : state.selectedAssetId,
          interactionMode: 'view',
          toast: {
            id: ++toastCounter,
            message: target ? `Aset "${target.name}" telah dihapus.` : 'Aset telah dihapus.',
            tone: 'info',
          },
        }));
      },

      importAssetsIntoRoom: (roomId, incoming, mode) => {
        const state = get();
        const room = state.rooms.find((r) => r.id === roomId) ?? DEFAULT_MAIN_ROOM;
        const retainedAssets =
          mode === 'replace'
            ? state.assets.filter((a) => a.roomId !== roomId)
            : state.assets;

        const prepared = makeUniqueAssetsForRoom(retainedAssets, incoming, roomId);
        const unplacedCount = prepared.filter((a) => a.unplaced).length;
        const nextCategories = mergeCategoryNames(state.categories, prepared);
        const cam = getRoomDefaultCamera(room);

        set({
          activeRoomId: room.id,
          categories: nextCategories,
          assets: [...prepared, ...retainedAssets],
          selectedAssetId: null,
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
          pendingDefaultShape: 'none',
          searchQuery: '',
          categoryFilter: 'ALL',
          statusFilter: 'ALL',
          placementFilter: 'ALL',
          cameraGoal: {
            position: [...cam.position],
            target: [...cam.target],
            requestId: ++cameraRequestCounter,
          },
          toast: {
            id: ++toastCounter,
            message:
              unplacedCount > 0
                ? `${prepared.length} aset dimuat ke "${room.name}" (${unplacedCount} masuk antrean Belum Dipetakan).`
                : mode === 'replace'
                  ? `${prepared.length} aset berhasil dimuat ke ruangan "${room.name}".`
                  : `${prepared.length} aset ditambahkan ke ruangan "${room.name}".`,
            tone: 'success',
          },
        });
      },

      restoreWorkspaceBackup: (rooms, assets, categories) => {
        const validRooms = rooms.length > 0 ? rooms : [DEFAULT_MAIN_ROOM];
        const firstRoom = validRooms[0];
        const nextCategories = mergeCategoryNames(
          categories && categories.length > 0 ? categories : DEFAULT_CATEGORIES,
          assets
        );
        const cam = getRoomDefaultCamera(firstRoom);
        set({
          rooms: validRooms,
          activeRoomId: firstRoom.id,
          categories: nextCategories,
          assets,
          selectedAssetId: null,
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
          pendingDefaultShape: 'none',
          searchQuery: '',
          categoryFilter: 'ALL',
          statusFilter: 'ALL',
          placementFilter: 'ALL',
          cameraGoal: {
            position: [...cam.position],
            target: [...cam.target],
            requestId: ++cameraRequestCounter,
          },
          toast: {
            id: ++toastCounter,
            message: `Backup dipulihkan: ${validRooms.length} ruangan & ${assets.length} aset.`,
            tone: 'success',
          },
        });
      },

      hydrateFromSupabase: (rooms, assets, categories) => {
        const state = get();
        const validRooms = rooms.length > 0 ? rooms : [DEFAULT_MAIN_ROOM];
        const nextActiveRoomId = validRooms.some((r) => r.id === state.activeRoomId)
          ? state.activeRoomId
          : validRooms[0].id;
        const nextCategories = mergeCategoryNames(
          categories && categories.length > 0 ? categories : DEFAULT_CATEGORIES,
          assets
        );
        set({
          rooms: validRooms,
          activeRoomId: nextActiveRoomId,
          categories: nextCategories,
          assets,
        });
      },

      resetToDefaultAssets: () => {
        const cam = getRoomDefaultCamera(DEFAULT_MAIN_ROOM);
        set({
          rooms: [DEFAULT_MAIN_ROOM],
          activeRoomId: DEFAULT_MAIN_ROOM.id,
          categories: DEFAULT_CATEGORIES,
          assets: DEFAULT_ASSETS,
          selectedAssetId: null,
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
          pendingDefaultShape: 'none',
          searchQuery: '',
          categoryFilter: 'ALL',
          statusFilter: 'ALL',
          placementFilter: 'ALL',
          xrayMode: false,
          cameraGoal: {
            position: [...cam.position],
            target: [...cam.target],
            requestId: ++cameraRequestCounter,
          },
          toast: {
            id: ++toastCounter,
            message: 'Seluruh ruangan, kategori, dan aset dikembalikan ke data awal.',
            tone: 'info',
          },
        });
      },

      toggleShowAllLabels: () => set((state) => ({ showAllLabels: !state.showAllLabels })),

      toggleXrayMode: () => set((state) => ({ xrayMode: !state.xrayMode })),

      setGlbAvailable: (available) => set({ glbAvailable: available }),

      setRoomModelMode: (mode) => set({ roomModelMode: mode }),

      setCloudSyncState: (patch) => set((state) => ({ ...state, ...patch })),

      showToast: (message, tone = 'info') =>
        set({ toast: { id: ++toastCounter, message, tone } }),

      clearToast: () => set({ toast: null }),
    }),
    {
      name: 'office-asset-map-storage-v1',
      version: 4,
      migrate: (persistedState: unknown, version: number) => {
        const state = (persistedState ?? {}) as Partial<{
          rooms: RoomConfig[];
          activeRoomId: string;
          categories: AssetCategory[];
          assets: Array<Partial<AssetItem> & { id: string }>;
          showAllLabels: boolean;
        }>;

        // When upgrading from v1-v3 where only the legacy sample room (AST-001..AST-029) existed,
        // automatically upgrade to the 79 real KIR assets for Ruang Subag Keuangan.
        const isLegacySampleOnly =
          version < 4 &&
          (!Array.isArray(state.rooms) ||
            (state.rooms.length === 1 && state.rooms[0]?.id === 'room-utama')) &&
          (!Array.isArray(state.assets) ||
            state.assets.every((a) => String(a.code ?? '').startsWith('AST-')));

        if (isLegacySampleOnly) {
          return {
            rooms: [DEFAULT_MAIN_ROOM],
            activeRoomId: DEFAULT_MAIN_ROOM.id,
            categories: DEFAULT_CATEGORIES,
            assets: DEFAULT_ASSETS,
            showAllLabels: Boolean(state.showAllLabels),
          };
        }

        const rooms =
          Array.isArray(state.rooms) && state.rooms.length > 0
            ? state.rooms
            : [DEFAULT_MAIN_ROOM];
        const fallbackRoomId = rooms[0].id;
        const activeRoomId =
          state.activeRoomId && rooms.some((r) => r.id === state.activeRoomId)
            ? state.activeRoomId
            : fallbackRoomId;
        const assets = Array.isArray(state.assets)
          ? state.assets.map((a) => ({
              ...(a as AssetItem),
              roomId: a.roomId || fallbackRoomId,
            }))
          : DEFAULT_ASSETS;
        const categories =
          Array.isArray(state.categories) && state.categories.length > 0
            ? mergeCategoryNames(state.categories, assets)
            : mergeCategoryNames(DEFAULT_CATEGORIES, assets);

        return {
          rooms,
          activeRoomId,
          categories,
          assets,
          showAllLabels: Boolean(state.showAllLabels),
        };
      },
      partialize: (state) => ({
        rooms: state.rooms,
        activeRoomId: state.activeRoomId,
        categories: state.categories,
        assets: state.assets,
        showAllLabels: state.showAllLabels,
      }),
    }
  )
);
