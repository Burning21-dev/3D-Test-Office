import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, RotateCcw, X } from 'lucide-react';
import { OfficeCanvas } from './components/scene/OfficeCanvas';
import { TopBar } from './components/ui/TopBar';
import { AssetSidebar } from './components/ui/AssetSidebar';
import { AssetDetailDrawer } from './components/ui/AssetDetailDrawer';
import { ImportConfirmModal, type ImportDecision } from './components/ui/ImportConfirmModal';
import { RoomModal } from './components/ui/RoomModal';
import { LandingPage } from './components/ui/LandingPage';
import { MasterDataView } from './components/ui/MasterDataView';
import { useAssetStore } from './store/useAssetStore';
import { parseImportFile, type ParsedImportPayload } from './utils/assetIO';
import {
  DEFAULT_MAIN_ROOM,
  PLACEMENT_META,
  ROOM_TEMPLATE_OPTIONS,
  type AppView,
  type Builtin3DShape,
} from './types/asset';

interface PendingImport {
  filename: string;
  payload: ParsedImportPayload;
}

type MasterTab = 'assets' | 'categories' | 'catalog3d';

function parseRouteFromHash(): { view: AppView; masterTab: MasterTab } {
  const hash = window.location.hash.replace(/^#/, '').toLowerCase();
  if (hash === '/peta' || hash.startsWith('/peta/')) {
    return { view: 'map', masterTab: 'assets' };
  }
  if (hash === '/master/katalog') {
    return { view: 'master', masterTab: 'catalog3d' };
  }
  if (hash === '/master/kategori') {
    return { view: 'master', masterTab: 'categories' };
  }
  if (hash === '/master' || hash.startsWith('/master/')) {
    return { view: 'master', masterTab: 'assets' };
  }
  return { view: 'landing', masterTab: 'assets' };
}

function hashForRoute(view: AppView, masterTab?: MasterTab): string {
  if (view === 'map') return '#/peta';
  if (view === 'master') {
    if (masterTab === 'catalog3d') return '#/master/katalog';
    if (masterTab === 'categories') return '#/master/kategori';
    return '#/master';
  }
  return '#/';
}

export function App() {
  const initialRoute = useMemo(() => parseRouteFromHash(), []);
  const [activeView, setActiveView] = useState<AppView>(initialRoute.view);
  const [masterInitialTab, setMasterInitialTab] = useState<MasterTab>(initialRoute.masterTab);
  const [masterMountNonce, setMasterMountNonce] = useState(0);

  const rooms = useAssetStore((s) => s.rooms);
  const activeRoomId = useAssetStore((s) => s.activeRoomId);
  const masterCategories = useAssetStore((s) => s.categories);
  const assets = useAssetStore((s) => s.assets);
  const selectedAssetId = useAssetStore((s) => s.selectedAssetId);
  const searchQuery = useAssetStore((s) => s.searchQuery);
  const categoryFilter = useAssetStore((s) => s.categoryFilter);
  const statusFilter = useAssetStore((s) => s.statusFilter);
  const placementFilter = useAssetStore((s) => s.placementFilter);
  const interactionMode = useAssetStore((s) => s.interactionMode);
  const toast = useAssetStore((s) => s.toast);

  const selectAsset = useAssetStore((s) => s.selectAsset);
  const startPlaceWithModel = useAssetStore((s) => s.startPlaceWithModel);
  const cancelInteractionMode = useAssetStore((s) => s.cancelInteractionMode);
  const addRoom = useAssetStore((s) => s.addRoom);
  const importAssetsIntoRoom = useAssetStore((s) => s.importAssetsIntoRoom);
  const restoreWorkspaceBackup = useAssetStore((s) => s.restoreWorkspaceBackup);
  const resetToDefaultAssets = useAssetStore((s) => s.resetToDefaultAssets);
  const showToast = useAssetStore((s) => s.showToast);
  const clearToast = useAssetStore((s) => s.clearToast);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [roomModalState, setRoomModalState] = useState<'create' | 'edit' | null>(null);

  const navigate = useCallback((view: AppView, masterTab?: MasterTab) => {
    setActiveView(view);
    if (view === 'master' && masterTab) {
      setMasterInitialTab(masterTab);
      setMasterMountNonce((n) => n + 1);
    }
    const targetHash = hashForRoute(view, masterTab);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  }, []);

  // Sync browser Back/Forward hash navigation
  useEffect(() => {
    const onHashChange = () => {
      const next = parseRouteFromHash();
      setActiveView(next.view);
      if (next.view === 'master') {
        setMasterInitialTab(next.masterTab);
        setMasterMountNonce((n) => n + 1);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? rooms[0] ?? DEFAULT_MAIN_ROOM,
    [rooms, activeRoomId]
  );

  const activeRoomAssets = useMemo(
    () => assets.filter((a) => a.roomId === activeRoom.id),
    [assets, activeRoom.id]
  );

  const assetCountByRoom = useMemo(() => {
    const map: Record<string, number> = {};
    for (const a of assets) {
      map[a.roomId] = (map[a.roomId] ?? 0) + 1;
    }
    return map;
  }, [assets]);

  // Auto-dismiss toast messages
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => clearToast(), 3400);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  // Escape key closes modals, exits Place/Reposition mode, or closes detail drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (roomModalState) {
        setRoomModalState(null);
      } else if (pendingImport) {
        setPendingImport(null);
      } else if (confirmingReset) {
        setConfirmingReset(false);
      } else if (activeView === 'map' && interactionMode !== 'view') {
        cancelInteractionMode();
      } else if (activeView === 'map' && selectedAssetId) {
        selectAsset(null, false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeView,
    roomModalState,
    pendingImport,
    confirmingReset,
    interactionMode,
    selectedAssetId,
    cancelInteractionMode,
    selectAsset,
  ]);

  // Combine Master Categories with any categories present on assets
  const sidebarCategories = useMemo(() => {
    const unique = Array.from(
      new Set([
        ...masterCategories.map((c) => c.name),
        ...activeRoomAssets.map((a) => a.category).filter(Boolean),
      ])
    );
    return unique.sort((a, b) => a.localeCompare(b, 'id'));
  }, [masterCategories, activeRoomAssets]);

  const allCategories = useMemo(() => {
    const unique = Array.from(
      new Set([
        ...masterCategories.map((c) => c.name),
        ...assets.map((a) => a.category).filter(Boolean),
      ])
    );
    return unique.sort((a, b) => a.localeCompare(b, 'id'));
  }, [masterCategories, assets]);

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeRoomAssets.filter((asset) => {
      if (categoryFilter !== 'ALL' && asset.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && asset.status !== statusFilter) {
        return false;
      }
      const pl = asset.placement ?? 'surface';
      if (placementFilter !== 'ALL' && pl !== placementFilter) {
        return false;
      }
      if (!q) return true;
      return (
        asset.code.toLowerCase().includes(q) ||
        asset.name.toLowerCase().includes(q) ||
        asset.category.toLowerCase().includes(q) ||
        asset.brand.toLowerCase().includes(q) ||
        asset.serial.toLowerCase().includes(q) ||
        asset.notes.toLowerCase().includes(q) ||
        (asset.storageDetail ?? '').toLowerCase().includes(q) ||
        PLACEMENT_META[pl].label.toLowerCase().includes(q)
      );
    });
  }, [activeRoomAssets, searchQuery, categoryFilter, statusFilter, placementFilter]);

  // Keep selected pin visible in 3D if it belongs to the active room
  const visible3DAssets = useMemo(() => {
    if (!selectedAssetId) return filteredAssets;
    const alreadyVisible = filteredAssets.some((a) => a.id === selectedAssetId);
    if (alreadyVisible) return filteredAssets;
    const selected = activeRoomAssets.find((a) => a.id === selectedAssetId);
    return selected ? [...filteredAssets, selected] : filteredAssets;
  }, [filteredAssets, selectedAssetId, activeRoomAssets]);

  const handleSelectImportFile = async (file: File) => {
    try {
      const parsed = await parseImportFile(file, activeRoom);
      setPendingImport({ filename: file.name, payload: parsed });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal membaca file impor. Periksa format file.';
      showToast(message, 'error');
    }
  };

  const handleConfirmImport = (decision: ImportDecision) => {
    if (!pendingImport) return;
    const { payload } = pendingImport;

    if (decision.kind === 'restore_backup' && payload.rooms) {
      restoreWorkspaceBackup(payload.rooms, payload.assets, payload.categories);
    } else if (decision.kind === 'create_room') {
      const tplOpt = ROOM_TEMPLATE_OPTIONS.find((t) => t.value === decision.template);
      addRoom(
        {
          name: decision.roomName,
          floorLabel: payload.suggestedFloorLabel || 'Lantai 1',
          template: decision.template,
          width: tplOpt?.defaultWidth ?? 8,
          length: tplOpt?.defaultLength ?? 9,
        },
        payload.assets
      );
    } else if (decision.kind === 'replace_room') {
      importAssetsIntoRoom(decision.roomId, payload.assets, 'replace');
    } else if (decision.kind === 'append_room') {
      importAssetsIntoRoom(decision.roomId, payload.assets, 'append');
    }

    setPendingImport(null);
  };

  const handleConfirmResetDefaults = () => {
    resetToDefaultAssets();
    setConfirmingReset(false);
  };

  const triggerTopBarImport = () => {
    const input = document.getElementById('input-import-file') as HTMLInputElement | null;
    input?.click();
  };

  const handleOpenAssetIn3D = useCallback(
    (assetId: string) => {
      selectAsset(assetId, true);
      navigate('map');
    },
    [selectAsset, navigate]
  );

  const handlePlaceGlbIn3D = useCallback(
    (shape: Builtin3DShape) => {
      startPlaceWithModel(shape);
      navigate('map');
      showToast('Klik permukaan lantai atau meja untuk meletakkan model .glb.', 'info');
    },
    [startPlaceWithModel, navigate, showToast]
  );

  if (activeView === 'landing') {
    return (
      <>
        <LandingPage
          totalAssets={assets.length}
          totalRooms={rooms.length}
          totalCategories={masterCategories.length}
          onNavigate={navigate}
          onPlaceGlbIn3D={handlePlaceGlbIn3D}
        />

        {toast && (
          <div
            className={`toast ${toast.tone === 'error' ? 'toast--error' : ''}`}
            role="status"
            aria-live="polite"
          >
            {toast.tone === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span>{toast.message}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="app-shell">
      <TopBar
        activeView={activeView}
        onNavigate={(view) => navigate(view)}
        rooms={rooms}
        categories={masterCategories}
        activeRoom={activeRoom}
        activeRoomAssets={activeRoomAssets}
        allAssets={assets}
        mobileSidebarOpen={mobileSidebarOpen}
        onToggleMobileSidebar={() => setMobileSidebarOpen((v) => !v)}
        onOpenCreateRoom={() => setRoomModalState('create')}
        onOpenEditRoom={() => setRoomModalState('edit')}
        onSelectImportFile={handleSelectImportFile}
        onRequestResetDefaults={() => setConfirmingReset(true)}
      />

      {activeView === 'master' ? (
        <MasterDataView
          key={`master-${masterInitialTab}-${masterMountNonce}`}
          initialTab={masterInitialTab}
          onOpenAssetIn3D={handleOpenAssetIn3D}
          onPlaceGlbIn3D={handlePlaceGlbIn3D}
          onTriggerAssetExcelImport={triggerTopBarImport}
        />
      ) : (
        <main className="app-body">
          <AssetSidebar
            activeRoom={activeRoom}
            allAssets={activeRoomAssets}
            filteredAssets={filteredAssets}
            categories={sidebarCategories}
            mobileOpen={mobileSidebarOpen}
            onCloseMobile={() => setMobileSidebarOpen(false)}
            onTriggerImportForRoom={triggerTopBarImport}
          />

          <OfficeCanvas activeRoom={activeRoom} visibleAssets={visible3DAssets} />

          <AssetDetailDrawer categories={allCategories} />
        </main>
      )}

      {roomModalState && (
        <RoomModal
          key={roomModalState === 'edit' ? `edit-${activeRoom.id}` : 'create-room'}
          mode={roomModalState}
          room={roomModalState === 'edit' ? activeRoom : undefined}
          canDelete={rooms.length > 1}
          roomAssetCount={activeRoomAssets.length}
          onClose={() => setRoomModalState(null)}
        />
      )}

      {pendingImport && (
        <ImportConfirmModal
          filename={pendingImport.filename}
          payload={pendingImport.payload}
          rooms={rooms}
          activeRoom={activeRoom}
          assetCountByRoom={assetCountByRoom}
          totalCurrentAssets={assets.length}
          onConfirm={handleConfirmImport}
          onCancel={() => setPendingImport(null)}
        />
      )}

      {confirmingReset && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
        >
          <div className="modal-card">
            <div className="modal-card__head">
              <h2 id="reset-modal-title">Kembalikan Data Awal?</h2>
              <button
                type="button"
                className="btn btn--icon btn--ghost"
                onClick={() => setConfirmingReset(false)}
                aria-label="Tutup dialog"
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-card__body">
              <p>
                Semua ruangan tambahan, kategori kustom, dan perubahan di browser (
                <code>localStorage</code>) akan diganti kembali dengan{' '}
                <strong>Ruang Subag Keuangan</strong> beserta data KIR awal dari{' '}
                <code>src/data/assets.json</code>.
              </p>
            </div>
            <div className="modal-card__foot">
              <button type="button" className="btn" onClick={() => setConfirmingReset(false)}>
                Batal
              </button>
              <button
                id="btn-confirm-reset-defaults"
                type="button"
                className="btn btn--danger"
                onClick={handleConfirmResetDefaults}
              >
                <RotateCcw size={14} />
                <span>Ya, Kembalikan Data Awal</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`toast ${toast.tone === 'error' ? 'toast--error' : ''}`}
          role="status"
          aria-live="polite"
        >
          {toast.tone === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default App;
