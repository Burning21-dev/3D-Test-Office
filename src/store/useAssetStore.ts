import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import initialAssetsData from '../data/assets.json';
import {
  CAMERA_PRESETS,
  DEFAULT_MAIN_ROOM,
  getRoomDefaultCamera,
  type AssetItem,
  type AssetStatus,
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

interface AssetStoreState {
  rooms: RoomConfig[];
  activeRoomId: string;
  assets: AssetItem[];
  selectedAssetId: string | null;
  hoveredAssetId: string | null;
  searchQuery: string;
  categoryFilter: string;
  statusFilter: AssetStatus | 'ALL';
  placementFilter: StoragePlacement | 'ALL';
  interactionMode: InteractionMode;
  pendingPlacement: Vec3 | null;
  pendingParentAssetId: string | null;
  pendingDefaultPlacement: StoragePlacement;
  showAllLabels: boolean;
  xrayMode: boolean;
  cameraGoal: CameraGoal | null;
  glbAvailable: boolean;
  roomModelMode: 'auto' | 'procedural' | 'glb';
  toast: ToastMessage | null;

  // Room management
  setActiveRoom: (roomId: string) => void;
  addRoom: (
    input: Omit<RoomConfig, 'id'>,
    initialRoomAssets?: AssetItem[]
  ) => RoomConfig;
  updateRoom: (roomId: string, patch: Partial<Omit<RoomConfig, 'id'>>) => void;
  deleteRoom: (roomId: string) => void;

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
  setPlacementFilter: (placement: StoragePlacement | 'ALL') => void;
  togglePlaceMode: () => void;
  startRepositionMode: () => void;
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
  restoreWorkspaceBackup: (rooms: RoomConfig[], assets: AssetItem[]) => void;
  resetToDefaultAssets: () => void;

  // View settings & toast
  toggleShowAllLabels: () => void;
  toggleXrayMode: () => void;
  setGlbAvailable: (available: boolean) => void;
  setRoomModelMode: (mode: 'auto' | 'procedural' | 'glb') => void;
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

export function generateNextAssetCode(existingInRoom: AssetItem[]): string {
  const existingCodes = new Set(existingInRoom.map((a) => a.code.toUpperCase()));
  let n = existingInRoom.length + 1;
  while (existingCodes.has(`AST-${String(n).padStart(3, '0')}`)) {
    n += 1;
  }
  return `AST-${String(n).padStart(3, '0')}`;
}

export const useAssetStore = create<AssetStoreState>()(
  persist(
    (set, get) => ({
      rooms: [DEFAULT_MAIN_ROOM],
      activeRoomId: DEFAULT_MAIN_ROOM.id,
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
      showAllLabels: false,
      xrayMode: false,
      cameraGoal: null,
      glbAvailable: false,
      roomModelMode: 'auto',
      toast: null,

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
          const outOfBounds = initialRoomAssets.some(
            (a) => Math.abs(a.position[0]) > halfW || Math.abs(a.position[2]) > halfL
          );
          const fallbackPos = outOfBounds
            ? generateSpacedPositions(initialRoomAssets.length, newRoom.width, newRoom.length)
            : null;
          const positioned = initialRoomAssets.map((a, idx) =>
            fallbackPos ? { ...a, position: fallbackPos[idx] } : a
          );
          addedAssets = makeUniqueAssetsForRoom(state.assets, positioned, newRoom.id);
        }

        const cam = getRoomDefaultCamera(newRoom);
        set({
          rooms: [...state.rooms, newRoom],
          activeRoomId: newRoom.id,
          assets: [...addedAssets, ...state.assets],
          selectedAssetId: null,
          hoveredAssetId: null,
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
          pendingDefaultPlacement: 'surface',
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
                ? `Ruangan "${newRoom.name}" dibuat dengan ${addedAssets.length} aset.`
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

      selectAsset: (id, focusCamera = true) => {
        if (!id) {
          set({
            selectedAssetId: null,
            interactionMode: 'view',
            pendingPlacement: null,
            pendingParentAssetId: null,
            pendingDefaultPlacement: 'surface',
          });
          return;
        }
        const asset = get().assets.find((a) => a.id === id);
        if (!asset) return;

        const nextGoal = focusCamera
          ? { ...computeFocusCameraForPosition(asset.position), requestId: ++cameraRequestCounter }
          : get().cameraGoal;

        set({
          activeRoomId: asset.roomId,
          selectedAssetId: id,
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
          pendingDefaultPlacement: 'surface',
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
                position: [Number((-span * 0.45).toFixed(2)), 3.6, Number((span * 0.45).toFixed(2))],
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
          });
        } else {
          set({
            interactionMode: 'place',
            selectedAssetId: null,
            pendingPlacement: null,
            pendingParentAssetId: null,
            pendingDefaultPlacement: 'surface',
          });
        }
      },

      startRepositionMode: () => {
        if (!get().selectedAssetId) return;
        set({ interactionMode: 'reposition', pendingPlacement: null });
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
        });
      },

      cancelInteractionMode: () => {
        set({
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
          pendingDefaultPlacement: 'surface',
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
        set({
          assets: [newAsset, ...state.assets],
          selectedAssetId: newAsset.id,
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
          pendingDefaultPlacement: 'surface',
          cameraGoal: {
            ...computeFocusCameraForPosition(newAsset.position),
            requestId: ++cameraRequestCounter,
          },
          toast: {
            id: ++toastCounter,
            message: `Aset "${newAsset.name}" berhasil ditambahkan ke peta 3D.`,
            tone: 'success',
          },
        });
        return newAsset;
      },

      updateAsset: (id, patch, options) => {
        set((state) => ({
          assets: state.assets.map((asset) => {
            if (asset.id === id) {
              return { ...asset, ...patch };
            }
            // Keep child assets synced if their container moved or switched rooms
            if (asset.parentAssetId === id && (patch.position || patch.roomId)) {
              return {
                ...asset,
                ...(patch.position ? { position: [...patch.position] } : {}),
                ...(patch.roomId ? { roomId: patch.roomId } : {}),
              };
            }
            return asset;
          }),
          interactionMode: state.interactionMode === 'reposition' ? 'view' : state.interactionMode,
          ...(options?.silent
            ? {}
            : {
                toast: {
                  id: ++toastCounter,
                  message: 'Perubahan aset berhasil disimpan.',
                  tone: 'success',
                },
              }),
        }));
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
        const cam = getRoomDefaultCamera(room);

        set({
          activeRoomId: room.id,
          assets: [...prepared, ...retainedAssets],
          selectedAssetId: null,
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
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
              mode === 'replace'
                ? `${prepared.length} aset berhasil dimuat ke ruangan "${room.name}".`
                : `${prepared.length} aset ditambahkan ke ruangan "${room.name}".`,
            tone: 'success',
          },
        });
      },

      restoreWorkspaceBackup: (rooms, assets) => {
        const validRooms = rooms.length > 0 ? rooms : [DEFAULT_MAIN_ROOM];
        const firstRoom = validRooms[0];
        const cam = getRoomDefaultCamera(firstRoom);
        set({
          rooms: validRooms,
          activeRoomId: firstRoom.id,
          assets,
          selectedAssetId: null,
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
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

      resetToDefaultAssets: () => {
        const cam = getRoomDefaultCamera(DEFAULT_MAIN_ROOM);
        set({
          rooms: [DEFAULT_MAIN_ROOM],
          activeRoomId: DEFAULT_MAIN_ROOM.id,
          assets: DEFAULT_ASSETS,
          selectedAssetId: null,
          interactionMode: 'view',
          pendingPlacement: null,
          pendingParentAssetId: null,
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
            message: 'Seluruh ruangan dan aset dikembalikan ke data awal.',
            tone: 'info',
          },
        });
      },

      toggleShowAllLabels: () => set((state) => ({ showAllLabels: !state.showAllLabels })),

      toggleXrayMode: () => set((state) => ({ xrayMode: !state.xrayMode })),

      setGlbAvailable: (available) => set({ glbAvailable: available }),

      setRoomModelMode: (mode) => set({ roomModelMode: mode }),

      showToast: (message, tone = 'info') =>
        set({ toast: { id: ++toastCounter, message, tone } }),

      clearToast: () => set({ toast: null }),
    }),
    {
      name: 'office-asset-map-storage-v1',
      version: 2,
      migrate: (persistedState: unknown) => {
        const state = (persistedState ?? {}) as Partial<{
          rooms: RoomConfig[];
          activeRoomId: string;
          assets: Array<Partial<AssetItem> & { id: string }>;
          showAllLabels: boolean;
        }>;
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

        return {
          rooms,
          activeRoomId,
          assets,
          showAllLabels: Boolean(state.showAllLabels),
        };
      },
      partialize: (state) => ({
        rooms: state.rooms,
        activeRoomId: state.activeRoomId,
        assets: state.assets,
        showAllLabels: state.showAllLabels,
      }),
    }
  )
);
