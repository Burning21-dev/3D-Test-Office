import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Archive,
  Box,
  Crosshair,
  Focus,
  MapPin,
  MapPinOff,
  MapPinPlus,
  Plus,
  RotateCcw,
  RotateCw,
  Save,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { generateNextAssetCode, useAssetStore } from '../../store/useAssetStore';
import {
  MODEL_3D_OPTIONS,
  PLACEMENT_LIST,
  PLACEMENT_META,
  STATUS_LIST,
  STATUS_META,
  type AssetItem,
  type AssetModel3D,
  type AssetStatus,
  type Builtin3DShape,
  type StoragePlacement,
  type Vec3,
} from '../../types/asset';
import { getRelatedLocationAssets } from '../../utils/pinClustering';

interface AssetDetailDrawerProps {
  categories: string[];
}

interface FormDraft {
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
  x: string;
  y: string;
  z: string;
  notes: string;
  shape: Builtin3DShape;
  rotationY: number;
  scale: number;
  glbDataUrl?: string;
  glbName?: string;
}

function assetToDraft(asset: AssetItem): FormDraft {
  return {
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
    x: String(asset.position[0]),
    y: String(asset.position[1]),
    z: String(asset.position[2]),
    notes: asset.notes,
    shape: asset.model3d?.shape ?? 'none',
    rotationY: asset.model3d?.rotationY ?? 0,
    scale: asset.model3d?.scale ?? 1,
    glbDataUrl: asset.model3d?.glbDataUrl,
    glbName: asset.model3d?.glbName,
  };
}

function newAssetDraft(
  pos: Vec3,
  suggestedCode: string,
  roomId: string,
  defaultPlacement: StoragePlacement,
  defaultParentId: string | null,
  defaultShape: Builtin3DShape
): FormDraft {
  const opt = MODEL_3D_OPTIONS.find((m) => m.shape === defaultShape);
  return {
    code: suggestedCode,
    name: '',
    category: opt?.defaultCategory ?? 'Komputer & Laptop',
    brand: '',
    serial: '',
    status: 'Active',
    roomId,
    placement: defaultPlacement,
    storageDetail: '',
    parentAssetId: defaultParentId ?? '',
    x: String(pos[0]),
    y: String(pos[1]),
    z: String(pos[2]),
    notes: '',
    shape: defaultShape,
    rotationY: 0,
    scale: 1,
  };
}

interface AssetDetailFormProps {
  categories: string[];
  isCreateMode: boolean;
  selectedAsset: AssetItem | null;
  roomAssets: AssetItem[];
  activePosition: Vec3;
  activeRoomId: string;
  defaultPlacement: StoragePlacement;
  defaultParentId: string | null;
  defaultShape: Builtin3DShape;
  suggestedCode: string;
}

