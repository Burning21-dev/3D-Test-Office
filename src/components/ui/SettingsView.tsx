import { useMemo, useState } from 'react';
import {
  Box,
  Building2,
  Camera,
  Database,
  Download,
  FileSpreadsheet,
  FolderSync,
  HardDrive,
  Layers,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  ScanEye,
  SlidersHorizontal,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAssetStore } from '../../store/useAssetStore';
import {
  exportAssetsToCsv,
  exportCategoriesToCsv,
  exportWorkspaceToJson,
} from '../../utils/assetIO';
import { ROOM_TEMPLATE_OPTIONS, type RoomConfig } from '../../types/asset';

type SettingsSection = 'rooms' | 'display' | 'backup' | 'storage';

interface SettingsViewProps {
  activeRoom: RoomConfig;
  activeRoomAssetsCount: number;
  onOpenCreateRoom: () => void;
  onOpenEditRoom: (roomId: string) => void;
  onOpenRoomIn3D: (roomId: string) => void;
  onTriggerImportFile: () => void;
  onRequestResetDefaults: () => void;
}

const SECTION_NAV: Array<{
  id: SettingsSection;
  label: string;
  desc: string;
  icon: typeof Building2;
}> = [
  {
    id: 'rooms',
    label: 'Ruangan 3D',
    desc: 'Kelola daftar ruangan & model',
    icon: Building2,
  },
  {
    id: 'display',
    label: 'Tampilan 3D',
    desc: 'X-Ray, label pin & sumber ruang',
    icon: SlidersHorizontal,
  },
  {
    id: 'backup',
    label: 'Impor & Backup',
    desc: 'Excel KIR, CSV & JSON penuh',
    icon: FolderSync,
  },
  {
    id: 'storage',
    label: 'Penyimpanan & Reset',
    desc: 'Cache lokal & kembalikan awal',
    icon: HardDrive,
  },
];

