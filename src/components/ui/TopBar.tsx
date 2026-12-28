import { useRef, type ChangeEvent } from 'react';
import {
  Building2,
  Download,
  FileSpreadsheet,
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
import type { AssetItem, RoomConfig } from '../../types/asset';

interface TopBarProps {
  rooms: RoomConfig[];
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
  rooms,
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

  const countByRoom = allAssets.reduce<Record<string, number>>((acc, item) => {
    acc[item.roomId] = (acc[item.roomId] ?? 0) + 1;
    return acc;
  }, {});

  const handleExportJson = () => {
    exportWorkspaceToJson(rooms, allAssets);
    showToast(
      `Cadangan penuh JSON (${rooms.length} ruangan, ${allAssets.length} aset) berhasil diunduh.`,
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
              {rooms.length} Ruangan · {allAssets.length} Total Aset
            </span>
          </div>
        </div>

        <div className="topbar__divider topbar__hide-xs" />

        {/* Multi-Room Switcher & Controls */}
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
            <span className="btn__label-hide-md">Ruangan</span>
          </button>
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
          <span className="btn__label-hide-sm">Impor Excel / CSV</span>
        </button>

        <button
          id="btn-export-csv"
          type="button"
          className="btn"
          onClick={handleExportCsv}
          title={`Unduh CSV inventaris ruangan "${activeRoom.name}"`}
        >
          <FileSpreadsheet size={14} />
          <span className="btn__label-hide-md">CSV</span>
        </button>

        <button
          id="btn-export-json"
          type="button"
          className="btn"
          onClick={handleExportJson}
          title="Unduh cadangan penuh JSON (semua ruangan & koordinat 3D)"
        >
          <Download size={14} />
          <span className="btn__label-hide-md">JSON</span>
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
