import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Box,
  Crosshair,
  Focus,
  MapPin,
  RotateCcw,
  RotateCw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { generateNextAssetCode, useAssetStore } from '../../store/useAssetStore';
import {
  MODEL_3D_OPTIONS,
  STATUS_LIST,
  STATUS_META,
  type AssetItem,
  type AssetModel3D,
  type AssetStatus,
  type Builtin3DShape,
  type Vec3,
} from '../../types/asset';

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

function newAssetDraft(pos: Vec3, suggestedCode: string, roomId: string): FormDraft {
  return {
    code: suggestedCode,
    name: '',
    category: 'Komputer & Laptop',
    brand: '',
    serial: '',
    status: 'Active',
    roomId,
    x: String(pos[0]),
    y: String(pos[1]),
    z: String(pos[2]),
    notes: '',
    shape: 'none',
    rotationY: 0,
    scale: 1,
  };
}

interface AssetDetailFormProps {
  categories: string[];
  isCreateMode: boolean;
  selectedAsset: AssetItem | null;
  activePosition: Vec3;
  activeRoomId: string;
  suggestedCode: string;
}

function AssetDetailForm({
  categories,
  isCreateMode,
  selectedAsset,
  activePosition,
  activeRoomId,
  suggestedCode,
}: AssetDetailFormProps) {
  const glbInputRef = useRef<HTMLInputElement | null>(null);

  const rooms = useAssetStore((s) => s.rooms);
  const interactionMode = useAssetStore((s) => s.interactionMode);
  const selectAsset = useAssetStore((s) => s.selectAsset);
  const focusOnPosition = useAssetStore((s) => s.focusOnPosition);
  const startRepositionMode = useAssetStore((s) => s.startRepositionMode);
  const cancelInteractionMode = useAssetStore((s) => s.cancelInteractionMode);
  const addAsset = useAssetStore((s) => s.addAsset);
  const updateAsset = useAssetStore((s) => s.updateAsset);
  const deleteAsset = useAssetStore((s) => s.deleteAsset);
  const showToast = useAssetStore((s) => s.showToast);

  const [draft, setDraft] = useState<FormDraft>(() =>
    selectedAsset
      ? assetToDraft(selectedAsset)
      : newAssetDraft(activePosition, suggestedCode, activeRoomId)
  );
  const [prevCoordsKey, setPrevCoordsKey] = useState(activePosition.join(','));
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Sync only coordinate inputs when user clicks a new 3D point in Place or Reposition mode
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

    const payload = {
      code: draft.code.trim() || suggestedCode,
      name: trimmedName,
      category: draft.category.trim() || 'Umum',
      brand: draft.brand.trim() || '-',
      serial: draft.serial.trim() || '-',
      status: draft.status,
      roomId: draft.roomId || activeRoomId,
      position,
      notes: draft.notes.trim(),
      model3d,
    };

    if (isCreateMode) {
      addAsset(payload);
    } else if (selectedAsset) {
      updateAsset(selectedAsset.id, payload);
    }
  };

  return (
    <aside
      className="detail-drawer"
      aria-label={isCreateMode ? 'Tambah Aset Baru' : 'Detail & Edit Aset'}
    >
      <div className="detail-drawer__header">
        <div>
          <div className="detail-drawer__eyebrow">
            <MapPin size={12} />
            <span>{isCreateMode ? 'Pin Aset Baru' : selectedAsset?.id}</span>
          </div>
          <h2 className="detail-drawer__title">
            {isCreateMode ? 'Tambah Aset di Peta 3D' : selectedAsset?.name}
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
              placeholder="AST-026"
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
            placeholder="Contoh: Printer Epson L3210"
            required
            autoFocus={isCreateMode}
          />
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
              placeholder="HP / Epson / Daikin"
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
              <div style={{ display: 'flex', gap: '4px' }}>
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
                <button
                  id="btn-reposition-pin"
                  type="button"
                  className={`btn ${interactionMode === 'reposition' ? 'btn--active-mode' : ''}`}
                  style={{ height: '26px', padding: '0 8px', fontSize: '11px' }}
                  onClick={() =>
                    interactionMode === 'reposition'
                      ? cancelInteractionMode()
                      : startRepositionMode()
                  }
                >
                  <Crosshair size={12} />
                  <span>{interactionMode === 'reposition' ? 'Klik 3D...' : 'Pindah di 3D'}</span>
                </button>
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
      key={isCreateMode ? `create-new-${activeRoomId}` : selectedAsset?.id ?? 'none'}
      categories={categories}
      isCreateMode={isCreateMode}
      selectedAsset={selectedAsset}
      activePosition={activePosition}
      activeRoomId={activeRoomId}
      suggestedCode={generateNextAssetCode(roomAssets.length > 0 ? roomAssets : assets)}
    />
  );
}
