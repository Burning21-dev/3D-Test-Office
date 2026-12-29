import {
  Building2,
  Cuboid,
  Database,
  Home,
  Layers,
  MapPinPlus,
  Menu,
  Plus,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { useAssetStore } from '../../store/useAssetStore';
import type { AppView, AssetItem, RoomConfig } from '../../types/asset';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  rooms: RoomConfig[];
  categoriesCount: number;
  activeRoom: RoomConfig;
  allAssets: AssetItem[];
  mobileSidebarOpen: boolean;
  onToggleMobileSidebar: () => void;
  onOpenCreateRoom: () => void;
  onTriggerImportFile: () => void;
}

export function TopBar({
  activeView,
  onNavigate,
  rooms,
  categoriesCount,
  activeRoom,
  allAssets,
  mobileSidebarOpen,
  onToggleMobileSidebar,
  onOpenCreateRoom,
  onTriggerImportFile,
}: TopBarProps) {
  const interactionMode = useAssetStore((s) => s.interactionMode);
  const setActiveRoom = useAssetStore((s) => s.setActiveRoom);
  const togglePlaceMode = useAssetStore((s) => s.togglePlaceMode);

  const isPlaceMode = interactionMode === 'place';
  const isMapView = activeView === 'map';

  const countByRoom = allAssets.reduce<Record<string, number>>((acc, item) => {
    acc[item.roomId] = (acc[item.roomId] ?? 0) + 1;
    return acc;
  }, {});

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
          onClick={() => onNavigate('hero')}
          title="Kembali ke Beranda"
        >
          <div className="topbar__logo" aria-hidden="true">
            <Building2 size={17} />
          </div>
          <div className="topbar__titles">
            <h1 className="topbar__title">Peta Aset Kantor 3D</h1>
            <span className="topbar__subtitle">
              {rooms.length} Ruangan · {allAssets.length} Aset · {categoriesCount} Kategori
            </span>
          </div>
        </button>

        {/* Clean 4-Tab Primary Navigation */}
        <nav className="view-nav" aria-label="Navigasi tampilan aplikasi">
          <button
            id="nav-view-hero"
            type="button"
            className={`view-nav__btn ${activeView === 'hero' ? 'is-active' : ''}`}
            onClick={() => onNavigate('hero')}
          >
            <Home size={13} />
            <span className="btn__label-hide-md">Beranda</span>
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
          <button
            id="nav-view-settings"
            type="button"
            className={`view-nav__btn ${activeView === 'settings' ? 'is-active' : ''}`}
            onClick={() => onNavigate('settings')}
          >
            <SlidersHorizontal size={13} />
            <span>Pengaturan</span>
          </button>
        </nav>

        {/* Compact Room Switcher (only shown on Peta 3D) */}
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
              id="btn-add-room"
              type="button"
              className="room-switcher__btn"
              onClick={onOpenCreateRoom}
              title="Tambah ruangan baru"
              aria-label="Tambah ruangan baru"
            >
              <Plus size={14} />
            </button>
          </div>
        )}
      </div>

      <div className="topbar__actions">
        {isMapView && (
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

            <button
              id="btn-import-file"
              type="button"
              className="btn"
              onClick={onTriggerImportFile}
              title="Unggah file Excel KIR (.xlsx), CSV, atau cadangan JSON"
            >
              <Upload size={14} />
              <span className="btn__label-hide-sm">Impor Excel</span>
            </button>
          </>
        )}

        {activeView === 'settings' && (
          <button
            id="btn-settings-back-map"
            type="button"
            className="btn btn--primary"
            onClick={() => onNavigate('map')}
          >
            <Cuboid size={14} />
            <span>Buka Peta 3D</span>
          </button>
        )}
      </div>
    </header>
  );
}
