import { useRef, type ChangeEvent } from 'react';
import {
  Building2,
  Download,
  FileSpreadsheet,
  MapPinPlus,
  Menu,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { useAssetStore } from '../../store/useAssetStore';
import { exportAssetsToCsv, exportAssetsToJson } from '../../utils/assetIO';

interface TopBarProps {
  totalAssets: number;
  mobileSidebarOpen: boolean;
  onToggleMobileSidebar: () => void;
  onSelectImportFile: (file: File) => void;
  onRequestResetDefaults: () => void;
}

export function TopBar({
  totalAssets,
  mobileSidebarOpen,
  onToggleMobileSidebar,
  onSelectImportFile,
  onRequestResetDefaults,
}: TopBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const assets = useAssetStore((s) => s.assets);
  const interactionMode = useAssetStore((s) => s.interactionMode);
  const togglePlaceMode = useAssetStore((s) => s.togglePlaceMode);
  const showToast = useAssetStore((s) => s.showToast);

  const isPlaceMode = interactionMode === 'place';

  const handleExportJson = () => {
    exportAssetsToJson(assets);
    showToast(`Cadangan JSON (${assets.length} aset) berhasil diunduh.`, 'success');
  };

  const handleExportCsv = () => {
    exportAssetsToCsv(assets);
    showToast(`File CSV siap spreadsheet (${assets.length} aset) berhasil diunduh.`, 'success');
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelectImportFile(file);
    }
    // Reset value so picking the same filename again still triggers onChange
    e.target.value = '';
  };

  return (
    <header className="topbar">
      <div className="topbar__left">
        <button
          id="btn-mobile-sidebar"
          type="button"
          className="topbar__menu-btn"
          onClick={onToggleMobileSidebar}
          aria-label="Buka atau tutup daftar aset"
        >
          {mobileSidebarOpen ? <X size={18} /> : <Menu size={18} />}
        </button>

        <div className="topbar__brand">
          <div className="topbar__logo" aria-hidden="true">
            <Building2 size={18} />
          </div>
          <div className="topbar__titles">
            <h1 className="topbar__title">Peta Aset Kantor 3D</h1>
            <span className="topbar__subtitle">
              Pemetaan Inventaris Ruang Kerja · {totalAssets} Aset Terdaftar
            </span>
          </div>
        </div>
      </div>

      <div className="topbar__actions">
        <button
          id="btn-toggle-place-mode"
          type="button"
          className={`btn ${isPlaceMode ? 'btn--active-mode' : 'btn--primary'}`}
          onClick={togglePlaceMode}
        >
          {isPlaceMode ? <X size={15} /> : <MapPinPlus size={15} />}
          <span>{isPlaceMode ? 'Selesai Tambah Pin' : 'Tambah Pin'}</span>
        </button>

        <div className="topbar__divider" />

        <button
          id="btn-export-json"
          type="button"
          className="btn"
          onClick={handleExportJson}
          title="Unduh cadangan penuh JSON beserta koordinat 3D"
        >
          <Download size={14} />
          <span className="btn__label-hide-sm">Ekspor JSON</span>
        </button>

        <button
          id="btn-export-csv"
          type="button"
          className="btn"
          onClick={handleExportCsv}
          title="Unduh file CSV siap buka di Excel / Spreadsheet"
        >
          <FileSpreadsheet size={14} />
          <span className="btn__label-hide-sm">Ekspor CSV</span>
        </button>

        <button
          id="btn-import-file"
          type="button"
          className="btn"
          onClick={() => fileInputRef.current?.click()}
          title="Impor data aset dari file JSON, CSV, atau Excel (.xlsx)"
        >
          <Upload size={14} />
          <span className="btn__label-hide-sm">Impor JSON / CSV</span>
        </button>

        <input
          ref={fileInputRef}
          id="input-import-file"
          type="file"
          accept=".json,.csv,.xlsx,.xls"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />

        <button
          id="btn-reset-defaults"
          type="button"
          className="btn btn--icon btn--ghost"
          onClick={onRequestResetDefaults}
          title="Kembalikan data ke inventaris awal"
          aria-label="Kembalikan data ke inventaris awal"
        >
          <RotateCcw size={15} />
        </button>
      </div>
    </header>
  );
}
