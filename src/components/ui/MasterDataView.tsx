import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Box,
  Download,
  FileSpreadsheet,
  FolderKanban,
  MapPin,
  MapPinPlus,
  Pencil,
  Plus,
  Search,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { GlbPreviewCanvas } from '../scene/GlbPreviewCanvas';
import { generateNextAssetCode, useAssetStore } from '../../store/useAssetStore';
import {
  GLB_CATALOG_MODELS,
  MODEL_3D_OPTIONS,
  PLACEMENT_LIST,
  PLACEMENT_META,
  STATUS_LIST,
  STATUS_META,
  type AssetCategory,
  type AssetItem,
  type AssetStatus,
  type Builtin3DShape,
  type StoragePlacement,
} from '../../types/asset';
import {
  exportAssetsToCsv,
  exportCategoriesToCsv,
  parseCategoryImportFile,
} from '../../utils/assetIO';

type MasterTab = 'assets' | 'categories' | 'catalog3d';

interface MasterDataViewProps {
  initialTab?: MasterTab;
  onOpenAssetIn3D: (assetId: string) => void;
  onPlaceExistingIn3D: (assetId: string) => void;
  onPlaceGlbIn3D: (shape: Builtin3DShape) => void;
  onTriggerAssetExcelImport: () => void;
}

interface AssetModalDraft {
  id?: string;
  code: string;
  name: string;
  category: string;
  brand: string;
  serial: string;
  status: AssetStatus;
  roomId: string;
  placement: StoragePlacement;
  storageDetail: string;
  parentAssetId: string;
  shape: Builtin3DShape;
  notes: string;
}

