import { AlertTriangle, Upload, X } from 'lucide-react';
import { STATUS_META, type AssetItem } from '../../types/asset';

interface ImportConfirmModalProps {
  filename: string;
  incomingAssets: AssetItem[];
  currentCount: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ImportConfirmModal({
  filename,
  incomingAssets,
  currentCount,
  onConfirm,
  onCancel,
}: ImportConfirmModalProps) {
  const counts = incomingAssets.reduce(
    (acc, a) => {
      acc[a.status] += 1;
      return acc;
    },
    { Active: 0, Maintenance: 0, Broken: 0 }
  );

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="import-modal-title">
      <div className="modal-card">
        <div className="modal-card__head">
          <h2 id="import-modal-title">Konfirmasi Impor Data Aset</h2>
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
            File <strong>{filename}</strong> siap dimuat dengan total{' '}
            <strong>{incomingAssets.length} aset</strong> ({counts.Active} Aktif,{' '}
            {counts.Maintenance} Perawatan, {counts.Broken} Rusak).
          </p>

          <div className="modal-warning">
            <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>
              Tindakan ini akan menimpa <strong>{currentCount} aset</strong> yang tersimpan saat ini
              di browser Anda. Disarankan mengunduh cadangan JSON terlebih dahulu bila diperlukan.
            </span>
          </div>

          <div className="modal-preview-list" aria-label="Pratinjau data impor">
            {incomingAssets.slice(0, 4).map((item) => {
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
            {incomingAssets.length > 4 && (
              <div className="modal-preview-row" style={{ color: '#64748b' }}>
                <span style={{ gridColumn: '1 / -1', fontSize: '11.5px' }}>
                  + {incomingAssets.length - 4} aset lainnya...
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
            onClick={onConfirm}
          >
            <Upload size={14} />
            <span>Timpa & Muat {incomingAssets.length} Aset</span>
          </button>
        </div>
      </div>
    </div>
  );
}
