import { useEffect, useRef } from 'react';
import { PackageSearch, Search, X } from 'lucide-react';
import { useAssetStore } from '../../store/useAssetStore';
import { STATUS_LIST, STATUS_META, type AssetItem, type AssetStatus } from '../../types/asset';

interface AssetSidebarProps {
  allAssets: AssetItem[];
  filteredAssets: AssetItem[];
  categories: string[];
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AssetSidebar({
  allAssets,
  filteredAssets,
  categories,
  mobileOpen,
  onCloseMobile,
}: AssetSidebarProps) {
  const selectedAssetId = useAssetStore((s) => s.selectedAssetId);
  const hoveredAssetId = useAssetStore((s) => s.hoveredAssetId);
  const searchQuery = useAssetStore((s) => s.searchQuery);
  const categoryFilter = useAssetStore((s) => s.categoryFilter);
  const statusFilter = useAssetStore((s) => s.statusFilter);

  const selectAsset = useAssetStore((s) => s.selectAsset);
  const setHoveredAsset = useAssetStore((s) => s.setHoveredAsset);
  const setSearchQuery = useAssetStore((s) => s.setSearchQuery);
  const setCategoryFilter = useAssetStore((s) => s.setCategoryFilter);
  const setStatusFilter = useAssetStore((s) => s.setStatusFilter);

  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  // Two-way sync: scroll highlighted asset into view when clicked in 3D
  useEffect(() => {
    if (!selectedAssetId) return;
    const node = itemRefs.current.get(selectedAssetId);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedAssetId]);

  const counts = allAssets.reduce(
    (acc, item) => {
      acc[item.status] += 1;
      return acc;
    },
    { Active: 0, Maintenance: 0, Broken: 0 } as Record<AssetStatus, number>
  );

  const hasFilters =
    searchQuery.trim() !== '' || categoryFilter !== 'ALL' || statusFilter !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setStatusFilter('ALL');
  };

  return (
    <aside className={`sidebar ${mobileOpen ? 'is-open' : ''}`} aria-label="Daftar Aset Kantor">
      <div className="sidebar__header">
        {/* Clickable status summary strip */}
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

        {/* Search input */}
        <div className="search-box">
          <Search size={15} className="search-box__icon" />
          <input
            id="input-asset-search"
            type="text"
            className="search-box__input"
            placeholder="Cari kode, nama, merek, seri..."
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

        {/* Category & Status dropdown filters */}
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
            <p>Tidak ada aset yang cocok dengan filter pencarian.</p>
            {hasFilters && (
              <button type="button" className="btn" onClick={handleResetFilters}>
                Tampilkan Semua Aset
              </button>
            )}
          </div>
        ) : (
          filteredAssets.map((asset) => {
            const meta = STATUS_META[asset.status];
            const isSelected = asset.id === selectedAssetId;
            const isHovered = asset.id === hoveredAssetId;
            return (
              <button
                key={asset.id}
                id={`asset-item-${asset.id}`}
                ref={(el) => {
                  if (el) {
                    itemRefs.current.set(asset.id, el);
                  } else {
                    itemRefs.current.delete(asset.id);
                  }
                }}
                type="button"
                role="listitem"
                className={`asset-card ${isSelected ? 'is-selected' : ''} ${
                  isHovered ? 'is-hovered' : ''
                }`}
                onClick={() => {
                  selectAsset(asset.id, true);
                  onCloseMobile();
                }}
                onMouseEnter={() => setHoveredAsset(asset.id)}
                onMouseLeave={() => setHoveredAsset(null)}
              >
                <div className="asset-card__top">
                  <span className="asset-card__code-wrap">
                    <span className="asset-card__dot" style={{ backgroundColor: meta.color }} />
                    <span className="asset-card__code">{asset.code}</span>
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

                <div className="asset-card__sub">
                  <span className="asset-card__sub-text">
                    {asset.category} · {asset.brand}
                  </span>
                  <span className="asset-card__coords">
                    [{asset.position[0].toFixed(1)}, {asset.position[2].toFixed(1)}]
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
