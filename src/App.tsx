import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, RotateCcw, X } from 'lucide-react';
import { OfficeCanvas } from './components/scene/OfficeCanvas';
import { TopBar } from './components/ui/TopBar';
import { AssetSidebar } from './components/ui/AssetSidebar';
import { AssetDetailDrawer } from './components/ui/AssetDetailDrawer';
import { ImportConfirmModal } from './components/ui/ImportConfirmModal';
import { useAssetStore } from './store/useAssetStore';
import { parseImportFile } from './utils/assetIO';
import type { AssetItem } from './types/asset';

interface PendingImport {
  filename: string;
  assets: AssetItem[];
}

export function App() {
  const assets = useAssetStore((s) => s.assets);
  const selectedAssetId = useAssetStore((s) => s.selectedAssetId);
  const searchQuery = useAssetStore((s) => s.searchQuery);
  const categoryFilter = useAssetStore((s) => s.categoryFilter);
  const statusFilter = useAssetStore((s) => s.statusFilter);
  const interactionMode = useAssetStore((s) => s.interactionMode);
  const toast = useAssetStore((s) => s.toast);

  const selectAsset = useAssetStore((s) => s.selectAsset);
  const cancelInteractionMode = useAssetStore((s) => s.cancelInteractionMode);
  const replaceAllAssets = useAssetStore((s) => s.replaceAllAssets);
  const resetToDefaultAssets = useAssetStore((s) => s.resetToDefaultAssets);
  const showToast = useAssetStore((s) => s.showToast);
  const clearToast = useAssetStore((s) => s.clearToast);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  // Auto-dismiss toast messages
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => clearToast(), 3400);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  // Escape key exits Place/Reposition mode, closes modals, or closes detail drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (pendingImport) {
        setPendingImport(null);
      } else if (confirmingReset) {
        setConfirmingReset(false);
      } else if (interactionMode !== 'view') {
        cancelInteractionMode();
      } else if (selectedAssetId) {
        selectAsset(null, false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    pendingImport,
    confirmingReset,
    interactionMode,
    selectedAssetId,
    cancelInteractionMode,
    selectAsset,
  ]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(assets.map((a) => a.category).filter(Boolean)));
    return unique.sort((a, b) => a.localeCompare(b, 'id'));
  }, [assets]);

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assets.filter((asset) => {
      if (categoryFilter !== 'ALL' && asset.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && asset.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        asset.code.toLowerCase().includes(q) ||
        asset.name.toLowerCase().includes(q) ||
        asset.category.toLowerCase().includes(q) ||
        asset.brand.toLowerCase().includes(q) ||
        asset.serial.toLowerCase().includes(q) ||
        asset.notes.toLowerCase().includes(q)
      );
    });
  }, [assets, searchQuery, categoryFilter, statusFilter]);

  // Keep selected pin visible in 3D even if active filters change
  const visible3DAssets = useMemo(() => {
    if (!selectedAssetId) return filteredAssets;
    const alreadyVisible = filteredAssets.some((a) => a.id === selectedAssetId);
    if (alreadyVisible) return filteredAssets;
    const selected = assets.find((a) => a.id === selectedAssetId);
    return selected ? [...filteredAssets, selected] : filteredAssets;
  }, [filteredAssets, selectedAssetId, assets]);

  const handleSelectImportFile = async (file: File) => {
    try {
      const parsed = await parseImportFile(file);
      setPendingImport({ filename: file.name, assets: parsed });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal membaca file impor. Periksa format file.';
      showToast(message, 'error');
    }
  };

  const handleConfirmImport = () => {
    if (!pendingImport) return;
    replaceAllAssets(pendingImport.assets);
    setPendingImport(null);
  };

  const handleConfirmResetDefaults = () => {
    resetToDefaultAssets();
    setConfirmingReset(false);
  };

  return (
    <div className="app-shell">
      <TopBar
        totalAssets={assets.length}
        mobileSidebarOpen={mobileSidebarOpen}
        onToggleMobileSidebar={() => setMobileSidebarOpen((v) => !v)}
        onSelectImportFile={handleSelectImportFile}
        onRequestResetDefaults={() => setConfirmingReset(true)}
      />

      <main className="app-body">
        <AssetSidebar
          allAssets={assets}
          filteredAssets={filteredAssets}
          categories={categories}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <OfficeCanvas visibleAssets={visible3DAssets} />

        <AssetDetailDrawer categories={categories} />
      </main>

      {pendingImport && (
        <ImportConfirmModal
          filename={pendingImport.filename}
          incomingAssets={pendingImport.assets}
          currentCount={assets.length}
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
                Semua perubahan yang tersimpan di browser (<code>localStorage</code>) akan diganti
                kembali dengan data awal dari <code>src/data/assets.json</code>.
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
