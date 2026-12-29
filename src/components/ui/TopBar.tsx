import { useRef, type ChangeEvent } from 'react';
import {
  Building2,
  Cuboid,
  Database,
  Download,
  FileSpreadsheet,
  Home,
  Layers,
  MapPinPlus,
  Menu,
  Plus,
  RotateCcw,
  Settings2,
  Upload,
  X,
} from 'lucide-react';
import { useAssetStore } from '../../store/useAssetStore';
import { exportAssetsToCsv, exportWorkspaceToJson } from '../../utils/assetIO';
import type { AppView, AssetCategory, AssetItem, RoomConfig } from '../../types/asset';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  rooms: RoomConfig[];
  categories: AssetCategory[];
  activeRoom: RoomConfig;
  activeRoomAssets: AssetItem[];
  allAssets: AssetItem[];
  mobileSidebarOpen: boolean;
  onToggleMobileSidebar: () => void;
  onOpenCreateRoom: () => void;
  onOpenEditRoom: () => void;
  onSelectImportFile: (file: File) => void;
  onRequestResetDefaults: () => void;
}

export function TopBar({
  activeView,
  onNavigate,
  rooms,
  categories,
  activeRoom,
  activeRoomAssets,
  allAssets,
  mobileSidebarOpen,
  onToggleMobileSidebar,
  onOpenCreateRoom,
  onOpenEditRoom,
  onSelectImportFile,
  onRequestResetDefaults,
}: TopBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const interactionMode = useAssetStore((s) => s.interactionMode);
  const setActiveRoom = useAssetStore((s) => s.setActiveRoom);
  const togglePlaceMode = useAssetStore((s) => s.togglePlaceMode);
  const showToast = useAssetStore((s) => s.showToast);

  const isPlaceMode = interactionMode === 'place';
  const isMapView = activeView === 'map';

  const countByRoom = allAssets.reduce<Record<string, number>>((acc, item) => {
    acc[item.roomId] = (acc[item.roomId] ?? 0) + 1;
    return acc;
  }, {});

  const handleExportJson = () => {
    exportWorkspaceToJson(rooms, allAssets, categories);
    showToast(
      `Cadangan penuh JSON (${rooms.length} ruangan, ${allAssets.length} aset, ${categories.length} kategori) diunduh.`,
      'success'
    );
  };

  const handleExportCsv = () => {
    exportAssetsToCsv(activeRoomAssets, activeRoom.name);
    showToast(
      `CSV ruangan "${activeRoom.name}" (${activeRoomAssets.length} aset) berhasil diunduh.`,
      'success'
    );
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelectImportFile(file);
    }
    e.target.value = '';
  };

  return (
    <header className="topbar">
      <div className="topbar__left">
        {isMapView && (
          <button
            id="btn-mobile-sidebar"
            type="button"
            className="topbar__menu-btn"
            onClick={onToggleMobileSidebar}
            aria-label="Buka atau tutup daftar aset"
          >
            {mobileSidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        )}

        <button
          type="button"
          className="topbar__brand topbar__brand-btn"
          onClick={() => onNavigate('landing')}
          title="Kembali ke Beranda"
        >
          <div className="topbar__logo" aria-hidden="true">
            <Building2 size={17} />
          </div>
          <div className="topbar__titles">
            <h1 className="topbar__title">Peta Aset Kantor 3D</h1>
            <span className="topbar__subtitle">
              {rooms.length} Ruangan · {allAssets.length} Aset · {categories.length} Kategori
            </span>
          </div>
        </button>

        {/* Primary View Switcher */}
        <nav className="view-nav" aria-label="Navigasi tampilan aplikasi">
          <button
            id="nav-view-landing"
            type="button"
            className={`view-nav__btn ${activeView === 'landing' ? 'is-active' : ''}`}
            onClick={() => onNavigate('landing')}
          >
            <Home size={13} />
            <span className="btn__label-hide-sm">Beranda</span>
          </button>
          <button
            id="nav-view-map"
            type="button"
            className={`view-nav__btn ${activeView === 'map' ? 'is-active' : ''}`}
            onClick={() => onNavigate('map')}
          >
            <Cuboid size={13} />
            <span>Peta 3D</span>
          </button>
          <button
            id="nav-view-master"
            type="button"
            className={`view-nav__btn ${activeView === 'master' ? 'is-active' : ''}`}
            onClick={() => onNavigate('master')}
          >
            <Database size={13} />
            <span>Master Data</span>
          </button>
        </nav>

        {/* Multi-Room Switcher (shown in Peta 3D) */}
        {isMapView && (
          <div className="room-switcher" aria-label="Pilih ruangan aktif">
            <Layers size={14} className="room-switcher__icon" />
            <select
              id="select-active-room"
              className="room-switcher__select"
              value={activeRoom.id}
              onChange={(e) => setActiveRoom(e.target.value)}
              aria-label="Ruangan aktif"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                  {r.floorLabel ? ` (${r.floorLabel})` : ''} · {countByRoom[r.id] ?? 0}
                </option>
              ))}
            </select>

            <button
              id="btn-edit-room"
              type="button"
              className="room-switcher__btn"
              onClick={onOpenEditRoom}
              title="Edit nama, ukuran, atau model ruangan aktif"
              aria-label="Pengaturan ruangan aktif"
            >
              <Settings2 size={14} />
            </button>

            <button
              id="btn-add-room"
              type="button"
              className="room-switcher__add"
              onClick={onOpenCreateRoom}
              title="Tambah ruangan baru"
            >
              <Plus size={14} />
              <span className="btn__label-hide-lg">Ruangan</span>
            </button>
          </div>
        )}
      </div>

      <div className="topbar__actions">
        {isMapView ? (
          <>
            <button
              id="btn-toggle-place-mode"
              type="button"
              className={`btn ${isPlaceMode ? 'btn--active-mode' : 'btn--primary'}`}
              onClick={togglePlaceMode}
            >
              {isPlaceMode ? <X size={15} /> : <MapPinPlus size={15} />}
              <span>{isPlaceMode ? 'Selesai Pin' : 'Tambah Pin'}</span>
            </button>

            <div className="topbar__divider" />

            <button
              id="btn-import-file"
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
              title="Upload file Excel (.xlsx), CSV, atau Backup JSON untuk ruangan ini atau ruangan baru"
            >
              <Upload size={14} />
              <span className="btn__label-hide-md">Impor Excel</span>
            </button>

            <button
              id="btn-export-csv"
              type="button"
              className="btn"
              onClick={handleExportCsv}
              title={`Unduh CSV inventaris ruangan "${activeRoom.name}"`}
            >
              <FileSpreadsheet size={14} />
              <span className="btn__label-hide-lg">CSV</span>
            </button>
          </>
        ) : (
          <button
            id="btn-add-room-from-master"
            type="button"
            className="btn"
            onClick={onOpenCreateRoom}
            title="Tambah ruangan baru"
          >
            <Plus size={14} />
            <span className="btn__label-hide-sm">Tambah Ruangan</span>
          </button>
        )}

        <button
          id="btn-export-json"
          type="button"
          className="btn"
          onClick={handleExportJson}
          title="Unduh cadangan penuh JSON (semua ruangan, kategori & koordinat 3D)"
        >
          <Download size={14} />
          <span className="btn__label-hide-lg">JSON</span>
        </button>

        <input
          ref={fileInputRef}
          id="input-import-file"
          type="file"
          accept=".xlsx,.xls,.csv,.json"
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
