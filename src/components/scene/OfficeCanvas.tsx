import { useCallback, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import {
  Box,
  Crosshair,
  Eye,
  EyeOff,
  RotateCcw,
  ScanEye,
  Tag,
  X,
} from 'lucide-react';
import { RoomModelLoader } from './RoomModelLoader';
import { AssetPin3D } from './AssetPin3D';
import { AssetClusterPin3D } from './AssetClusterPin3D';
import { AssetModel3DMesh } from './AssetModel3DMesh';
import { PlacementCursor3D } from './PlacementCursor3D';
import { CameraRig } from './CameraRig';
import { useAssetStore } from '../../store/useAssetStore';
import {
  CAMERA_PRESETS,
  DEFAULT_CAMERA_VIEW,
  STATUS_LIST,
  STATUS_META,
  type AssetItem,
  type CameraPresetKey,
  type RoomConfig,
  type Vec3,
} from '../../types/asset';
import { buildPinClusters, getXrayExpandedPositions } from '../../utils/pinClustering';

interface OfficeCanvasProps {
  activeRoom: RoomConfig;
  visibleAssets: AssetItem[];
}

export function OfficeCanvas({ activeRoom, visibleAssets }: OfficeCanvasProps) {
  const [hoverPoint, setHoverPoint] = useState<Vec3 | null>(null);

  const selectedAssetId = useAssetStore((s) => s.selectedAssetId);
  const selectedAsset = useAssetStore((s) =>
    s.selectedAssetId ? (s.assets.find((a) => a.id === s.selectedAssetId) ?? null) : null
  );
  const interactionMode = useAssetStore((s) => s.interactionMode);
  const pendingPlacement = useAssetStore((s) => s.pendingPlacement);
  const showAllLabels = useAssetStore((s) => s.showAllLabels);
  const xrayMode = useAssetStore((s) => s.xrayMode);
  const glbAvailable = useAssetStore((s) => s.glbAvailable);
  const roomModelMode = useAssetStore((s) => s.roomModelMode);

  const selectAsset = useAssetStore((s) => s.selectAsset);
  const setHoveredAsset = useAssetStore((s) => s.setHoveredAsset);
  const setPendingPlacement = useAssetStore((s) => s.setPendingPlacement);
  const updateAsset = useAssetStore((s) => s.updateAsset);
  const cancelInteractionMode = useAssetStore((s) => s.cancelInteractionMode);
  const resetCameraView = useAssetStore((s) => s.resetCameraView);
  const setCameraPreset = useAssetStore((s) => s.setCameraPreset);
  const toggleShowAllLabels = useAssetStore((s) => s.toggleShowAllLabels);
  const toggleXrayMode = useAssetStore((s) => s.toggleXrayMode);
  const setRoomModelMode = useAssetStore((s) => s.setRoomModelMode);

  const isPlacing = interactionMode === 'place';
  const isRepositioning = interactionMode === 'reposition';
  const isMappingUnplaced = isRepositioning && Boolean(selectedAsset?.unplaced);
  const interactiveSurface = isPlacing || isRepositioning;
  const hasRightDrawer =
    selectedAssetId !== null || (isPlacing && pendingPlacement !== null);

  const placedVisibleAssets = useMemo(
    () => visibleAssets.filter((a) => !a.unplaced),
    [visibleAssets]
  );

  const clusters = useMemo(() => buildPinClusters(placedVisibleAssets), [placedVisibleAssets]);
  const xrayPositions = useMemo(
    () => (xrayMode ? getXrayExpandedPositions(placedVisibleAssets) : null),
    [xrayMode, placedVisibleAssets]
  );

  const handleSurfaceHover = useCallback((point: Vec3 | null) => {
    setHoverPoint(point);
  }, []);

  const handleSurfaceClick = useCallback(
    (point: Vec3) => {
      if (interactionMode === 'place') {
        setPendingPlacement(point);
        setHoverPoint(null);
      } else if (interactionMode === 'reposition' && selectedAssetId) {
        updateAsset(selectedAssetId, { position: point, unplaced: undefined });
        setHoverPoint(null);
      }
    },
    [interactionMode, selectedAssetId, setPendingPlacement, updateAsset]
  );

  const handleSelectPin = useCallback(
    (id: string) => {
      selectAsset(id, true);
    },
    [selectAsset]
  );

  const presetKeys: CameraPresetKey[] =
    activeRoom.template === 'main_office'
      ? ['overview', 'top', 'wardrobe', 'window', 'pantry']
      : ['overview', 'top', 'window'];

  return (
    <div
      className={`canvas-stage ${interactiveSurface ? 'is-placing' : ''} ${
        hasRightDrawer ? 'has-drawer' : ''
      }`}
    >
      <Canvas
        shadows
        dpr={[1, 1.5]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{
          position: DEFAULT_CAMERA_VIEW.position,
          fov: 42,
          near: 0.1,
          far: 100,
        }}
        onPointerMissed={() => {
          if (interactionMode === 'view') {
            selectAsset(null, false);
          }
        }}
      >
        <color attach="background" args={['#edf0f4']} />
        <fog attach="fog" args={['#edf0f4', 24, 48]} />

        {/* Balanced architectural studio lighting */}
        <hemisphereLight args={['#ffffff', '#d8d0c3', 0.95]} />
        <directionalLight
          position={[10, 14, 4]}
          intensity={1.15}
          color="#fffaf0"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-near={1}
          shadow-camera-far={34}
          shadow-camera-left={-11}
          shadow-camera-right={11}
          shadow-camera-top={11}
          shadow-camera-bottom={-11}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-8, 9, -6]} intensity={0.42} color="#dbeafe" />

        {/* Baked once (frames={1}) so GPU never re-renders blurred shadow pass 60x/sec */}
        <ContactShadows
          key={`contact-${activeRoom.id}-${activeRoom.template}`}
          frames={1}
          resolution={256}
          position={[0, -0.19, 0]}
          opacity={0.3}
          scale={24}
          blur={2.2}
          far={4}
        />

        {/* 3D Room (Active room template or custom GLB, translucent furniture in X-Ray mode) */}
        <RoomModelLoader
          activeRoom={activeRoom}
          xrayMode={xrayMode}
          interactiveSurface={interactiveSurface}
          onSurfaceHover={handleSurfaceHover}
          onSurfaceClick={handleSurfaceClick}
        />

        {/* Placed 3D Asset Objects (enclosed drawer/cabinet meshes reveal in X-Ray mode or when selected) */}
        {placedVisibleAssets.map((asset) => {
          if (!asset.model3d || asset.model3d.shape === 'none') return null;
          const isEnclosedHidden =
            asset.placement === 'drawer' || asset.placement === 'inside_cabinet';
          if (isEnclosedHidden && !xrayMode && asset.id !== selectedAssetId) {
            return null;
          }
          return (
            <AssetModel3DMesh
              key={`mesh-${asset.id}`}
              assetId={asset.id}
              model3d={asset.model3d}
              position={asset.position}
              isSelected={asset.id === selectedAssetId}
              xrayMode={xrayMode}
              interactive={!interactiveSurface}
              onSelect={handleSelectPin}
              onHover={setHoveredAsset}
            />
          );
        })}

        {/* Hotspot Pins: Expanded Individual Pins in X-Ray Mode vs Smart Clustered Pins in Normal Mode */}
        {xrayMode && xrayPositions
          ? placedVisibleAssets.map((asset) => (
              <AssetPin3D
                key={`xray-${asset.id}`}
                asset={asset}
                overridePosition={xrayPositions.get(asset.id)}
                xrayMode
                isSelected={asset.id === selectedAssetId}
                showAllLabels={showAllLabels}
                interactive={!interactiveSurface}
                onSelect={handleSelectPin}
                onHover={setHoveredAsset}
              />
            ))
          : clusters.map((cluster) =>
              cluster.items.length > 1 ? (
                <AssetClusterPin3D
                  key={cluster.id}
                  cluster={cluster}
                  isSelected={cluster.items.some((i) => i.id === selectedAssetId)}
                  interactive={!interactiveSurface}
                  onSelectCluster={handleSelectPin}
                  onHoverCluster={setHoveredAsset}
                />
              ) : (
                <AssetPin3D
                  key={cluster.primaryAsset.id}
                  asset={cluster.primaryAsset}
                  isSelected={cluster.primaryAsset.id === selectedAssetId}
                  showAllLabels={showAllLabels}
                  interactive={!interactiveSurface}
                  onSelect={handleSelectPin}
                  onHover={setHoveredAsset}
                />
              )
            )}

        {/* Live Place / Reposition Cursor */}
        {interactiveSurface && hoverPoint && (
          <PlacementCursor3D
            position={hoverPoint}
            label={
              isMappingUnplaced
                ? 'Klik untuk Memetakan di Sini'
                : isRepositioning
                  ? 'Klik untuk Pindah ke Sini'
                  : 'Klik untuk Taruh Pin Baru'
            }
          />
        )}

        {/* Locked preview pin while entering details for a new asset */}
        {isPlacing && pendingPlacement && (
          <PlacementCursor3D
            position={pendingPlacement}
            locked
            label="Posisi Aset Baru"
          />
        )}

        <CameraRig />
      </Canvas>

      {/* Active Mode Banner (Place Mode / Reposition Mode / Map Unplaced Mode) */}
      {interactiveSurface && (
        <div className="stage-banner" role="status">
          <div className="stage-banner__icon">
            <Crosshair size={16} />
          </div>
          <div className="stage-banner__text">
            <strong>
              {isMappingUnplaced && selectedAsset
                ? `Mode Petakan Aset: ${selectedAsset.code} · ${selectedAsset.name}`
                : isRepositioning
                  ? 'Mode Pindah Posisi Pin'
                  : 'Mode Tambah Pin Aset'}
            </strong>
            <span>
              {isMappingUnplaced
                ? 'Klik lantai, meja, atau lemari di ruangan 3D untuk memasang pin aset ini.'
                : isRepositioning
                  ? 'Klik titik baru di lantai, meja, atau rak pada ruangan 3D untuk memindahkan aset.'
                  : pendingPlacement
                    ? 'Titik 3D terpilih. Lengkapi detail aset di panel kanan atau klik titik lain untuk mengubah posisi.'
                    : 'Klik di mana saja pada lantai, meja kerja, atau lemari di ruangan 3D untuk menjatuhkan pin aset baru.'}
            </span>
          </div>
          <button
            id="btn-cancel-mode"
            type="button"
            className="stage-banner__cancel"
            onClick={cancelInteractionMode}
          >
            <X size={14} />
            <span>Batal</span>
          </button>
        </div>
      )}

      {/* X-Ray Active Indicator Chip (when not in Place Mode) */}
      {!interactiveSurface && xrayMode && (
        <div className="xray-indicator" role="status">
          <ScanEye size={14} />
          <span>Mode X-Ray Aktif · Menampilkan aset di dalam laci, bawah meja & lemari</span>
          <button type="button" onClick={toggleXrayMode} aria-label="Matikan mode X-Ray">
            <X size={13} />
          </button>
        </div>
      )}

      {/* Bottom-Left Status Legend & Room Model Indicator */}
      <div className="stage-legend">
        <div className="stage-legend__items">
          {STATUS_LIST.map((st) => (
            <div key={st} className="legend-chip">
              <span
                className="legend-chip__dot"
                style={{ backgroundColor: STATUS_META[st].color }}
              />
              <span>{STATUS_META[st].label}</span>
            </div>
          ))}
        </div>
        {glbAvailable && activeRoom.template === 'main_office' && (
          <button
            id="btn-toggle-room-model"
            type="button"
            className="legend-model-btn"
            onClick={() =>
              setRoomModelMode(roomModelMode === 'procedural' ? 'glb' : 'procedural')
            }
            title="Ganti sumber model 3D ruangan"
          >
            <Box size={13} />
            <span>{roomModelMode === 'procedural' ? 'Ruang Prosedural' : 'Model office.glb'}</span>
          </button>
        )}
      </div>

      {/* Bottom-Right Camera Preset Bar + X-Ray + Label + Reset View */}
      <div className="stage-controls" aria-label="Kontrol Kamera 3D">
        <div className="stage-controls__group">
          {presetKeys.map((key) => (
            <button
              key={key}
              id={`btn-camera-${key}`}
              type="button"
              className="cam-pill"
              onClick={() => setCameraPreset(key)}
            >
              {CAMERA_PRESETS[key].label}
            </button>
          ))}
        </div>
        <div className="stage-controls__divider" />
        <button
          id="btn-toggle-xray"
          type="button"
          className={`cam-action ${xrayMode ? 'is-active' : ''}`}
          onClick={toggleXrayMode}
          title="Mode tembus pandang untuk melihat aset di laci, bawah meja, dan dalam lemari"
        >
          <ScanEye size={14} />
          <span>X-Ray</span>
        </button>
        <button
          id="btn-toggle-labels"
          type="button"
          className={`cam-action ${showAllLabels ? 'is-active' : ''}`}
          onClick={toggleShowAllLabels}
          title="Tampilkan atau sembunyikan semua kode pin"
        >
          {showAllLabels ? <Eye size={14} /> : <EyeOff size={14} />}
          <Tag size={13} />
          <span>Label</span>
        </button>
        <button
          id="btn-reset-view"
          type="button"
          className="cam-action cam-action--primary"
          onClick={resetCameraView}
          title="Kembalikan posisi kamera ke tampilan awal"
        >
          <RotateCcw size={14} />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
}
