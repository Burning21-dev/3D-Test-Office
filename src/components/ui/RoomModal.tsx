import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAssetStore } from '../../store/useAssetStore';
import {
  ROOM_TEMPLATE_OPTIONS,
  type AssetItem,
  type RoomConfig,
  type RoomTemplate,
} from '../../types/asset';
import { parseImportFile } from '../../utils/assetIO';

interface RoomModalProps {
  mode: 'create' | 'edit';
  room?: RoomConfig;
  canDelete: boolean;
  roomAssetCount: number;
  onClose: () => void;
}

export function RoomModal({
  mode,
  room,
  canDelete,
  roomAssetCount,
  onClose,
}: RoomModalProps) {
  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const sheetInputRef = useRef<HTMLInputElement | null>(null);

  const addRoom = useAssetStore((s) => s.addRoom);
  const updateRoom = useAssetStore((s) => s.updateRoom);
  const deleteRoom = useAssetStore((s) => s.deleteRoom);
  const showToast = useAssetStore((s) => s.showToast);

  const [name, setName] = useState(room?.name ?? '');
  const [floorLabel, setFloorLabel] = useState(room?.floorLabel ?? 'Lantai 1');
  const [template, setTemplate] = useState<RoomTemplate>(room?.template ?? 'empty_room');
  const [width, setWidth] = useState(String(room?.width ?? 8));
  const [length, setLength] = useState(String(room?.length ?? 9));
  const [glbDataUrl, setGlbDataUrl] = useState<string | undefined>(room?.glbDataUrl);
  const [glbName, setGlbName] = useState<string | undefined>(room?.glbName);

  // Optional spreadsheet pre-load when creating a new room
  const [attachedSheetName, setAttachedSheetName] = useState<string | null>(null);
  const [attachedAssets, setAttachedAssets] = useState<AssetItem[]>([]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const handleTemplateSelect = (nextTemplate: RoomTemplate) => {
    setTemplate(nextTemplate);
    if (mode === 'create') {
      const opt = ROOM_TEMPLATE_OPTIONS.find((t) => t.value === nextTemplate);
      if (opt) {
        setWidth(String(opt.defaultWidth));
        setLength(String(opt.defaultLength));
      }
    }
  };

  const handleGlbChange = (e: ChangeEvent<HTMLInputElement>) => {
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
        setGlbDataUrl(reader.result);
        setGlbName(file.name);
        setTemplate('custom_glb');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSheetChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const wNum = Math.max(4, Math.min(20, Number(width) || 8));
    const lNum = Math.max(4, Math.min(20, Number(length) || 9));
    try {
      const parsed = await parseImportFile(file, {
        id: 'temp',
        name: name.trim() || 'Ruangan Baru',
        template,
        width: wNum,
        length: lNum,
      });
      setAttachedSheetName(file.name);
      setAttachedAssets(parsed.assets);
      if (!name.trim()) {
        setName(parsed.suggestedRoomName);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca file Excel/CSV.';
      showToast(msg, 'error');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const parsedW = Math.max(4, Math.min(20, Number(width) || 8));
    const parsedL = Math.max(4, Math.min(20, Number(length) || 9));

    const payload: Omit<RoomConfig, 'id'> = {
      name: trimmedName,
      floorLabel: floorLabel.trim() || undefined,
      template,
      width: template === 'main_office' ? 8 : parsedW,
      length: template === 'main_office' ? 11 : parsedL,
      ...(template === 'custom_glb' && glbDataUrl ? { glbDataUrl, glbName } : {}),
    };

    if (mode === 'create') {
      addRoom(payload, attachedAssets.length > 0 ? attachedAssets : undefined);
    } else if (room) {
      updateRoom(room.id, payload);
    }
    onClose();
  };

  const showDimensions = template === 'empty_room' || template === 'meeting_room';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-modal-title"
    >
      <div className="modal-card modal-card--wide">
        <div className="modal-card__head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Building2 size={18} />
            <h2 id="room-modal-title">
              {mode === 'create' ? 'Tambah Ruangan Baru' : `Pengaturan Ruangan: ${room?.name}`}
            </h2>
          </div>
          <button
            id="btn-close-room-modal"
            type="button"
            className="btn btn--icon btn--ghost"
            onClick={onClose}
            aria-label="Tutup dialog ruangan"
          >
            <X size={16} />
          </button>
        </div>

        <form id="form-room-modal" className="modal-card__body" onSubmit={handleSubmit}>
          <div className="form-grid form-grid--code-cat" style={{ gridTemplateColumns: '1.35fr 0.65fr' }}>
            <div className="form-field">
              <label htmlFor="room-field-name">Nama Ruangan</label>
              <input
                id="room-field-name"
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Ruang Rapat, Ruang Keuangan, Gudang Arsip"
                required
                autoFocus
              />
            </div>

            <div className="form-field">
              <label htmlFor="room-field-floor">Lantai / Area</label>
              <input
                id="room-field-floor"
                type="text"
                className="form-input"
                value={floorLabel}
                onChange={(e) => setFloorLabel(e.target.value)}
                placeholder="Lantai 1"
              />
            </div>
          </div>

          <div className="form-field">
            <label>Model / Tata Letak Ruangan 3D</label>
            <div className="room-template-grid">
              {ROOM_TEMPLATE_OPTIONS.map((opt) => {
                const selected = template === opt.value;
                return (
                  <button
                    key={opt.value}
                    id={`btn-room-tpl-${opt.value}`}
                    type="button"
                    className={`room-template-card ${selected ? 'is-selected' : ''}`}
                    onClick={() => handleTemplateSelect(opt.value)}
                  >
                    <strong>{opt.label}</strong>
                    <span>{opt.description}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {showDimensions && (
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="room-field-width">Lebar Ruangan — X (Meter)</label>
                <input
                  id="room-field-width"
                  type="number"
                  min={4}
                  max={20}
                  step={0.5}
                  className="form-input form-input--mono"
                  value={width}
                  onChange={(e) => setWidth(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="room-field-length">Panjang Ruangan — Z (Meter)</label>
                <input
                  id="room-field-length"
                  type="number"
                  min={4}
                  max={20}
                  step={0.5}
                  className="form-input form-input--mono"
                  value={length}
                  onChange={(e) => setLength(e.target.value)}
                />
              </div>
            </div>
          )}

          {template === 'custom_glb' && (
            <div className="coords-box">
              <div className="coords-box__head">
                <span>File Model 3D Ruangan (.glb)</span>
              </div>
              <div className="glb-upload-row">
                <button
                  id="btn-upload-room-glb"
                  type="button"
                  className="btn"
                  style={{ flex: 1 }}
                  onClick={() => glbInputRef.current?.click()}
                >
                  <Upload size={14} />
                  <span>{glbName ? glbName : 'Pilih File .glb Ruangan (maks. 4 MB)'}</span>
                </button>
                <input
                  ref={glbInputRef}
                  type="file"
                  accept=".glb"
                  style={{ display: 'none' }}
                  onChange={handleGlbChange}
                />
              </div>
            </div>
          )}

          {mode === 'create' && (
            <div className="coords-box">
              <div className="coords-box__head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <FileSpreadsheet size={13} />
                  Upload Excel / CSV Aset untuk Ruangan Ini (Opsional)
                </span>
              </div>
              <div className="glb-upload-row">
                <button
                  id="btn-attach-room-excel"
                  type="button"
                  className="btn"
                  style={{ flex: 1 }}
                  onClick={() => sheetInputRef.current?.click()}
                >
                  <Upload size={14} />
                  <span>
                    {attachedSheetName
                      ? `${attachedSheetName} (${attachedAssets.length} aset)`
                      : 'Pilih File .xlsx / .csv (bisa juga diimpor nanti)'}
                  </span>
                </button>
                {attachedSheetName && (
                  <button
                    type="button"
                    className="btn btn--icon btn--ghost"
                    onClick={() => {
                      setAttachedSheetName(null);
                      setAttachedAssets([]);
                    }}
                    aria-label="Hapus lampiran Excel"
                  >
                    <X size={14} />
                  </button>
                )}
                <input
                  ref={sheetInputRef}
                  id="input-attach-room-excel"
                  type="file"
                  accept=".xlsx,.xls,.csv,.json"
                  style={{ display: 'none' }}
                  onChange={handleSheetChange}
                />
              </div>
              {attachedAssets.length > 0 && (
                <div className="sheet-ready-note">
                  <CheckCircle2 size={13} />
                  <span>
                    Siap otomatis menempatkan <strong>{attachedAssets.length} aset</strong> ke dalam
                    ruangan ini.
                  </span>
                </div>
              )}
            </div>
          )}

          {mode === 'edit' && room && confirmingDelete && (
            <div className="delete-confirm" role="alert">
              <p>
                Hapus ruangan <strong>{room.name}</strong> beserta{' '}
                <strong>{roomAssetCount} aset</strong> di dalamnya?
              </p>
              <div className="delete-confirm__actions">
                <button type="button" className="btn" onClick={() => setConfirmingDelete(false)}>
                  Batal
                </button>
                <button
                  id="btn-confirm-delete-room"
                  type="button"
                  className="btn btn--danger"
                  onClick={() => {
                    deleteRoom(room.id);
                    onClose();
                  }}
                >
                  Ya, Hapus Ruangan
                </button>
              </div>
            </div>
          )}
        </form>

        <div className="modal-card__foot" style={{ justifyContent: 'space-between' }}>
          <div>
            {mode === 'edit' && canDelete && (
              <button
                id="btn-delete-room"
                type="button"
                className="btn btn--danger-soft"
                onClick={() => setConfirmingDelete(true)}
                disabled={confirmingDelete}
              >
                <Trash2 size={14} />
                <span>Hapus Ruangan</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn" onClick={onClose}>
              Batal
            </button>
            <button
              id="btn-save-room"
              type="submit"
              form="form-room-modal"
              className="btn btn--primary"
            >
              {mode === 'create' ? <Plus size={14} /> : <Save size={14} />}
              <span>{mode === 'create' ? 'Buat Ruangan' : 'Simpan Ruangan'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
