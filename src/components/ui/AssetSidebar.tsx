import { useEffect, useMemo, useRef } from 'react';
import {
  Archive,
  Building2,
  MapPinOff,
  MapPinPlus,
  PackageSearch,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useAssetStore } from '../../store/useAssetStore';
import {
  PLACEMENT_LIST,
  PLACEMENT_META,
  STATUS_LIST,
  STATUS_META,
  type AssetItem,
  type AssetStatus,
  type RoomConfig,
  type StoragePlacement,
} from '../../types/asset';

interface AssetSidebarProps {
  activeRoom: RoomConfig;
  allAssets: AssetItem[];
  filteredAssets: AssetItem[];
  categories: string[];
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onTriggerImportForRoom: () => void;
}

export function AssetSidebar({
  activeRoom,
  allAssets,
  filteredAssets,
  categories,
  mobileOpen,
  onCloseMobile,
  onTriggerImportForRoom,
}: AssetSidebarProps) {
  const selectedAssetId = useAssetStore((s) => s.selectedAssetId);
  const hoveredAssetId = useAssetStore((s) => s.hoveredAssetId);
  const searchQuery = useAssetStore((s) => s.searchQuery);
  const categoryFilter = useAssetStore((s) => s.categoryFilter);
  const statusFilter = useAssetStore((s) => s.statusFilter);
  const placementFilter = useAssetStore((s) => s.placementFilter);

  const selectAsset = useAssetStore((s) => s.selectAsset);
  const setHoveredAsset = useAssetStore((s) => s.setHoveredAsset);
  const setSearchQuery = useAssetStore((s) => s.setSearchQuery);
  const setCategoryFilter = useAssetStore((s) => s.setCategoryFilter);
  const setStatusFilter = useAssetStore((s) => s.setStatusFilter);
  const setPlacementFilter = useAssetStore((s) => s.setPlacementFilter);
  const startPlaceExistingAsset = useAssetStore((s) => s.startPlaceExistingAsset);

  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    if (!selectedAssetId) return;
    const node = itemRefs.current.get(selectedAssetId);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedAssetId]);

  const childCountByParent = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of allAssets) {
      if (item.parentAssetId) {
        map[item.parentAssetId] = (map[item.parentAssetId] ?? 0) + 1;
      }
    }
    return map;
  }, [allAssets]);

  const assetById = useMemo(() => new Map(allAssets.map((a) => [a.id, a])), [allAssets]);

  const unplacedCount = useMemo(
    () => allAssets.filter((a) => a.unplaced).length,
    [allAssets]
  );

  const counts = useMemo(
    () =>
      allAssets.reduce(
        (acc, item) => {
          acc[item.status] += 1;
          return acc;
        },
        { Active: 0, Maintenance: 0, Broken: 0 } as Record<AssetStatus, number>
      ),
    [allAssets]
  );

  const hasFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    placementFilter !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setStatusFilter('ALL');
    setPlacementFilter('ALL');
  };

  return (
    <aside className={`sidebar ${mobileOpen ? 'is-open' : ''}`} aria-label="Daftar Aset Kantor">
      <div className="sidebar__room-strip">
        <div className="sidebar__room-info">
          <Building2 size={13} />
          <span className="sidebar__room-name">{activeRoom.name}</span>
          {activeRoom.floorLabel && (
            <span className="sidebar__room-floor">{activeRoom.floorLabel}</span>
          )}
        </div>
        <span className="sidebar__room-dim">
          {activeRoom.width}×{activeRoom.length}m
        </span>
      </div>

      <div className="sidebar__header">
        <div className="stats-strip">
          <button
            id="filter-stat-all"
            type="button"
            className={`stat-tile ${statusFilter === 'ALL' ? 'is-active' : ''}`}
            onClick={() => setStatusFilter('ALL')}
          >
            <span className="stat-tile__head">Total</span>
            <span className="stat-tile__value">{allAssets.length}</span>
          </button>

          {STATUS_LIST.map((st) => {
            const meta = STATUS_META[st];
            return (
              <button
                key={st}
                id={`filter-stat-${st.toLowerCase()}`}
                type="button"
                className={`stat-tile ${statusFilter === st ? 'is-active' : ''}`}
                onClick={() => setStatusFilter(statusFilter === st ? 'ALL' : st)}
              >
                <span className="stat-tile__head">
                  <span className="stat-tile__dot" style={{ backgroundColor: meta.color }} />
                  {meta.label}
                </span>
                <span className="stat-tile__value">{counts[st]}</span>
              </button>
            );
          })}
        </div>

        {unplacedCount > 0 && (
          <button
            id="btn-filter-unplaced"
            type="button"
            className={`unplaced-queue-banner ${placementFilter === 'UNPLACED' ? 'is-active' : ''}`}
            onClick={() =>
              setPlacementFilter(placementFilter === 'UNPLACED' ? 'ALL' : 'UNPLACED')
            }
          >
            <span className="unplaced-queue-banner__left">
              <MapPinOff size={14} />
              <span>Belum Dipetakan</span>
            </span>
            <span className="unplaced-queue-banner__count">{unplacedCount}</span>
          </button>
        )}

        <div className="search-box">
          <Search size={15} className="search-box__icon" />
          <input
            id="input-asset-search"
            type="text"
            className="search-box__input"
            placeholder="Cari kode, nama, laci, lemari..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="search-box__clear"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus kata kunci pencarian"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="filter-row">
          <select
            id="select-category-filter"
            className="select-field"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter kategori aset"
          >
            <option value="ALL">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            id="select-status-filter"
            className="select-field"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as AssetStatus | 'ALL')}
            aria-label="Filter status aset"
          >
            <option value="ALL">Semua Status</option>
            {STATUS_LIST.map((st) => (
              <option key={st} value={st}>
                {STATUS_META[st].label}
              </option>
            ))}
          </select>
        </div>

        {/* Storage placement quick filter */}
        <select
          id="select-placement-filter"
          className="select-field"
          value={placementFilter}
          onChange={(e) =>
            setPlacementFilter(e.target.value as StoragePlacement | 'ALL' | 'UNPLACED')
          }
          aria-label="Filter posisi penyimpanan aset"
        >
          <option value="ALL">Semua Posisi Simpan (Permukaan, Laci, Lemari)</option>
          <option value="UNPLACED">Belum Dipetakan ({unplacedCount})</option>
          {PLACEMENT_LIST.map((pl) => (
            <option key={pl} value={pl}>
              {PLACEMENT_META[pl].label}
            </option>
          ))}
        </select>
      </div>

      <div className="sidebar__meta">
        <span>
          Menampilkan <strong>{filteredAssets.length}</strong> dari {allAssets.length} aset
        </span>
        {hasFilters && (
          <button type="button" className="sidebar__reset-filter" onClick={handleResetFilters}>
            Reset Filter
          </button>
        )}
      </div>

      <div className="asset-list" role="list">
        {filteredAssets.length === 0 ? (
          <div className="sidebar__empty">
            <PackageSearch size={28} strokeWidth={1.6} />
            {allAssets.length === 0 ? (
              <>
                <p>
                  Ruangan <strong>{activeRoom.name}</strong> belum memiliki aset. Klik{' '}
                  <strong>Tambah Pin</strong> di 3D atau unggah file Excel/CSV untuk ruangan ini.
                </p>
                <button
                  id="btn-empty-import-excel"
                  type="button"
                  className="btn btn--primary"
                  onClick={onTriggerImportForRoom}
                >
                  <Upload size={14} />
                  <span>Upload Excel / CSV Ruangan Ini</span>
                </button>
              </>
            ) : (
              <>
                <p>Tidak ada aset yang cocok dengan filter pencarian.</p>
                {hasFilters && (
                  <button type="button" className="btn" onClick={handleResetFilters}>
                    Tampilkan Semua Aset
                  </button>
                )}
              </>
            )}
          </div>
        ) : (
          filteredAssets.map((asset) => {
            const meta = STATUS_META[asset.status];
            const isSelected = asset.id === selectedAssetId;
            const isHovered = asset.id === hoveredAssetId;
            const placement = asset.placement ?? 'surface';
            const isHidden = placement !== 'surface';
            const childCount = childCountByParent[asset.id] ?? 0;
            const parentAsset = asset.parentAssetId ? assetById.get(asset.parentAssetId) : undefined;

            return (
              <div
                key={asset.id}
                id={`asset-item-${asset.id}`}
                ref={(el) => {
                  if (el) {
                    itemRefs.current.set(asset.id, el);
                  } else {
                    itemRefs.current.delete(asset.id);
                  }
                }}
                role="listitem"
                tabIndex={0}
                className={`asset-card ${isSelected ? 'is-selected' : ''} ${
                  isHovered ? 'is-hovered' : ''
                } ${asset.unplaced ? 'is-unplaced' : ''}`}
                onClick={() => {
                  selectAsset(asset.id, true);
                  onCloseMobile();
                }}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    selectAsset(asset.id, true);
                    onCloseMobile();
                  }
                }}
                onMouseEnter={() => setHoveredAsset(asset.id)}
                onMouseLeave={() => setHoveredAsset(null)}
              >
                <div className="asset-card__top">
                  <span className="asset-card__code-wrap">
                    <span className="asset-card__dot" style={{ backgroundColor: meta.color }} />
                    <span className="asset-card__code">{asset.code}</span>
                    {asset.unplaced && (
                      <span className="unplaced-chip">Belum Dipetakan</span>
                    )}
                    {childCount > 0 && (
                      <span
                        className="asset-card__children-badge"
                        title={`Berisi ${childCount} aset tersimpan`}
                      >
                        <Archive size={10} />+{childCount} isi
                      </span>
                    )}
                  </span>

                  <span
                    className="status-badge"
                    style={{
                      backgroundColor: meta.softBg,
                      color: meta.softText,
                      borderColor: meta.softBorder,
                    }}
                  >
                    {meta.label}
                  </span>
                </div>

                <div className="asset-card__name">{asset.name}</div>

                {isHidden && (
                  <div className="asset-card__placement-row">
                    <span className="placement-chip">{PLACEMENT_META[placement].shortLabel}</span>
                    <span className="asset-card__placement-detail">
                      {[asset.storageDetail, parentAsset ? `di ${parentAsset.code}` : '']
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                )}

                <div className="asset-card__sub">
                  <span className="asset-card__sub-text">
                    {asset.category} · {asset.brand}
                  </span>
                  {asset.unplaced ? (
                    <button
                      id={`btn-place-asset-${asset.id}`}
                      type="button"
                      className="asset-card__place-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        startPlaceExistingAsset(asset.id);
                        onCloseMobile();
                      }}
                    >
                      <MapPinPlus size={12} />
                      <span>Taruh di 3D</span>
                    </button>
                  ) : (
                    <span className="asset-card__coords">
                      [{asset.position[0].toFixed(1)}, {asset.position[2].toFixed(1)}]
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
