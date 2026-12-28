import { useState, type FormEvent } from 'react';
import { Crosshair, Focus, MapPin, Save, Trash2, X } from 'lucide-react';
import { generateNextAssetCode, useAssetStore } from '../../store/useAssetStore';
import {
  STATUS_LIST,
  STATUS_META,
  type AssetItem,
  type AssetStatus,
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
  x: string;
  y: string;
  z: string;
  notes: string;
}

function assetToDraft(asset: AssetItem): FormDraft {
  return {
    code: asset.code,
    name: asset.name,
    category: asset.category,
    brand: asset.brand,
    serial: asset.serial,
    status: asset.status,
    x: String(asset.position[0]),
    y: String(asset.position[1]),
    z: String(asset.position[2]),
    notes: asset.notes,
  };
}

function newAssetDraft(pos: Vec3, suggestedCode: string): FormDraft {
  return {
    code: suggestedCode,
    name: '',
    category: 'Komputer & Laptop',
    brand: '',
    serial: '',
    status: 'Active',
    x: String(pos[0]),
    y: String(pos[1]),
    z: String(pos[2]),
    notes: '',
  };
}

interface AssetDetailFormProps {
  categories: string[];
  isCreateMode: boolean;
  selectedAsset: AssetItem | null;
  activePosition: Vec3;
  suggestedCode: string;
}

function AssetDetailForm({
  categories,
  isCreateMode,
  selectedAsset,
  activePosition,
  suggestedCode,
}: AssetDetailFormProps) {
  const interactionMode = useAssetStore((s) => s.interactionMode);
  const selectAsset = useAssetStore((s) => s.selectAsset);
  const focusOnPosition = useAssetStore((s) => s.focusOnPosition);
  const startRepositionMode = useAssetStore((s) => s.startRepositionMode);
  const cancelInteractionMode = useAssetStore((s) => s.cancelInteractionMode);
  const addAsset = useAssetStore((s) => s.addAsset);
  const updateAsset = useAssetStore((s) => s.updateAsset);
  const deleteAsset = useAssetStore((s) => s.deleteAsset);

  const [draft, setDraft] = useState<FormDraft>(() =>
    selectedAsset ? assetToDraft(selectedAsset) : newAssetDraft(activePosition, suggestedCode)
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

    const payload = {
      code: draft.code.trim() || suggestedCode,
      name: trimmedName,
      category: draft.category.trim() || 'Umum',
      brand: draft.brand.trim() || '-',
      serial: draft.serial.trim() || '-',
      status: draft.status,
      position,
      notes: draft.notes.trim(),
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
                step="0.05"
                value={draft.x}
                onChange={(e) => setDraft((prev) => ({ ...prev, x: e.target.value }))}
              />
            </div>
            <div className="coord-input-wrap">
              <span>Y</span>
              <input
                id="field-coord-y"
                type="number"
                step="0.05"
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
                step="0.05"
                value={draft.z}
                onChange={(e) => setDraft((prev) => ({ ...prev, z: e.target.value }))}
              />
            </div>
          </div>
        </div>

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

  return (
    <AssetDetailForm
      key={isCreateMode ? 'create-new' : selectedAsset?.id ?? 'none'}
      categories={categories}
      isCreateMode={isCreateMode}
      selectedAsset={selectedAsset}
      activePosition={activePosition}
      suggestedCode={generateNextAssetCode(assets)}
    />
  );
}
