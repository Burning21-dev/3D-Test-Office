import { useState } from 'react';
import { AlertTriangle, Building2, Layers, Plus, Upload, X } from 'lucide-react';
import {
  ROOM_TEMPLATE_OPTIONS,
  STATUS_META,
  type RoomConfig,
  type RoomTemplate,
} from '../../types/asset';
import type { ParsedImportPayload } from '../../utils/assetIO';

export type ImportDecision =
  | { kind: 'restore_backup' }
  | { kind: 'replace_room'; roomId: string }
  | { kind: 'append_room'; roomId: string }
  | { kind: 'create_room'; roomName: string; template: RoomTemplate };

interface ImportConfirmModalProps {
  filename: string;
  payload: ParsedImportPayload;
  rooms: RoomConfig[];
  activeRoom: RoomConfig;
  assetCountByRoom: Record<string, number>;
  totalCurrentAssets: number;
  onConfirm: (decision: ImportDecision) => void;
  onCancel: () => void;
}

export function ImportConfirmModal({
  filename,
  payload,
  rooms,
  activeRoom,
  assetCountByRoom,
  totalCurrentAssets,
  onConfirm,
  onCancel,
}: ImportConfirmModalProps) {
  const [mode, setMode] = useState<'replace_room' | 'append_room' | 'create_room'>('replace_room');
  const [targetRoomId, setTargetRoomId] = useState(activeRoom.id);
  const [newRoomName, setNewRoomName] = useState(payload.suggestedRoomName);
  const [newRoomTemplate, setNewRoomTemplate] = useState<RoomTemplate>('empty_room');

  const counts = payload.assets.reduce(
    (acc, a) => {
      acc[a.status] += 1;
      return acc;
    },
    { Active: 0, Maintenance: 0, Broken: 0 }
  );

  const selectedRoom = rooms.find((r) => r.id === targetRoomId) ?? activeRoom;
  const selectedRoomCount = assetCountByRoom[selectedRoom.id] ?? 0;

  const isBackup = payload.kind === 'workspace_backup';

  const handleConfirmClick = () => {
    if (isBackup) {
      onConfirm({ kind: 'restore_backup' });
      return;
    }
    if (mode === 'create_room') {
      onConfirm({
        kind: 'create_room',
        roomName: newRoomName.trim() || payload.suggestedRoomName,
        template: newRoomTemplate,
      });
      return;
    }
    onConfirm({ kind: mode, roomId: selectedRoom.id });
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="modal-card modal-card--wide">
        <div className="modal-card__head">
          <h2 id="import-modal-title">
            {isBackup ? 'Pulihkan Cadangan Multi-Ruangan' : 'Impor Excel / CSV Per Ruangan'}
          </h2>
          <button
            type="button"
            className="btn btn--icon btn--ghost"
            onClick={onCancel}
            aria-label="Tutup dialog"
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-card__body">
          <p>
            File <strong>{filename}</strong> berisi{' '}
            {isBackup && payload.rooms ? (
              <>
                <strong>{payload.rooms.length} ruangan</strong> dan{' '}
              </>
            ) : null}
            <strong>{payload.assets.length} aset</strong> ({counts.Active} Aktif,{' '}
            {counts.Maintenance} Perawatan, {counts.Broken} Rusak).
          </p>

          {payload.detectedKir && (
            <div className="sheet-ready-note" style={{ padding: '8px 10px', borderRadius: '6px', background: '#ecfdf8', border: '1px solid #99f6e4' }}>
              <span>
                <strong>Format KIR (Kartu Inventaris Ruangan) terdeteksi otomatis</strong> — ruang{' '}
                <strong>{payload.suggestedRoomName}</strong>
                {payload.suggestedFloorLabel ? ` (${payload.suggestedFloorLabel})` : ''}, kategori,
                kondisi, dan model 3D .glb siap dipetakan.
              </span>
            </div>
          )}

          {!isBackup && (payload.unplacedCount ?? 0) > 0 && (
            <div
              className="sheet-ready-note"
              style={{
                padding: '8px 10px',
                borderRadius: '6px',
                background: '#fffbeb',
                border: '1px solid #fde68a',
                color: '#92400e',
              }}
            >
              <span>
                <strong>{payload.unplacedCount} aset</strong> belum memiliki koordinat 3D dan akan
                masuk ke antrean <strong>Belum Dipetakan</strong> di sidebar kiri agar siap ditaruh
                satu per satu di Peta 3D (tidak memenuhi lantai secara acak).
              </span>
            </div>
          )}

          {isBackup ? (
            <div className="modal-warning">
              <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>
                Tindakan ini akan menimpa seluruh <strong>{rooms.length} ruangan</strong> dan{' '}
                <strong>{totalCurrentAssets} aset</strong> yang tersimpan saat ini di browser Anda.
              </span>
            </div>
          ) : (
            <div className="import-target-box">
              <span className="import-target-box__label">Tujuan Impor Data:</span>

              <div className="import-target-list" role="radiogroup" aria-label="Tujuan impor">
                <label
                  className={`import-target-option ${mode === 'replace_room' ? 'is-selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="import-mode"
                    checked={mode === 'replace_room'}
                    onChange={() => setMode('replace_room')}
                  />
                  <div>
                    <strong>Timpa aset di ruangan terpilih saja</strong>
                    <span>
                      Hanya mengganti {selectedRoomCount} aset di ruangan terpilih (ruangan lain
                      tetap aman).
                    </span>
                  </div>
                </label>

                <label
                  className={`import-target-option ${mode === 'append_room' ? 'is-selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="import-mode"
                    checked={mode === 'append_room'}
                    onChange={() => setMode('append_room')}
                  />
                  <div>
                    <strong>Gabungkan (tambah) ke ruangan terpilih</strong>
                    <span>
                      Menambahkan {payload.assets.length} aset baru tanpa menghapus aset yang sudah
                      ada.
                    </span>
                  </div>
                </label>

                <label
                  className={`import-target-option ${mode === 'create_room' ? 'is-selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="import-mode"
                    checked={mode === 'create_room'}
                    onChange={() => setMode('create_room')}
                  />
                  <div>
                    <strong>Buat ruangan baru dari file ini</strong>
                    <span>
                      Otomatis membuat ruangan 3D baru dan menempatkan semua aset dari file ke
                      dalamnya.
                    </span>
                  </div>
                </label>
              </div>

              {mode !== 'create_room' ? (
                <div className="form-field" style={{ marginTop: '6px' }}>
                  <label htmlFor="import-target-room">
                    <Layers size={12} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
                    Pilih Ruangan Tujuan
                  </label>
                  <select
                    id="import-target-room"
                    className="select-field"
                    value={selectedRoom.id}
                    onChange={(e) => setTargetRoomId(e.target.value)}
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                        {r.floorLabel ? ` (${r.floorLabel})` : ''} — {assetCountByRoom[r.id] ?? 0}{' '}
                        aset saat ini
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="form-grid" style={{ marginTop: '6px' }}>
                  <div className="form-field">
                    <label htmlFor="import-new-room-name">
                      <Building2 size={12} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
                      Nama Ruangan Baru
                    </label>
                    <input
                      id="import-new-room-name"
                      type="text"
                      className="form-input"
                      value={newRoomName}
                      onChange={(e) => setNewRoomName(e.target.value)}
                      placeholder="Contoh: Ruang Rapat"
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="import-new-room-tpl">Template 3D</label>
                    <select
                      id="import-new-room-tpl"
                      className="select-field"
                      value={newRoomTemplate}
                      onChange={(e) => setNewRoomTemplate(e.target.value as RoomTemplate)}
                    >
                      {ROOM_TEMPLATE_OPTIONS.filter((t) => t.value !== 'custom_glb').map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="modal-preview-list" aria-label="Pratinjau data impor">
            {payload.assets.slice(0, 4).map((item) => {
              const meta = STATUS_META[item.status];
              return (
                <div key={item.id} className="modal-preview-row">
                  <code>{item.code}</code>
                  <span
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      fontWeight: 500,
                    }}
                  >
                    {item.name}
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
              );
            })}
            {payload.assets.length > 4 && (
              <div className="modal-preview-row" style={{ color: '#64748b' }}>
                <span style={{ gridColumn: '1 / -1', fontSize: '11.5px' }}>
                  + {payload.assets.length - 4} aset lainnya...
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="modal-card__foot">
          <button id="btn-cancel-import" type="button" className="btn" onClick={onCancel}>
            Batal
          </button>
          <button
            id="btn-confirm-import"
            type="button"
            className="btn btn--primary"
            onClick={handleConfirmClick}
          >
            {mode === 'create_room' && !isBackup ? <Plus size={14} /> : <Upload size={14} />}
            <span>
              {isBackup
                ? `Pulihkan ${payload.rooms?.length ?? 1} Ruangan`
                : mode === 'create_room'
                  ? `Buat Ruangan & Muat ${payload.assets.length} Aset`
                  : mode === 'append_room'
                    ? `Tambah ${payload.assets.length} Aset`
                    : `Timpa Ruangan (${payload.assets.length} Aset)`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
