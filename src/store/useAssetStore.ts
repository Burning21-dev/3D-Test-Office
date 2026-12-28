import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import initialAssetsData from '../data/assets.json';
import {
  CAMERA_PRESETS,
  DEFAULT_CAMERA_VIEW,
  type AssetItem,
  type AssetStatus,
  type CameraGoal,
  type CameraPresetKey,
  type InteractionMode,
  type Vec3,
} from '../types/asset';

const DEFAULT_ASSETS: AssetItem[] = initialAssetsData as AssetItem[];

export interface ToastMessage {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

interface AssetStoreState {
  assets: AssetItem[];
  selectedAssetId: string | null;
  hoveredAssetId: string | null;
  searchQuery: string;
  categoryFilter: string;
  statusFilter: AssetStatus | 'ALL';
  interactionMode: InteractionMode;
  pendingPlacement: Vec3 | null;
  showAllLabels: boolean;
  cameraGoal: CameraGoal | null;
  glbAvailable: boolean;
  roomModelMode: 'auto' | 'procedural' | 'glb';
  toast: ToastMessage | null;

  selectAsset: (id: string | null, focusCamera?: boolean) => void;
  focusOnPosition: (pos: Vec3) => void;
  resetCameraView: () => void;
  setCameraPreset: (preset: CameraPresetKey) => void;
  clearCameraGoal: () => void;
  setHoveredAsset: (id: string | null) => void;
  setSearchQuery: (query: string) => void;
  setCategoryFilter: (category: string) => void;
  setStatusFilter: (status: AssetStatus | 'ALL') => void;
  togglePlaceMode: () => void;
  startRepositionMode: () => void;
  cancelInteractionMode: () => void;
  setPendingPlacement: (position: Vec3 | null) => void;
  addAsset: (input: Omit<AssetItem, 'id'>) => AssetItem;
  updateAsset: (
    id: string,
    patch: Partial<Omit<AssetItem, 'id'>>,
    options?: { silent?: boolean }
  ) => void;
  deleteAsset: (id: string) => void;
  replaceAllAssets: (assets: AssetItem[]) => void;
  resetToDefaultAssets: () => void;
  toggleShowAllLabels: () => void;
  setGlbAvailable: (available: boolean) => void;
  setRoomModelMode: (mode: 'auto' | 'procedural' | 'glb') => void;
  showToast: (message: string, tone?: 'success' | 'info' | 'error') => void;
  clearToast: () => void;
}

let cameraRequestCounter = 1;
let toastCounter = 1;

function computeFocusCameraForPosition(pos: Vec3): { position: Vec3; target: Vec3 } {
  const [x, y, z] = pos;
  // Pull camera slightly inward toward center or elevated angle so it never sits behind a wall
  const offsetX = x >= 0 ? -2.4 : 2.4;
  const offsetZ = z >= 0 ? -2.6 : 2.6;
  const camX = Math.max(-6.2, Math.min(6.2, x + offsetX));
  const camY = Math.max(2.3, Math.min(5.2, y + 2.2));
  const camZ = Math.max(-7.2, Math.min(7.2, z + offsetZ));

  return {
    position: [Number(camX.toFixed(2)), Number(camY.toFixed(2)), Number(camZ.toFixed(2))],
    target: [x, Math.max(0.55, y + 0.35), z],
  };
}

function generateNextAssetId(existing: AssetItem[]): string {
  const existingIds = new Set(existing.map((a) => a.id));
  let n = existing.length + 1;
  while (existingIds.has(`asset-${String(n).padStart(3, '0')}`)) {
    n += 1;
  }
  return `asset-${String(n).padStart(3, '0')}`;
}

export function generateNextAssetCode(existing: AssetItem[]): string {
  const existingCodes = new Set(existing.map((a) => a.code.toUpperCase()));
  let n = existing.length + 1;
  while (existingCodes.has(`AST-${String(n).padStart(3, '0')}`)) {
    n += 1;
  }
  return `AST-${String(n).padStart(3, '0')}`;
}

export const useAssetStore = create<AssetStoreState>()(
  persist(
    (set, get) => ({
      assets: DEFAULT_ASSETS,
      selectedAssetId: null,
      hoveredAssetId: null,
      searchQuery: '',
      categoryFilter: 'ALL',
      statusFilter: 'ALL',
      interactionMode: 'view',
      pendingPlacement: null,
      showAllLabels: false,
      cameraGoal: null,
      glbAvailable: false,
      roomModelMode: 'auto',
      toast: null,

      selectAsset: (id, focusCamera = true) => {
        if (!id) {
          set({ selectedAssetId: null, interactionMode: 'view', pendingPlacement: null });
          return;
        }
        const asset = get().assets.find((a) => a.id === id);
        if (!asset) return;

        const nextGoal = focusCamera
          ? { ...computeFocusCameraForPosition(asset.position), requestId: ++cameraRequestCounter }
          : get().cameraGoal;

        set({
          selectedAssetId: id,
          interactionMode: 'view',
          pendingPlacement: null,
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
        set({
          cameraGoal: {
            position: [...DEFAULT_CAMERA_VIEW.position],
            target: [...DEFAULT_CAMERA_VIEW.target],
            requestId: ++cameraRequestCounter,
          },
        });
      },

      setCameraPreset: (preset) => {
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

      togglePlaceMode: () => {
        const current = get().interactionMode;
        if (current === 'place') {
          set({ interactionMode: 'view', pendingPlacement: null });
        } else {
          set({
            interactionMode: 'place',
            selectedAssetId: null,
            pendingPlacement: null,
          });
        }
      },

      startRepositionMode: () => {
        if (!get().selectedAssetId) return;
        set({ interactionMode: 'reposition', pendingPlacement: null });
      },

      cancelInteractionMode: () => {
        set({ interactionMode: 'view', pendingPlacement: null });
      },

      setPendingPlacement: (position) => {
        set({ pendingPlacement: position });
      },

      addAsset: (input) => {
        const currentAssets = get().assets;
        const newAsset: AssetItem = {
          ...input,
          id: generateNextAssetId(currentAssets),
        };
        set({
          assets: [newAsset, ...currentAssets],
          selectedAssetId: newAsset.id,
          interactionMode: 'view',
          pendingPlacement: null,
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
          assets: state.assets.map((asset) =>
            asset.id === id
              ? {
                  ...asset,
                  ...patch,
                }
              : asset
          ),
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
          assets: state.assets.filter((a) => a.id !== id),
          selectedAssetId: state.selectedAssetId === id ? null : state.selectedAssetId,
          interactionMode: 'view',
          toast: {
            id: ++toastCounter,
            message: target ? `Aset "${target.name}" telah dihapus.` : 'Aset telah dihapus.',
            tone: 'info',
          },
        }));
      },

      replaceAllAssets: (assets) => {
        set({
          assets,
          selectedAssetId: null,
          interactionMode: 'view',
          pendingPlacement: null,
          searchQuery: '',
          categoryFilter: 'ALL',
          statusFilter: 'ALL',
          cameraGoal: {
            position: [...DEFAULT_CAMERA_VIEW.position],
            target: [...DEFAULT_CAMERA_VIEW.target],
            requestId: ++cameraRequestCounter,
          },
          toast: {
            id: ++toastCounter,
            message: `Berhasil mengimpor ${assets.length} aset ke peta kantor.`,
            tone: 'success',
          },
        });
      },

      resetToDefaultAssets: () => {
        set({
          assets: DEFAULT_ASSETS,
          selectedAssetId: null,
          interactionMode: 'view',
          pendingPlacement: null,
          searchQuery: '',
          categoryFilter: 'ALL',
          statusFilter: 'ALL',
          cameraGoal: {
            position: [...DEFAULT_CAMERA_VIEW.position],
            target: [...DEFAULT_CAMERA_VIEW.target],
            requestId: ++cameraRequestCounter,
          },
          toast: {
            id: ++toastCounter,
            message: 'Data aset dikembalikan ke data awal.',
            tone: 'info',
          },
        });
      },

      toggleShowAllLabels: () => set((state) => ({ showAllLabels: !state.showAllLabels })),

      setGlbAvailable: (available) => set({ glbAvailable: available }),

      setRoomModelMode: (mode) => set({ roomModelMode: mode }),

      showToast: (message, tone = 'info') =>
        set({ toast: { id: ++toastCounter, message, tone } }),

      clearToast: () => set({ toast: null }),
    }),
    {
      name: 'office-asset-map-storage-v1',
      partialize: (state) => ({
        assets: state.assets,
        showAllLabels: state.showAllLabels,
      }),
    }
  )
);