export function SettingsView({
  activeRoom,
  activeRoomAssetsCount,
  onOpenCreateRoom,
  onOpenEditRoom,
  onOpenRoomIn3D,
  onTriggerImportFile,
  onRequestResetDefaults,
}: SettingsViewProps) {
  const rooms = useAssetStore((s) => s.rooms);
  const categories = useAssetStore((s) => s.categories);
  const assets = useAssetStore((s) => s.assets);
  const xrayMode = useAssetStore((s) => s.xrayMode);
  const showAllLabels = useAssetStore((s) => s.showAllLabels);
  const glbAvailable = useAssetStore((s) => s.glbAvailable);
  const roomModelMode = useAssetStore((s) => s.roomModelMode);

  const deleteRoom = useAssetStore((s) => s.deleteRoom);
  const toggleXrayMode = useAssetStore((s) => s.toggleXrayMode);
  const toggleShowAllLabels = useAssetStore((s) => s.toggleShowAllLabels);
  const setRoomModelMode = useAssetStore((s) => s.setRoomModelMode);
  const resetCameraView = useAssetStore((s) => s.resetCameraView);
  const showToast = useAssetStore((s) => s.showToast);

  const [section, setSection] = useState<SettingsSection>('rooms');
  const [confirmDeleteRoomId, setConfirmDeleteRoomId] = useState<string | null>(null);

  const countByRoom = useMemo(() => {
    const map: Record<string, number> = {};
    for (const a of assets) {
      map[a.roomId] = (map[a.roomId] ?? 0) + 1;
    }
    return map;
  }, [assets]);

  const activeRoomAssets = useMemo(
    () => assets.filter((a) => a.roomId === activeRoom.id),
    [assets, activeRoom.id]
  );

  const approxStorageKb = useMemo(() => {
    try {
      const raw = window.localStorage.getItem('office-asset-map-storage-v1') ?? '';
      return Math.max(1, Math.round((raw.length * 2) / 1024));
    } catch {
      return 0;
    }
  }, []);

  const handleExportActiveCsv = () => {
    exportAssetsToCsv(activeRoomAssets, activeRoom.name);
    showToast(
      `CSV ruangan "${activeRoom.name}" (${activeRoomAssets.length} aset) berhasil diunduh.`,
      'success'
    );
  };

  const handleExportAllCsv = () => {
    exportAssetsToCsv(assets, 'semua-ruangan');
    showToast(`CSV seluruh ruangan (${assets.length} aset) berhasil diunduh.`, 'success');
  };

  const handleExportCategoriesCsv = () => {
    exportCategoriesToCsv(categories);
    showToast(`CSV Master Kategori (${categories.length} kategori) berhasil diunduh.`, 'success');
  };

  const handleExportJsonBackup = () => {
    exportWorkspaceToJson(rooms, assets, categories);
    showToast(
      `Cadangan penuh JSON (${rooms.length} ruangan, ${assets.length} aset, ${categories.length} kategori) diunduh.`,
      'success'
    );
  };

  return (
    <section className="settings-view view-enter" aria-label="Pengaturan Aplikasi">
      <div className="settings-view__inner">
        <div className="settings-header">
          <div>
            <h2 className="master-header__title">Pengaturan Ruang Kerja &amp; Aplikasi</h2>
            <p className="master-header__sub">
              Atur manajemen ruangan 3D, preferensi tampilan kamera/X-Ray, impor Excel KIR, ekspor
              cadangan, dan penyimpanan lokal dalam satu menu terpadu.
            </p>
          </div>
        </div>

        <div className="settings-layout">
          {/* Left Settings Navigation */}
          <aside className="settings-nav" aria-label="Kategori pengaturan">
            {SECTION_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              return (
                <button
                  key={item.id}
                  id={`settings-tab-${item.id}`}
                  type="button"
                  className={`settings-nav__item ${isActive ? 'is-active' : ''}`}
                  onClick={() => setSection(item.id)}
                >
                  <span className="settings-nav__icon">
                    <Icon size={16} />
                  </span>
                  <span className="settings-nav__text">
                    <strong>{item.label}</strong>
                    <span>{item.desc}</span>
                  </span>
                </button>
              );
            })}
          </aside>

          {/* Right Settings Content Panel */}
          <div key={section} className="settings-content tab-panel-animate">
            {/* ==================== SECTION 1: RUANGAN 3D ==================== */}
            {section === 'rooms' && (
              <div className="settings-stack">
                <div className="settings-card">
                  <div className="settings-card__head">
                    <div>
                      <h3>Daftar Ruangan 3D ({rooms.length})</h3>
                      <p>
                        Tambah ruangan baru, ubah nama/lantai/ukuran, atau unggah file model ruang
                        .glb per ruangan.
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <a
                        href="/office.glb"
                        download
                        className="btn"
                        style={{ textDecoration: 'none' }}
                      >
                        <Download size={14} />
                        <span>Unduh office.glb</span>
                      </a>
                      <button
                        id="btn-settings-add-room"
                        type="button"
                        className="btn btn--primary"
                        onClick={onOpenCreateRoom}
                      >
                        <Plus size={14} />
                        <span>Tambah Ruangan</span>
                      </button>
                    </div>
                  </div>

                  <div className="settings-room-list">
                    {rooms.map((room) => {
                      const tplMeta = ROOM_TEMPLATE_OPTIONS.find((t) => t.value === room.template);
                      const isCurrent = room.id === activeRoom.id;
                      const count = countByRoom[room.id] ?? 0;

                      return (
                        <div
                          key={room.id}
                          className={`settings-room-row ${isCurrent ? 'is-current' : ''}`}
                        >
                          <div className="settings-room-row__info">
                            <div className="settings-room-row__title">
                              <strong>{room.name}</strong>
                              {room.floorLabel && (
                                <span className="sidebar__room-floor">{room.floorLabel}</span>
                              )}
                              {isCurrent && <span className="settings-pill-active">Aktif</span>}
                            </div>
                            <span className="settings-room-row__meta">
                              {tplMeta?.label ?? room.template} · {room.width}m × {room.length}m ·{' '}
                              {count} aset
                            </span>
                          </div>

                          <div className="settings-room-row__actions">
                            <button
                              type="button"
                              className="btn"
                              style={{ height: '30px', padding: '0 10px', fontSize: '12px' }}
                              onClick={() => onOpenRoomIn3D(room.id)}
                            >
                              <MapPin size={13} />
                              <span>Buka di 3D</span>
                            </button>
                            <button
                              id={`btn-settings-edit-room-${room.id}`}
                              type="button"
                              className="btn btn--icon"
                              style={{ height: '30px', width: '30px' }}
                              title="Edit pengaturan ruangan"
                              onClick={() => onOpenEditRoom(room.id)}
                            >
                              <Pencil size={13} />
                            </button>
                            {rooms.length > 1 &&
                              (confirmDeleteRoomId === room.id ? (
                                <button
                                  type="button"
                                  className="btn btn--danger"
                                  style={{ height: '30px', padding: '0 9px', fontSize: '11.5px' }}
                                  onClick={() => {
                                    deleteRoom(room.id);
                                    setConfirmDeleteRoomId(null);
                                  }}
                                >
                                  Hapus?
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn--icon btn--ghost"
                                  style={{ height: '30px', width: '30px' }}
                                  title="Hapus ruangan"
                                  onClick={() => setConfirmDeleteRoomId(room.id)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SECTION 2: TAMPILAN 3D ==================== */}
            {section === 'display' && (
              <div className="settings-stack">
                <div className="settings-card">
                  <div className="settings-card__head">
                    <div>
                      <h3>Sumber Model 3D Ruang Utama</h3>
                      <p>
                        Pilih apakah ruang utama menggunakan file biner <code>public/office.glb</code>{' '}
                        atau model prosedural ringan bawaan.
                      </p>
                    </div>
                    <span className="placement-chip">
                      {glbAvailable ? 'office.glb Terdeteksi' : 'Mode Prosedural Siap'}
                    </span>
                  </div>

                  <div className="settings-mode-grid" role="radiogroup" aria-label="Mode model ruangan">
                    {(
                      [
                        {
                          value: 'auto',
                          title: 'Otomatis (Disarankan)',
                          desc: 'Otomatis memuat office.glb jika tersedia, dengan fallback prosedural.',
                        },
                        {
                          value: 'glb',
                          title: 'Model office.glb',
                          desc: 'Gunakan file 3D ruangan glTF biner hasil ekspor terbaru.',
                        },
                        {
                          value: 'procedural',
                          title: 'Ruang Prosedural',
                          desc: 'Rendering ringan langsung dari geometri Three.js dengan tekstur keramik.',
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        id={`btn-room-mode-${opt.value}`}
                        type="button"
                        className={`room-template-card ${
                          roomModelMode === opt.value ? 'is-selected' : ''
                        }`}
                        onClick={() => {
                          setRoomModelMode(opt.value);
                          showToast(`Mode ruang 3D diubah ke "${opt.title}".`, 'info');
                        }}
                      >
                        <strong>{opt.title}</strong>
                        <span>{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="settings-card">
                  <div className="settings-card__head">
                    <div>
                      <h3>Visualisasi Pin, X-Ray &amp; Kamera</h3>
                      <p>Preferensi tampilan yang langsung berlaku pada layar Peta 3D.</p>
                    </div>
                  </div>

                  <div className="settings-toggle-list">
                    <div className="settings-toggle-row">
                      <div className="settings-toggle-row__copy">
                        <span className="settings-toggle-row__icon">
                          <ScanEye size={16} />
                        </span>
                        <div>
                          <strong>Mode X-Ray (Tembus Pandang Laci &amp; Lemari)</strong>
                          <span>
                            Buat meja, laci, dan lemari menjadi semi-transparan agar aset tersembunyi
                            (UPS bawah meja, hardisk laci, mesin ketik lemari) terlihat jelas.
                          </span>
                        </div>
                      </div>
                      <button
                        id="switch-settings-xray"
                        type="button"
                        role="switch"
                        aria-checked={xrayMode}
                        className={`toggle-switch ${xrayMode ? 'is-on' : ''}`}
                        onClick={toggleXrayMode}
                      >
                        <span className="toggle-switch__thumb" />
                      </button>
                    </div>

                    <div className="settings-toggle-row">
                      <div className="settings-toggle-row__copy">
                        <span className="settings-toggle-row__icon">
                          <Tag size={16} />
                        </span>
                        <div>
                          <strong>Tampilkan Semua Label Kode Pin 3D</strong>
                          <span>
                            Menampilkan label kode KIB/aset di atas seluruh pin secara bersamaan
                            (bukan hanya saat diarahkan kursor).
                          </span>
                        </div>
                      </div>
                      <button
                        id="switch-settings-labels"
                        type="button"
                        role="switch"
                        aria-checked={showAllLabels}
                        className={`toggle-switch ${showAllLabels ? 'is-on' : ''}`}
                        onClick={toggleShowAllLabels}
                      >
                        <span className="toggle-switch__thumb" />
                      </button>
                    </div>

                    <div className="settings-toggle-row">
                      <div className="settings-toggle-row__copy">
                        <span className="settings-toggle-row__icon">
                          <Camera size={16} />
                        </span>
                        <div>
                          <strong>Sudut Pandang Kamera Default</strong>
                          <span>
                            Kembalikan posisi orbit kamera 3D ke sudut isometrik awal ruangan aktif.
                          </span>
                        </div>
                      </div>
                      <button
                        id="btn-settings-reset-cam"
                        type="button"
                        className="btn"
                        onClick={() => {
                          resetCameraView();
                          showToast('Posisi kamera 3D dikembalikan ke sudut awal.', 'info');
                        }}
                      >
                        <RotateCcw size={13} />
                        <span>Reset Kamera</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SECTION 3: IMPOR & BACKUP ==================== */}
            {section === 'backup' && (
              <div className="settings-stack">
                <div className="settings-card">
                  <div className="settings-card__head">
                    <div>
                      <h3>Impor Data Excel KIR, CSV &amp; Cadangan JSON</h3>
                      <p>
                        Mendukung impor otomatis format <strong>Kartu Inventaris Ruangan (KIR)</strong>{' '}
                        (.xlsx/.xls), spreadsheet biasa (.csv), serta pemulihan cadangan penuh .json.
                      </p>
                    </div>
                  </div>
                  <div className="settings-action-row">
                    <button
                      id="btn-settings-import-file"
                      type="button"
                      className="btn btn--primary"
                      onClick={onTriggerImportFile}
                    >
                      <Upload size={14} />
                      <span>Pilih File Excel KIR / CSV / JSON</span>
                    </button>
                  </div>
                </div>

                <div className="settings-card">
                  <div className="settings-card__head">
                    <div>
                      <h3>Ekspor Laporan Spreadsheet &amp; Cadangan Penuh</h3>
                      <p>
                        Unduh daftar aset siap buka di Microsoft Excel atau simpan cadangan penuh
                        seluruh ruangan beserta koordinat dan konfigurasi objek 3D.
                      </p>
                    </div>
                  </div>

                  <div className="settings-export-grid">
                    <button
                      id="btn-settings-export-room-csv"
                      type="button"
                      className="settings-export-tile"
                      onClick={handleExportActiveCsv}
                    >
                      <FileSpreadsheet size={18} />
                      <strong>CSV Ruangan Aktif</strong>
                      <span>
                        {activeRoom.name} ({activeRoomAssetsCount} aset)
                      </span>
                    </button>

                    <button
                      id="btn-settings-export-all-csv"
                      type="button"
                      className="settings-export-tile"
                      onClick={handleExportAllCsv}
                    >
                      <Layers size={18} />
                      <strong>CSV Semua Ruangan</strong>
                      <span>
                        {rooms.length} ruangan ({assets.length} total aset)
                      </span>
                    </button>

                    <button
                      id="btn-settings-export-cat-csv"
                      type="button"
                      className="settings-export-tile"
                      onClick={handleExportCategoriesCsv}
                    >
                      <Database size={18} />
                      <strong>CSV Master Kategori</strong>
                      <span>{categories.length} kategori beserta model default</span>
                    </button>

                    <button
                      id="btn-settings-export-json"
                      type="button"
                      className="settings-export-tile settings-export-tile--accent"
                      onClick={handleExportJsonBackup}
                    >
                      <Download size={18} />
                      <strong>Cadangan Penuh JSON (v3)</strong>
                      <span>Semua ruangan, kategori, koordinat &amp; model 3D</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SECTION 4: PENYIMPANAN & RESET ==================== */}
            {section === 'storage' && (
              <div className="settings-stack">
                <div className="settings-card">
                  <div className="settings-card__head">
                    <div>
                      <h3>Ringkasan Penyimpanan Browser (localStorage)</h3>
                      <p>
                        Aplikasi berjalan mandiri di browser Anda — setiap perubahan tersimpan
                        otomatis tanpa memerlukan server database.
                      </p>
                    </div>
                  </div>

                  <div className="settings-metrics">
                    <div className="settings-metric-box">
                      <Box size={15} />
                      <strong>{assets.length}</strong>
                      <span>Total Aset Tersimpan</span>
                    </div>
                    <div className="settings-metric-box">
                      <Building2 size={15} />
                      <strong>{rooms.length}</strong>
                      <span>Ruangan 3D</span>
                    </div>
                    <div className="settings-metric-box">
                      <Database size={15} />
                      <strong>{categories.length}</strong>
                      <span>Master Kategori</span>
                    </div>
                    <div className="settings-metric-box">
                      <HardDrive size={15} />
                      <strong>~{approxStorageKb} KB</strong>
                      <span>Ukuran Cache Lokal</span>
                    </div>
                  </div>
                </div>

                <div className="settings-card settings-card--danger">
                  <div className="settings-card__head">
                    <div>
                      <h3>Kembalikan ke Data Awal KIR</h3>
                      <p>
                        Menghapus seluruh ruangan tambahan dan perubahan di browser, lalu memuat
                        ulang 79 aset KIR awal untuk <strong>Ruang Subag Keuangan</strong>. Disarankan
                        mengunduh Cadangan Penuh JSON terlebih dahulu.
                      </p>
                    </div>
                  </div>
                  <div className="settings-action-row">
                    <button
                      id="btn-settings-reset-defaults"
                      type="button"
                      className="btn btn--danger-soft"
                      onClick={onRequestResetDefaults}
                    >
                      <RotateCcw size={14} />
                      <span>Kembalikan Data Awal KIR</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