export function MasterDataView({
  initialTab = 'assets',
  onOpenAssetIn3D,
  onPlaceExistingIn3D,
  onPlaceGlbIn3D,
  onTriggerAssetExcelImport,
}: MasterDataViewProps) {
  const rooms = useAssetStore((s) => s.rooms);
  const activeRoomId = useAssetStore((s) => s.activeRoomId);
  const categories = useAssetStore((s) => s.categories);
  const assets = useAssetStore((s) => s.assets);

  const addAsset = useAssetStore((s) => s.addAsset);
  const updateAsset = useAssetStore((s) => s.updateAsset);
  const deleteAsset = useAssetStore((s) => s.deleteAsset);
  const addCategory = useAssetStore((s) => s.addCategory);
  const updateCategory = useAssetStore((s) => s.updateCategory);
  const deleteCategory = useAssetStore((s) => s.deleteCategory);
  const importCategories = useAssetStore((s) => s.importCategories);
  const showToast = useAssetStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<MasterTab>(initialTab);

  // Assets table filters
  const [search, setSearch] = useState('');
  const [roomFilter, setRoomFilter] = useState<string>('ALL');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<AssetStatus | 'ALL'>('ALL');
  const [confirmDeleteAssetId, setConfirmDeleteAssetId] = useState<string | null>(null);

  // Asset add/edit modal state
  const [assetModalDraft, setAssetModalDraft] = useState<AssetModalDraft | null>(null);

  // Category CRUD state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catPrefix, setCatPrefix] = useState('');
  const [catShape, setCatShape] = useState<Builtin3DShape>('none');
  const [catDesc, setCatDesc] = useState('');
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);
  const [pendingCatImport, setPendingCatImport] = useState<{
    filename: string;
    rows: Array<Omit<AssetCategory, 'id'>>;
  } | null>(null);
  const catFileInputRef = useRef<HTMLInputElement | null>(null);

  // 3D GLB Catalog preview selection
  const [selectedGlbShape, setSelectedGlbShape] = useState<Builtin3DShape>(
    GLB_CATALOG_MODELS[0]?.shape ?? 'printer'
  );

  const roomMap = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);
  const assetById = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);

  const assetCountByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const a of assets) {
      map[a.category] = (map[a.category] ?? 0) + 1;
    }
    return map;
  }, [assets]);

  const filteredTableAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (roomFilter !== 'ALL' && a.roomId !== roomFilter) return false;
      if (catFilter !== 'ALL' && a.category !== catFilter) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (!q) return true;
      const pl = a.placement ?? 'surface';
      return (
        a.code.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.brand.toLowerCase().includes(q) ||
        a.serial.toLowerCase().includes(q) ||
        (a.storageDetail ?? '').toLowerCase().includes(q) ||
        PLACEMENT_META[pl].label.toLowerCase().includes(q) ||
        (a.unplaced && 'belum dipetakan'.includes(q))
      );
    });
  }, [assets, roomFilter, catFilter, statusFilter, search]);

  const openCreateAssetModal = () => {
    const firstCat = categories[0];
    setAssetModalDraft({
      code: generateNextAssetCode(assets, firstCat?.codePrefix ?? 'AST'),
      name: '',
      category: firstCat?.name ?? 'Komputer & Laptop',
      brand: '',
      serial: '',
      status: 'Active',
      roomId: roomFilter !== 'ALL' ? roomFilter : activeRoomId,
      placement: 'surface',
      storageDetail: '',
      parentAssetId: '',
      shape: firstCat?.defaultShape ?? 'none',
      notes: '',
    });
  };

  const openEditAssetModal = (asset: AssetItem) => {
    setAssetModalDraft({
      id: asset.id,
      code: asset.code,
      name: asset.name,
      category: asset.category,
      brand: asset.brand,
      serial: asset.serial,
      status: asset.status,
      roomId: asset.roomId,
      placement: asset.placement ?? 'surface',
      storageDetail: asset.storageDetail ?? '',
      parentAssetId: asset.parentAssetId ?? '',
      shape: asset.model3d?.shape ?? 'none',
      notes: asset.notes,
    });
  };

  const handleSaveAssetModal = (e: FormEvent) => {
    e.preventDefault();
    if (!assetModalDraft || !assetModalDraft.name.trim()) return;

    const parent = assetModalDraft.parentAssetId
      ? assets.find((a) => a.id === assetModalDraft.parentAssetId)
      : undefined;

    const existing = assetModalDraft.id
      ? assets.find((a) => a.id === assetModalDraft.id)
      : undefined;

    const position = parent
      ? ([...parent.position] as [number, number, number])
      : existing
        ? existing.position
        : ([0, 0.78, 0] as [number, number, number]);

    const isUnplaced = parent && !parent.unplaced
      ? undefined
      : existing
        ? existing.unplaced
        : true;

    const model3d =
      assetModalDraft.shape !== 'none'
        ? {
            shape: assetModalDraft.shape,
            rotationY: existing?.model3d?.rotationY ?? 0,
            scale: existing?.model3d?.scale ?? 1,
            ...(existing?.model3d?.glbDataUrl
              ? {
                  glbDataUrl: existing.model3d.glbDataUrl,
                  glbName: existing.model3d.glbName,
                }
              : {}),
          }
        : undefined;

    const payload = {
      code: assetModalDraft.code.trim() || generateNextAssetCode(assets),
      name: assetModalDraft.name.trim(),
      category: assetModalDraft.category.trim() || 'Umum',
      brand: assetModalDraft.brand.trim() || '-',
      serial: assetModalDraft.serial.trim() || '-',
      status: assetModalDraft.status,
      roomId: assetModalDraft.roomId,
      placement: assetModalDraft.placement,
      storageDetail: assetModalDraft.storageDetail.trim() || undefined,
      parentAssetId: assetModalDraft.parentAssetId || undefined,
      position,
      notes: assetModalDraft.notes.trim(),
      model3d,
      ...(isUnplaced ? { unplaced: true } : { unplaced: undefined }),
    };

    if (assetModalDraft.id) {
      updateAsset(assetModalDraft.id, payload);
    } else {
      addAsset(payload);
    }
    setAssetModalDraft(null);
  };

  const resetCategoryForm = () => {
    setEditingCatId(null);
    setCatName('');
    setCatPrefix('');
    setCatShape('none');
    setCatDesc('');
  };

  const startEditCategory = (cat: AssetCategory) => {
    setEditingCatId(cat.id);
    setCatName(cat.name);
    setCatPrefix(cat.codePrefix);
    setCatShape(cat.defaultShape);
    setCatDesc(cat.description);
    setConfirmDeleteCatId(null);
  };

  const handleSubmitCategory = (e: FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    if (editingCatId) {
      updateCategory(editingCatId, {
        name: catName,
        codePrefix: catPrefix || 'AST',
        defaultShape: catShape,
        description: catDesc,
      });
    } else {
      addCategory({
        name: catName,
        codePrefix:
          catPrefix.trim() ||
          catName
            .replace(/[^a-zA-Z]/g, '')
            .slice(0, 3)
            .toUpperCase() ||
          'AST',
        defaultShape: catShape,
        description: catDesc,
      });
    }
    resetCategoryForm();
  };

  const handleCatFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const rows = await parseCategoryImportFile(file);
      setPendingCatImport({ filename: file.name, rows });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membaca file kategori.', 'error');
    }
  };

  const selectedGlbModel =
    GLB_CATALOG_MODELS.find((m) => m.shape === selectedGlbShape) ?? GLB_CATALOG_MODELS[0];

  const modalRoomContainers = useMemo(() => {
    if (!assetModalDraft) return [];
    return assets.filter(
      (a) =>
        a.roomId === assetModalDraft.roomId &&
        a.id !== assetModalDraft.id &&
        !a.parentAssetId &&
        !a.unplaced
    );
  }, [assets, assetModalDraft]);

  return (
    <section className="master-view view-enter" aria-label="Workspace Master Data">
      <div className="master-view__inner">
        <div className="master-header">
          <div>
            <h2 className="master-header__title">Master Data Inventaris &amp; Katalog 3D</h2>
            <p className="master-header__sub">
              Kelola data aset lintas ruangan, kategori inventaris, dan katalog model 3D .glb
              secara leluasa lengkap dengan impor &amp; ekspor Excel/CSV.
            </p>
          </div>

          <div className="master-tabs" role="tablist" aria-label="Menu Master Data">
            <button
              id="tab-master-assets"
              type="button"
              role="tab"
              aria-selected={activeTab === 'assets'}
              className={`master-tab ${activeTab === 'assets' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('assets')}
            >
              <Table2 size={15} />
              <span>Master Aset ({assets.length})</span>
            </button>
            <button
              id="tab-master-categories"
              type="button"
              role="tab"
              aria-selected={activeTab === 'categories'}
              className={`master-tab ${activeTab === 'categories' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('categories')}
            >
              <FolderKanban size={15} />
              <span>Master Kategori ({categories.length})</span>
            </button>
            <button
              id="tab-master-catalog3d"
              type="button"
              role="tab"
              aria-selected={activeTab === 'catalog3d'}
              className={`master-tab ${activeTab === 'catalog3d' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('catalog3d')}
            >
              <Box size={15} />
              <span>Katalog .glb ({GLB_CATALOG_MODELS.length})</span>
            </button>
          </div>
        </div>

        {/* ==================== TAB 1: MASTER ASET ==================== */}
        {activeTab === 'assets' && (
          <div key="tab-assets" className="master-panel tab-panel-animate">
            <div className="master-toolbar">
              <div className="master-toolbar__filters">
                <div className="search-box" style={{ minWidth: '220px', flex: 1 }}>
                  <Search size={14} className="search-box__icon" />
                  <input
                    id="master-search-assets"
                    type="text"
                    className="search-box__input"
                    placeholder="Cari kode, nama, merek, laci, lemari..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <select
                  id="master-filter-room"
                  className="select-field"
                  style={{ width: '175px' }}
                  value={roomFilter}
                  onChange={(e) => setRoomFilter(e.target.value)}
                >
                  <option value="ALL">Semua Ruangan ({rooms.length})</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>

                <select
                  id="master-filter-cat"
                  className="select-field"
                  style={{ width: '175px' }}
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                >
                  <option value="ALL">Semua Kategori</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  id="master-filter-status"
                  className="select-field"
                  style={{ width: '132px' }}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as AssetStatus | 'ALL')}
                >
                  <option value="ALL">Semua Status</option>
                  {STATUS_LIST.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="master-toolbar__actions">
                <button
                  id="btn-master-import-excel"
                  type="button"
                  className="btn"
                  onClick={onTriggerAssetExcelImport}
                >
                  <Upload size={14} />
                  <span>Upload Excel / CSV</span>
                </button>
                <button
                  id="btn-master-export-csv"
                  type="button"
                  className="btn"
                  onClick={() => {
                    exportAssetsToCsv(
                      filteredTableAssets,
                      roomFilter === 'ALL' ? 'semua-ruangan' : roomMap.get(roomFilter)?.name
                    );
                    showToast(
                      `${filteredTableAssets.length} baris aset diekspor ke CSV.`,
                      'success'
                    );
                  }}
                >
                  <FileSpreadsheet size={14} />
                  <span>Ekspor CSV</span>
                </button>
                <button
                  id="btn-master-add-asset"
                  type="button"
                  className="btn btn--primary"
                  onClick={openCreateAssetModal}
                >
                  <Plus size={14} />
                  <span>Tambah Aset</span>
                </button>
              </div>
            </div>

            <div className="master-table-wrap">
              <table className="master-table">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Nama Aset & Merek</th>
                    <th>Kategori</th>
                    <th>Ruangan</th>
                    <th>Posisi Simpan</th>
                    <th>Model 3D</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTableAssets.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="master-table__empty">
                        Tidak ada data aset yang sesuai dengan filter.
                      </td>
                    </tr>
                  ) : (
                    filteredTableAssets.map((asset) => {
                      const stMeta = STATUS_META[asset.status];
                      const room = roomMap.get(asset.roomId);
                      const pl = asset.placement ?? 'surface';
                      const parent = asset.parentAssetId
                        ? assetById.get(asset.parentAssetId)
                        : undefined;
                      const modelLabel = asset.model3d?.shape
                        ? MODEL_3D_OPTIONS.find((m) => m.shape === asset.model3d?.shape)?.label ??
                          asset.model3d.shape
                        : 'Hanya Pin';

                      return (
                        <tr key={asset.id}>
                          <td>
                            <code className="mono-code">{asset.code}</code>
                          </td>
                          <td>
                            <div className="table-cell-stack">
                              <strong>{asset.name}</strong>
                              <span>
                                {asset.brand} · {asset.serial}
                              </span>
                            </div>
                          </td>
                          <td>{asset.category}</td>
                          <td>{room?.name ?? '-'}</td>
                          <td>
                            <div className="table-cell-stack">
                              {asset.unplaced ? (
                                <span className="unplaced-chip" style={{ width: 'fit-content' }}>
                                  Belum Dipetakan
                                </span>
                              ) : (
                                <span className="placement-chip" style={{ width: 'fit-content' }}>
                                  {PLACEMENT_META[pl].shortLabel}
                                </span>
                              )}
                              {(asset.storageDetail || parent) && (
                                <span>
                                  {[asset.storageDetail, parent ? `di ${parent.code}` : '']
                                    .filter(Boolean)
                                    .join(' · ')}
                                </span>
                              )}
                            </div>
                          </td>
                          <td>
                            <span className="table-model-tag">{modelLabel}</span>
                          </td>
                          <td>
                            <span
                              className="status-badge"
                              style={{
                                backgroundColor: stMeta.softBg,
                                color: stMeta.softText,
                                borderColor: stMeta.softBorder,
                              }}
                            >
                              {stMeta.label}
                            </span>
                          </td>
                          <td>
                            <div className="table-actions">
                              {asset.unplaced ? (
                                <button
                                  id={`btn-master-place-${asset.id}`}
                                  type="button"
                                  className="btn btn--icon btn--unplaced-pin"
                                  title="Taruh di Peta 3D"
                                  onClick={() => onPlaceExistingIn3D(asset.id)}
                                >
                                  <MapPinPlus size={14} />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn--icon btn--ghost"
                                  title="Lihat & fokus di Peta 3D"
                                  onClick={() => onOpenAssetIn3D(asset.id)}
                                >
                                  <MapPin size={14} />
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn--icon btn--ghost"
                                title="Edit aset"
                                onClick={() => openEditAssetModal(asset)}
                              >
                                <Pencil size={14} />
                              </button>
                              {confirmDeleteAssetId === asset.id ? (
                                <button
                                  type="button"
                                  className="btn btn--danger"
                                  style={{ height: '28px', padding: '0 8px', fontSize: '11px' }}
                                  onClick={() => {
                                    deleteAsset(asset.id);
                                    setConfirmDeleteAssetId(null);
                                  }}
                                >
                                  Hapus?
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn--icon btn--ghost"
                                  title="Hapus aset"
                                  onClick={() => setConfirmDeleteAssetId(asset.id)}
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: MASTER KATEGORI ==================== */}
        {activeTab === 'categories' && (
          <div key="tab-categories" className="master-cat-layout tab-panel-animate">
            <form className="master-cat-form" onSubmit={handleSubmitCategory}>
              <div className="master-cat-form__head">
                <h3>{editingCatId ? 'Edit Kategori' : 'Tambah Kategori Baru'}</h3>
                {editingCatId && (
                  <button
                    type="button"
                    className="btn btn--ghost"
                    style={{ height: '28px', fontSize: '11.5px' }}
                    onClick={resetCategoryForm}
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="cat-field-name">Nama Kategori</label>
                <input
                  id="cat-field-name"
                  type="text"
                  className="form-input"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Contoh: Peralatan Jaringan, Mesin Kantor"
                  required
                />
              </div>

              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="cat-field-prefix">Prefix Kode</label>
                  <input
                    id="cat-field-prefix"
                    type="text"
                    className="form-input form-input--mono"
                    value={catPrefix}
                    onChange={(e) => setCatPrefix(e.target.value.toUpperCase())}
                    placeholder="PRN / KAM / UPS"
                    maxLength={6}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="cat-field-shape">Model 3D Default (.glb)</label>
                  <select
                    id="cat-field-shape"
                    className="select-field"
                    value={catShape}
                    onChange={(e) => setCatShape(e.target.value as Builtin3DShape)}
                  >
                    {MODEL_3D_OPTIONS.filter((m) => m.shape !== 'custom_glb').map((m) => (
                      <option key={m.shape} value={m.shape}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="cat-field-desc">Deskripsi / Catatan</label>
                <textarea
                  id="cat-field-desc"
                  className="form-textarea"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Keterangan jenis barang yang masuk ke kategori ini..."
                />
              </div>

              <button id="btn-save-category" type="submit" className="btn btn--primary btn--full">
                {editingCatId ? <Pencil size={14} /> : <Plus size={14} />}
                <span>{editingCatId ? 'Simpan Perubahan Kategori' : 'Tambah Kategori'}</span>
              </button>

              <div className="master-cat-import">
                <span>Sinkronisasi Excel / CSV Master Kategori:</span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    id="btn-import-cat-excel"
                    type="button"
                    className="btn"
                    style={{ flex: 1 }}
                    onClick={() => catFileInputRef.current?.click()}
                  >
                    <Upload size={14} />
                    <span>Upload Excel / CSV</span>
                  </button>
                  <button
                    id="btn-export-cat-csv"
                    type="button"
                    className="btn"
                    onClick={() => {
                      exportCategoriesToCsv(categories);
                      showToast(`Master kategori (${categories.length}) diekspor ke CSV.`, 'success');
                    }}
                  >
                    <FileSpreadsheet size={14} />
                    <span>Ekspor CSV</span>
                  </button>
                </div>
                <input
                  ref={catFileInputRef}
                  id="input-import-categories"
                  type="file"
                  accept=".xlsx,.xls,.csv,.json"
                  style={{ display: 'none' }}
                  onChange={handleCatFileUpload}
                />
              </div>
            </form>

            <div className="master-panel">
              <div className="master-table-wrap">
                <table className="master-table">
                  <thead>
                    <tr>
                      <th>Prefix</th>
                      <th>Nama Kategori & Deskripsi</th>
                      <th>Model 3D Default</th>
                      <th>Dipakai</th>
                      <th style={{ textAlign: 'right' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((cat) => {
                      const usage = assetCountByCategory[cat.name] ?? 0;
                      const shapeLabel =
                        MODEL_3D_OPTIONS.find((m) => m.shape === cat.defaultShape)?.label ??
                        'Hanya Pin';
                      return (
                        <tr key={cat.id}>
                          <td>
                            <code className="mono-code">{cat.codePrefix}</code>
                          </td>
                          <td>
                            <div className="table-cell-stack">
                              <strong>{cat.name}</strong>
                              <span>{cat.description || '—'}</span>
                            </div>
                          </td>
                          <td>
                            <span className="table-model-tag">{shapeLabel}</span>
                          </td>
                          <td>
                            <span className="mono-code">{usage} aset</span>
                          </td>
                          <td>
                            <div className="table-actions">
                              <button
                                id={`btn-edit-cat-${cat.id}`}
                                type="button"
                                className="btn btn--icon btn--ghost"
                                title="Edit kategori"
                                onClick={() => startEditCategory(cat)}
                              >
                                <Pencil size={14} />
                              </button>
                              {confirmDeleteCatId === cat.id ? (
                                <button
                                  type="button"
                                  className="btn btn--danger"
                                  style={{ height: '28px', padding: '0 8px', fontSize: '11px' }}
                                  onClick={() => {
                                    deleteCategory(cat.id);
                                    setConfirmDeleteCatId(null);
                                  }}
                                >
                                  Hapus?
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn--icon btn--ghost"
                                  title="Hapus kategori"
                                  disabled={categories.length <= 1}
                                  onClick={() => setConfirmDeleteCatId(cat.id)}
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: KATALOG MODEL 3D (.GLB) ==================== */}
        {activeTab === 'catalog3d' && (
          <div key="tab-catalog3d" className="catalog3d-layout tab-panel-animate">
            <div className="catalog3d-preview-card">
              <div className="catalog3d-preview-card__head">
                <div>
                  <span className="detail-drawer__eyebrow">Preview Interaktif .GLB</span>
                  <h3>{selectedGlbModel.label}</h3>
                  <p>{selectedGlbModel.description}</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {selectedGlbModel.glbPath && (
                    <a
                      href={selectedGlbModel.glbPath}
                      download
                      className="btn"
                      style={{ textDecoration: 'none' }}
                    >
                      <Download size={14} />
                      <span>Unduh .glb</span>
                    </a>
                  )}
                  <button
                    id="btn-place-selected-glb"
                    type="button"
                    className="btn btn--primary"
                    onClick={() => onPlaceGlbIn3D(selectedGlbModel.shape)}
                  >
                    <MapPin size={14} />
                    <span>Pasang di Peta 3D</span>
                  </button>
                </div>
              </div>

              {selectedGlbModel.glbPath && (
                <GlbPreviewCanvas glbPath={selectedGlbModel.glbPath} height={290} />
              )}

              <div className="catalog3d-preview-card__foot">
                <code>{selectedGlbModel.glbPath}</code>
                <span>Seret untuk memutar · Scroll untuk zoom</span>
              </div>
            </div>

            <div className="catalog3d-grid">
              {GLB_CATALOG_MODELS.map((model) => {
                const active = model.shape === selectedGlbModel.shape;
                return (
                  <div
                    key={model.shape}
                    className={`catalog3d-item ${active ? 'is-selected' : ''}`}
                    onClick={() => setSelectedGlbShape(model.shape)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedGlbShape(model.shape);
                    }}
                  >
                    <div className="catalog3d-item__top">
                      <strong>{model.label.replace(' (.glb)', '')}</strong>
                      <code>{model.glbPath?.replace('/models/', '')}</code>
                    </div>
                    <p>{model.description}</p>
                    <div className="catalog3d-item__actions">
                      <span className="placement-chip">{model.defaultCategory}</span>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        {model.glbPath && (
                          <a
                            href={model.glbPath}
                            download
                            className="btn btn--ghost"
                            style={{ height: '28px', padding: '0 8px', fontSize: '11.5px', textDecoration: 'none' }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Download size={12} />
                            <span>.glb</span>
                          </a>
                        )}
                        <button
                          type="button"
                          className="btn btn--primary"
                          style={{ height: '28px', padding: '0 10px', fontSize: '11.5px' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onPlaceGlbIn3D(model.shape);
                          }}
                        >
                          <span>Pasang</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Asset Modal inside Master Data */}
      {assetModalDraft && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card--wide">
            <div className="modal-card__head">
              <h2>{assetModalDraft.id ? 'Edit Data Aset' : 'Tambah Aset Baru (Master Data)'}</h2>
              <button
                type="button"
                className="btn btn--icon btn--ghost"
                onClick={() => setAssetModalDraft(null)}
              >
                <X size={16} />
              </button>
            </div>
            <form id="form-master-asset" className="modal-card__body" onSubmit={handleSaveAssetModal}>
              <div className="form-grid form-grid--code-cat">
                <div className="form-field">
                  <label htmlFor="m-code">Kode Aset</label>
                  <input
                    id="m-code"
                    type="text"
                    className="form-input form-input--mono"
                    value={assetModalDraft.code}
                    onChange={(e) =>
                      setAssetModalDraft((p) => (p ? { ...p, code: e.target.value } : p))
                    }
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="m-category">Kategori</label>
                  <select
                    id="m-category"
                    className="select-field"
                    value={assetModalDraft.category}
                    onChange={(e) => {
                      const nextCatName = e.target.value;
                      const catObj = categories.find((c) => c.name === nextCatName);
                      setAssetModalDraft((p) =>
                        p
                          ? {
                              ...p,
                              category: nextCatName,
                              shape:
                                !p.id && catObj && catObj.defaultShape !== 'none'
                                  ? catObj.defaultShape
                                  : p.shape,
                            }
                          : p
                      );
                    }}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="m-name">Nama Aset</label>
                <input
                  id="m-name"
                  type="text"
                  className="form-input"
                  value={assetModalDraft.name}
                  onChange={(e) =>
                    setAssetModalDraft((p) => (p ? { ...p, name: e.target.value } : p))
                  }
                  placeholder="Contoh: Kamera Dokumentasi Canon EOS"
                  required
                  autoFocus
                />
              </div>

              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="m-brand">Merek / Tipe</label>
                  <input
                    id="m-brand"
                    type="text"
                    className="form-input"
                    value={assetModalDraft.brand}
                    onChange={(e) =>
                      setAssetModalDraft((p) => (p ? { ...p, brand: e.target.value } : p))
                    }
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="m-serial">Nomor Seri</label>
                  <input
                    id="m-serial"
                    type="text"
                    className="form-input form-input--mono"
                    value={assetModalDraft.serial}
                    onChange={(e) =>
                      setAssetModalDraft((p) => (p ? { ...p, serial: e.target.value } : p))
                    }
                  />
                </div>
              </div>

              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="m-room">Ruangan</label>
                  <select
                    id="m-room"
                    className="select-field"
                    value={assetModalDraft.roomId}
                    onChange={(e) =>
                      setAssetModalDraft((p) =>
                        p ? { ...p, roomId: e.target.value, parentAssetId: '' } : p
                      )
                    }
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor="m-status">Status Kondisi</label>
                  <select
                    id="m-status"
                    className="select-field"
                    value={assetModalDraft.status}
                    onChange={(e) =>
                      setAssetModalDraft((p) =>
                        p ? { ...p, status: e.target.value as AssetStatus } : p
                      )
                    }
                  >
                    {STATUS_LIST.map((st) => (
                      <option key={st} value={st}>
                        {STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="m-placement">Posisi Simpan</label>
                  <select
                    id="m-placement"
                    className="select-field"
                    value={assetModalDraft.placement}
                    onChange={(e) =>
                      setAssetModalDraft((p) =>
                        p ? { ...p, placement: e.target.value as StoragePlacement } : p
                      )
                    }
                  >
                    {PLACEMENT_LIST.map((pl) => (
                      <option key={pl} value={pl}>
                        {PLACEMENT_META[pl].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor="m-model">Model 3D (.glb)</label>
                  <select
                    id="m-model"
                    className="select-field"
                    value={assetModalDraft.shape}
                    onChange={(e) =>
                      setAssetModalDraft((p) =>
                        p ? { ...p, shape: e.target.value as Builtin3DShape } : p
                      )
                    }
                  >
                    {MODEL_3D_OPTIONS.filter((m) => m.shape !== 'custom_glb').map((m) => (
                      <option key={m.shape} value={m.shape}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {assetModalDraft.placement !== 'surface' && (
                <div className="form-grid">
                  <div className="form-field">
                    <label htmlFor="m-storage-detail">Detail Laci / Rak</label>
                    <input
                      id="m-storage-detail"
                      type="text"
                      className="form-input"
                      value={assetModalDraft.storageDetail}
                      onChange={(e) =>
                        setAssetModalDraft((p) =>
                          p ? { ...p, storageDetail: e.target.value } : p
                        )
                      }
                      placeholder={PLACEMENT_META[assetModalDraft.placement].placeholder}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="m-parent">Wadah / Aset Induk</label>
                    <select
                      id="m-parent"
                      className="select-field"
                      value={assetModalDraft.parentAssetId}
                      onChange={(e) =>
                        setAssetModalDraft((p) =>
                          p ? { ...p, parentAssetId: e.target.value } : p
                        )
                      }
                    >
                      <option value="">— Tidak dikaitkan —</option>
                      {modalRoomContainers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} · {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="form-field">
                <label htmlFor="m-notes">Catatan</label>
                <textarea
                  id="m-notes"
                  className="form-textarea"
                  value={assetModalDraft.notes}
                  onChange={(e) =>
                    setAssetModalDraft((p) => (p ? { ...p, notes: e.target.value } : p))
                  }
                />
              </div>
            </form>
            <div className="modal-card__foot">
              <button type="button" className="btn" onClick={() => setAssetModalDraft(null)}>
                Batal
              </button>
              <button type="submit" form="form-master-asset" className="btn btn--primary">
                <span>{assetModalDraft.id ? 'Simpan Perubahan' : 'Tambahkan Aset'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Master Category Import Modal */}
      {pendingCatImport && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-card__head">
              <h2>Impor Master Kategori</h2>
              <button
                type="button"
                className="btn btn--icon btn--ghost"
                onClick={() => setPendingCatImport(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-card__body">
              <p>
                File <strong>{pendingCatImport.filename}</strong> berisi{' '}
                <strong>{pendingCatImport.rows.length} kategori</strong>. Pilih cara impor:
              </p>
              <div className="modal-preview-list">
                {pendingCatImport.rows.slice(0, 4).map((r, i) => (
                  <div key={i} className="modal-preview-row">
                    <code>{r.codePrefix}</code>
                    <span style={{ fontWeight: 600 }}>{r.name}</span>
                    <span className="placement-chip">{r.defaultShape}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="modal-card__foot">
              <button type="button" className="btn" onClick={() => setPendingCatImport(null)}>
                Batal
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  importCategories(pendingCatImport.rows, 'merge');
                  setPendingCatImport(null);
                }}
              >
                Gabungkan
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  importCategories(pendingCatImport.rows, 'replace');
                  setPendingCatImport(null);
                }}
              >
                Timpa Semua Kategori
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