function AssetDetailForm({
  categories,
  isCreateMode,
  selectedAsset,
  roomAssets,
  activePosition,
  activeRoomId,
  defaultPlacement,
  defaultParentId,
  defaultShape,
  suggestedCode,
}: AssetDetailFormProps) {
  const glbInputRef = useRef<HTMLInputElement | null>(null);

  const rooms = useAssetStore((s) => s.rooms);
  const interactionMode = useAssetStore((s) => s.interactionMode);
  const selectAsset = useAssetStore((s) => s.selectAsset);
  const focusOnPosition = useAssetStore((s) => s.focusOnPosition);
  const startPlaceExistingAsset = useAssetStore((s) => s.startPlaceExistingAsset);
  const startRepositionMode = useAssetStore((s) => s.startRepositionMode);
  const unplaceAsset = useAssetStore((s) => s.unplaceAsset);
  const startAddInsideAsset = useAssetStore((s) => s.startAddInsideAsset);
  const cancelInteractionMode = useAssetStore((s) => s.cancelInteractionMode);
  const addAsset = useAssetStore((s) => s.addAsset);
  const updateAsset = useAssetStore((s) => s.updateAsset);
  const deleteAsset = useAssetStore((s) => s.deleteAsset);
  const showToast = useAssetStore((s) => s.showToast);

  const [draft, setDraft] = useState<FormDraft>(() =>
    selectedAsset
      ? assetToDraft(selectedAsset)
      : newAssetDraft(
          activePosition,
          suggestedCode,
          activeRoomId,
          defaultPlacement,
          defaultParentId,
          defaultShape
        )
  );
  const [prevCoordsKey, setPrevCoordsKey] = useState(activePosition.join(','));
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const coordsKey = activePosition.join(',');
  if (coordsKey !== prevCoordsKey) {
    setPrevCoordsKey(coordsKey);
    setDraft((prev) => ({
      ...prev,
      x: String(activePosition[0]),
      y: String(activePosition[1]),
      z: String(activePosition[2]),
    }));
  }

  const isSelectedUnplaced = !isCreateMode && Boolean(selectedAsset?.unplaced);

  // Other items sharing this container or desk location (for Cluster / Container overview)
  const relatedAssets = useMemo(() => {
    if (!selectedAsset || selectedAsset.unplaced) return [];
    return getRelatedLocationAssets(
      selectedAsset,
      roomAssets.filter((a) => !a.unplaced)
    );
  }, [selectedAsset, roomAssets]);

  // Root container candidates in the same room (exclude self, children, and unplaced items)
  const containerOptions = useMemo(() => {
    return roomAssets.filter(
      (a) => a.id !== selectedAsset?.id && !a.parentAssetId && !a.unplaced
    );
  }, [roomAssets, selectedAsset?.id]);

  // Anchor container id when user clicks "+ Tambah Isi di Sini"
  const containerAnchorId = useMemo(() => {
    if (!selectedAsset || selectedAsset.unplaced) return null;
    return selectedAsset.parentAssetId ?? selectedAsset.id;
  }, [selectedAsset]);

  const parseCoord = (raw: string, fallback: number): number => {
    const n = Number(raw.replace(',', '.'));
    return Number.isFinite(n) ? Number(n.toFixed(2)) : fallback;
  };

  const buildModel3d = (next: FormDraft): AssetModel3D | undefined => {
    if (next.shape === 'none') return undefined;
    return {
      shape: next.shape,
      rotationY: next.rotationY,
      scale: next.scale,
      ...(next.shape === 'custom_glb' && next.glbDataUrl
        ? { glbDataUrl: next.glbDataUrl, glbName: next.glbName }
        : {}),
    };
  };

  const applyModelUpdate = (patch: Partial<FormDraft>) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      if (!isCreateMode && selectedAsset) {
        updateAsset(selectedAsset.id, { model3d: buildModel3d(next) }, { silent: true });
      }
      return next;
    });
  };

  const handleParentChange = (nextParentId: string) => {
    const parent = roomAssets.find((a) => a.id === nextParentId);
    setDraft((prev) => ({
      ...prev,
      parentAssetId: nextParentId,
      ...(parent
        ? {
            x: String(parent.position[0]),
            y: String(parent.position[1]),
            z: String(parent.position[2]),
            placement: prev.placement === 'surface' ? 'inside_cabinet' : prev.placement,
          }
        : {}),
    }));
  };

  const handleGlbUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.glb')) {
      showToast('Gunakan file 3D berformat .glb', 'error');
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      showToast('Ukuran file .glb terlalu besar (maks. 4 MB agar tersimpan di browser).', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        applyModelUpdate({
          shape: 'custom_glb',
          glbDataUrl: reader.result,
          glbName: file.name,
        });
        showToast(`Model 3D "${file.name}" berhasil dimuat.`, 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClose = () => {
    if (isCreateMode) {
      cancelInteractionMode();
    } else {
      selectAsset(null, false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = draft.name.trim();
    if (!trimmedName) return;

    const position: Vec3 = [
      parseCoord(draft.x, 0),
      Math.max(0.02, parseCoord(draft.y, 0.78)),
      parseCoord(draft.z, 0),
    ];

    const model3d = buildModel3d(draft);

    const coordsChanged =
      !selectedAsset ||
      position[0] !== selectedAsset.position[0] ||
      position[1] !== selectedAsset.position[1] ||
      position[2] !== selectedAsset.position[2];

    const keepUnplaced =
      !isCreateMode &&
      Boolean(selectedAsset?.unplaced) &&
      !draft.parentAssetId &&
      !coordsChanged;

    const payload = {
      code: draft.code.trim() || suggestedCode,
      name: trimmedName,
      category: draft.category.trim() || 'Umum',
      brand: draft.brand.trim() || '-',
      serial: draft.serial.trim() || '-',
      status: draft.status,
      roomId: draft.roomId || activeRoomId,
      placement: draft.placement,
      storageDetail: draft.storageDetail.trim() || undefined,
      parentAssetId: draft.parentAssetId || undefined,
      position,
      notes: draft.notes.trim(),
      model3d,
      ...(keepUnplaced ? { unplaced: true } : { unplaced: undefined }),
    };

    if (isCreateMode) {
      addAsset(payload);
    } else if (selectedAsset) {
      updateAsset(selectedAsset.id, payload);
    }
  };

  const pendingParentObj =
    isCreateMode && defaultParentId
      ? roomAssets.find((a) => a.id === defaultParentId)
      : null;

  return (
    <aside
      className="detail-drawer"
      aria-label={isCreateMode ? 'Tambah Aset Baru' : 'Detail & Edit Aset'}
    >
      <div className="detail-drawer__header">
        <div>
          <div className="detail-drawer__eyebrow">
            <MapPin size={12} />
            <span>
              {isCreateMode
                ? pendingParentObj
                  ? `Simpan di ${pendingParentObj.code}`
                  : 'Pin Aset Baru'
                : selectedAsset?.id}
            </span>
          </div>
          <h2 className="detail-drawer__title">
            {isCreateMode
              ? pendingParentObj
                ? `Tambah Isi di ${pendingParentObj.name}`
                : 'Tambah Aset di Peta 3D'
              : selectedAsset?.name}
          </h2>
        </div>

        <button
          id="btn-close-detail"
          type="button"
          className="btn btn--icon btn--ghost"
          onClick={handleClose}
          aria-label="Tutup panel detail"
        >
          <X size={16} />
        </button>
      </div>

      <form id="form-asset-detail" className="detail-drawer__body" onSubmit={handleSubmit}>
        {/* Unplaced Queue Notice & 1-Click Map CTA */}
        {isSelectedUnplaced && selectedAsset && (
          <div className="drawer-unplaced-box" role="status">
            <div className="drawer-unplaced-box__head">
              <MapPinOff size={15} />
              <strong>Aset ini belum dipetakan di 3D</strong>
            </div>
            <p>
              Klik tombol di bawah lalu klik lantai, meja, atau lemari di ruangan 3D untuk memasang
              pinnya — atau pilih <strong>Wadah Induk</strong> di bawah jika disimpan dalam lemari.
            </p>
            <button
              id="btn-place-unplaced-3d"
              type="button"
              className={`btn btn--full ${
                interactionMode === 'reposition' ? 'btn--active-mode' : 'btn--primary'
              }`}
              onClick={() =>
                interactionMode === 'reposition'
                  ? cancelInteractionMode()
                  : startPlaceExistingAsset(selectedAsset.id)
              }
            >
              <MapPinPlus size={14} />
              <span>
                {interactionMode === 'reposition'
                  ? 'Menunggu Klik di Ruangan 3D... (Batal)'
                  : 'Taruh di Peta 3D'}
              </span>
            </button>
          </div>
        )}

        {/* Container / Cluster Contents Switcher */}
        {!isCreateMode && selectedAsset && relatedAssets.length > 1 && (
          <div className="container-contents" aria-label="Isi lokasi atau wadah ini">
            <div className="container-contents__head">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Archive size={13} />
                <strong>Isi Lokasi / Wadah ({relatedAssets.length} Aset)</strong>
              </span>
              {containerAnchorId && (
                <button
                  id="btn-add-inside-cluster"
                  type="button"
                  className="container-contents__add"
                  onClick={() => startAddInsideAsset(containerAnchorId)}
                >
                  <Plus size={12} />
                  <span>Tambah Isi</span>
                </button>
              )}
            </div>

            <div className="container-contents__list">
              {relatedAssets.map((item) => {
                const stMeta = STATUS_META[item.status];
                const pl = item.placement ?? 'surface';
                const active = item.id === selectedAsset.id;
                return (
                  <button
                    key={item.id}
                    id={`cluster-item-${item.id}`}
                    type="button"
                    className={`container-item ${active ? 'is-active' : ''}`}
                    onClick={() => selectAsset(item.id, false)}
                  >
                    <span className="asset-card__dot" style={{ backgroundColor: stMeta.color }} />
                    <div className="container-item__main">
                      <span className="container-item__title">
                        <code>{item.code}</code> {item.name}
                      </span>
                      <span className="container-item__sub">
                        {PLACEMENT_META[pl].shortLabel}
                        {item.storageDetail ? ` · ${item.storageDetail}` : ''}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="form-field">
          <label>Kondisi / Status Pin</label>
          <div className="status-picker" role="radiogroup" aria-label="Status aset">
            {STATUS_LIST.map((st) => {
              const meta = STATUS_META[st];
              const active = draft.status === st;
              return (
                <button
                  key={st}
                  id={`btn-status-${st.toLowerCase()}`}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`status-option ${active ? 'is-selected' : ''}`}
                  style={
                    active
                      ? {
                          borderColor: meta.color,
                          backgroundColor: meta.softBg,
                          color: meta.softText,
                        }
                      : undefined
                  }
                  onClick={() => setDraft((prev) => ({ ...prev, status: st }))}
                >
                  <span className="asset-card__dot" style={{ backgroundColor: meta.color }} />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="form-grid form-grid--code-cat">
          <div className="form-field">
            <label htmlFor="field-code">Kode Aset</label>
            <input
              id="field-code"
              type="text"
              className="form-input form-input--mono"
              value={draft.code}
              onChange={(e) => setDraft((prev) => ({ ...prev, code: e.target.value }))}
              placeholder="AST-030"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="field-category">Kategori</label>
            <input
              id="field-category"
              list="asset-categories-list"
              type="text"
              className="form-input"
              value={draft.category}
              onChange={(e) => setDraft((prev) => ({ ...prev, category: e.target.value }))}
              placeholder="Komputer & Laptop"
            />
            <datalist id="asset-categories-list">
              {categories.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="form-field">
          <label htmlFor="field-name">Nama Aset</label>
          <input
            id="field-name"
            type="text"
            className="form-input"
            value={draft.name}
            onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="Contoh: UPS APC 650VA / Harddisk Eksternal"
            required
            autoFocus={isCreateMode}
          />
        </div>

        {/* Storage Placement & Container Linking Box */}
        <div className="coords-box">
          <div className="coords-box__head">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Archive size={13} />
              Posisi Penyimpanan & Wadah
            </span>
            {!isCreateMode && selectedAsset && !selectedAsset.unplaced && relatedAssets.length <= 1 && (
              <button
                id="btn-add-inside-single"
                type="button"
                className="container-contents__add"
                onClick={() => startAddInsideAsset(selectedAsset.id)}
                title="Tambahkan aset lain di dalam laci, bawah meja, atau dalam lemari ini"
              >
                <Plus size={12} />
                <span>Tambah Isi</span>
              </button>
            )}
          </div>

          <div className="placement-grid" role="radiogroup" aria-label="Posisi penyimpanan">
            {PLACEMENT_LIST.map((pl) => {
              const active = draft.placement === pl;
              return (
                <button
                  key={pl}
                  id={`btn-placement-${pl}`}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`placement-option ${active ? 'is-selected' : ''}`}
                  onClick={() => setDraft((prev) => ({ ...prev, placement: pl }))}
                >
                  {PLACEMENT_META[pl].shortLabel}
                </button>
              );
            })}
          </div>

          {draft.placement !== 'surface' && (
            <div className="form-field">
              <label htmlFor="field-storage-detail">Detail Laci / Rak / Posisi</label>
              <input
                id="field-storage-detail"
                type="text"
                className="form-input"
                value={draft.storageDetail}
                onChange={(e) => setDraft((prev) => ({ ...prev, storageDetail: e.target.value }))}
                placeholder={PLACEMENT_META[draft.placement].placeholder}
              />
            </div>
          )}

          <div className="form-field">
            <label htmlFor="field-parent-asset">Disimpan di Aset / Wadah Induk (Opsional)</label>
            <select
              id="field-parent-asset"
              className="select-field"
              value={draft.parentAssetId}
              onChange={(e) => handleParentChange(e.target.value)}
            >
              <option value="">— Berdiri sendiri (pakai koordinat X, Y, Z) —</option>
              {containerOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="field-brand">Merek / Tipe</label>
            <input
              id="field-brand"
              type="text"
              className="form-input"
              value={draft.brand}
              onChange={(e) => setDraft((prev) => ({ ...prev, brand: e.target.value }))}
              placeholder="HP / Epson / APC"
            />
          </div>

          <div className="form-field">
            <label htmlFor="field-serial">Nomor Seri</label>
            <input
              id="field-serial"
              type="text"
              className="form-input form-input--mono"
              value={draft.serial}
              onChange={(e) => setDraft((prev) => ({ ...prev, serial: e.target.value }))}
              placeholder="SN-XXXX"
            />
          </div>
        </div>

        {/* 3D Object Placement Section */}
        <div className="coords-box">
          <div className="coords-box__head">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Box size={13} />
              Objek 3D di Ruangan
            </span>
          </div>

          <select
            id="select-3d-shape"
            className="select-field"
            value={draft.shape}
            onChange={(e) => applyModelUpdate({ shape: e.target.value as Builtin3DShape })}
            aria-label="Pilih bentuk objek 3D"
          >
            {MODEL_3D_OPTIONS.map((opt) => (
              <option key={opt.shape} value={opt.shape}>
                {opt.label}
              </option>
            ))}
          </select>

          {draft.shape === 'custom_glb' && (
            <div className="glb-upload-row">
              <button
                id="btn-upload-glb"
                type="button"
                className="btn"
                style={{ height: '30px', fontSize: '11.5px', flex: 1 }}
                onClick={() => glbInputRef.current?.click()}
              >
                <Upload size={13} />
                <span>{draft.glbName ? draft.glbName : 'Pilih File .glb (maks. 4 MB)'}</span>
              </button>
              <input
                ref={glbInputRef}
                type="file"
                accept=".glb"
                style={{ display: 'none' }}
                onChange={handleGlbUpload}
              />
            </div>
          )}

          {draft.shape !== 'none' && (
            <div className="model3d-controls">
              <div className="model3d-control-row">
                <div className="model3d-control-label">
                  <span>Rotasi</span>
                  <code>{draft.rotationY}°</code>
                </div>
                <div className="model3d-slider-wrap">
                  <button
                    id="btn-rotate-ccw"
                    type="button"
                    className="btn btn--icon"
                    style={{ width: '26px', height: '26px' }}
                    title="Putar -45°"
                    onClick={() =>
                      applyModelUpdate({ rotationY: (draft.rotationY + 315) % 360 })
                    }
                  >
                    <RotateCcw size={12} />
                  </button>
                  <input
                    id="slider-rotation-y"
                    type="range"
                    min={0}
                    max={355}
                    step={5}
                    value={draft.rotationY}
                    onChange={(e) => applyModelUpdate({ rotationY: Number(e.target.value) })}
                  />
                  <button
                    id="btn-rotate-cw"
                    type="button"
                    className="btn btn--icon"
                    style={{ width: '26px', height: '26px' }}
                    title="Putar +45°"
                    onClick={() =>
                      applyModelUpdate({ rotationY: (draft.rotationY + 45) % 360 })
                    }
                  >
                    <RotateCw size={12} />
                  </button>
                </div>
              </div>

              <div className="model3d-control-row">
                <div className="model3d-control-label">
                  <span>Skala</span>
                  <code>{draft.scale.toFixed(1)}x</code>
                </div>
                <input
                  id="slider-scale-3d"
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={draft.scale}
                  onChange={(e) => applyModelUpdate({ scale: Number(e.target.value) })}
                />
              </div>
            </div>
          )}
        </div>

        <div className="coords-box">
          <div className="coords-box__head">
            <span>Koordinat 3D (Meter)</span>
            {!isCreateMode && selectedAsset && (
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                {!isSelectedUnplaced && (
                  <button
                    id="btn-focus-asset"
                    type="button"
                    className="btn"
                    style={{ height: '26px', padding: '0 8px', fontSize: '11px' }}
                    onClick={() => focusOnPosition(selectedAsset.position)}
                  >
                    <Focus size={12} />
                    <span>Fokus</span>
                  </button>
                )}
                <button
                  id="btn-reposition-pin"
                  type="button"
                  className={`btn ${interactionMode === 'reposition' ? 'btn--active-mode' : ''}`}
                  style={{ height: '26px', padding: '0 8px', fontSize: '11px' }}
                  onClick={() =>
                    interactionMode === 'reposition'
                      ? cancelInteractionMode()
                      : isSelectedUnplaced
                        ? startPlaceExistingAsset(selectedAsset.id)
                        : startRepositionMode()
                  }
                >
                  <Crosshair size={12} />
                  <span>
                    {interactionMode === 'reposition'
                      ? 'Klik 3D...'
                      : isSelectedUnplaced
                        ? 'Taruh di 3D'
                        : 'Pindah di 3D'}
                  </span>
                </button>
                {!isSelectedUnplaced && (
                  <button
                    id="btn-unplace-asset"
                    type="button"
                    className="btn"
                    style={{ height: '26px', padding: '0 8px', fontSize: '11px' }}
                    title="Cabut pin dari 3D dan kembalikan ke antrean Belum Dipetakan"
                    onClick={() => unplaceAsset(selectedAsset.id)}
                  >
                    <Undo2 size={12} />
                    <span>Tarik ke Antrean</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="coords-grid">
            <div className="coord-input-wrap">
              <span>X</span>
              <input
                id="field-coord-x"
                type="number"
                step="0.01"
                value={draft.x}
                onChange={(e) => setDraft((prev) => ({ ...prev, x: e.target.value }))}
              />
            </div>
            <div className="coord-input-wrap">
              <span>Y</span>
              <input
                id="field-coord-y"
                type="number"
                step="0.01"
                min="0.02"
                value={draft.y}
                onChange={(e) => setDraft((prev) => ({ ...prev, y: e.target.value }))}
              />
            </div>
            <div className="coord-input-wrap">
              <span>Z</span>
              <input
                id="field-coord-z"
                type="number"
                step="0.01"
                value={draft.z}
                onChange={(e) => setDraft((prev) => ({ ...prev, z: e.target.value }))}
              />
            </div>
          </div>
        </div>

        {rooms.length > 1 && (
          <div className="form-field">
            <label htmlFor="field-room">Ruangan</label>
            <select
              id="field-room"
              className="select-field"
              value={draft.roomId}
              onChange={(e) => setDraft((prev) => ({ ...prev, roomId: e.target.value }))}
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                  {r.floorLabel ? ` (${r.floorLabel})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="form-field">
          <label htmlFor="field-notes">Catatan Lokasi / Kondisi</label>
          <textarea
            id="field-notes"
            className="form-textarea"
            value={draft.notes}
            onChange={(e) => setDraft((prev) => ({ ...prev, notes: e.target.value }))}
            placeholder="Tambahkan keterangan posisi meja, penanggung jawab, atau riwayat perbaikan..."
          />
        </div>

        {!isCreateMode && selectedAsset && confirmingDelete && (
          <div className="delete-confirm" role="alert">
            <p>
              Hapus <strong>{selectedAsset.name}</strong> ({selectedAsset.code}) dari peta kantor?
            </p>
            <div className="delete-confirm__actions">
              <button
                type="button"
                className="btn"
                onClick={() => setConfirmingDelete(false)}
              >
                Batal
              </button>
              <button
                id="btn-confirm-delete"
                type="button"
                className="btn btn--danger"
                onClick={() => deleteAsset(selectedAsset.id)}
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        )}
      </form>

      <div className="detail-drawer__footer">
        {!isCreateMode && selectedAsset ? (
          <button
            id="btn-delete-asset"
            type="button"
            className="btn btn--danger-soft"
            onClick={() => setConfirmingDelete(true)}
            disabled={confirmingDelete}
          >
            <Trash2 size={14} />
            <span>Hapus</span>
          </button>
        ) : (
          <button type="button" className="btn" onClick={handleClose}>
            Batal
          </button>
        )}

        <button
          id="btn-save-asset"
          type="submit"
          form="form-asset-detail"
          className="btn btn--primary"
        >
          <Save size={14} />
          <span>{isCreateMode ? 'Simpan ke Peta 3D' : 'Simpan Perubahan'}</span>
        </button>
      </div>
    </aside>
  );
}

export function AssetDetailDrawer({ categories }: AssetDetailDrawerProps) {
  const assets = useAssetStore((s) => s.assets);
  const activeRoomId = useAssetStore((s) => s.activeRoomId);
  const selectedAssetId = useAssetStore((s) => s.selectedAssetId);
  const interactionMode = useAssetStore((s) => s.interactionMode);
  const pendingPlacement = useAssetStore((s) => s.pendingPlacement);
  const pendingParentAssetId = useAssetStore((s) => s.pendingParentAssetId);
  const pendingDefaultPlacement = useAssetStore((s) => s.pendingDefaultPlacement);
  const pendingDefaultShape = useAssetStore((s) => s.pendingDefaultShape);

  const selectedAsset = selectedAssetId
    ? assets.find((a) => a.id === selectedAssetId) ?? null
    : null;

  const isCreateMode = interactionMode === 'place' && pendingPlacement !== null;
  if (!isCreateMode && !selectedAsset) return null;

  const activePosition: Vec3 = isCreateMode
    ? pendingPlacement
    : selectedAsset?.position ?? [0, 0.78, 0];

  const roomAssets = assets.filter((a) => a.roomId === activeRoomId);

  return (
    <AssetDetailForm
      key={
        isCreateMode
          ? `create-new-${activeRoomId}-${pendingParentAssetId ?? 'free'}-${pendingDefaultShape}`
          : selectedAsset?.id ?? 'none'
      }
      categories={categories}
      isCreateMode={isCreateMode}
      selectedAsset={selectedAsset}
      roomAssets={roomAssets}
      activePosition={activePosition}
      activeRoomId={activeRoomId}
      defaultPlacement={pendingDefaultPlacement}
      defaultParentId={pendingParentAssetId}
      defaultShape={pendingDefaultShape}
      suggestedCode={generateNextAssetCode(roomAssets.length > 0 ? roomAssets : assets)}
    />
  );
}
