import { memo, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useAssetStore } from '../../store/useAssetStore';
import { STATUS_META } from '../../types/asset';
import type { PinCluster } from '../../utils/pinClustering';

// Shared module-level GPU geometries & static materials across all cluster pins
const CLUSTER_RING_INNER = new THREE.RingGeometry(0.07, 0.13, 20);
const CLUSTER_RING_OUTER = new THREE.RingGeometry(0.16, 0.19, 20);
const CLUSTER_PULSE_RING = new THREE.RingGeometry(0.12, 0.16, 24);
const CLUSTER_STEM = new THREE.CylinderGeometry(0.016, 0.01, 0.5, 8);
const CLUSTER_HIT_SPHERE = new THREE.SphereGeometry(0.28, 8, 8);
const CLUSTER_HEAD_SPHERE = new THREE.SphereGeometry(0.145, 16, 16);
const CLUSTER_COLLAR = new THREE.TorusGeometry(0.155, 0.02, 8, 20);
const CLUSTER_CONE = new THREE.ConeGeometry(0.07, 0.12, 10);

const CLUSTER_STEM_MAT = new THREE.MeshStandardMaterial({
  color: '#1e293b',
  metalness: 0.55,
  roughness: 0.3,
});
const CLUSTER_COLLAR_MAT = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  roughness: 0.25,
});
const CLUSTER_HIT_MAT = new THREE.MeshBasicMaterial();

interface AssetClusterPin3DProps {
  cluster: PinCluster;
  isSelected: boolean;
  interactive: boolean;
  onSelectCluster: (primaryId: string) => void;
  onHoverCluster: (primaryId: string | null) => void;
}

export const AssetClusterPin3D = memo(function AssetClusterPin3D({
  cluster,
  isSelected,
  interactive,
  onSelectCluster,
  onHoverCluster,
}: AssetClusterPin3DProps) {
  const itemIds = useMemo(() => new Set(cluster.items.map((i) => i.id)), [cluster.items]);
  const isHovered = useAssetStore((s) => s.hoveredAssetId !== null && itemIds.has(s.hoveredAssetId));

  const headGroupRef = useRef<THREE.Group>(null);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const meta = STATUS_META[cluster.worstStatus];
  const [x, y, z] = cluster.anchorPosition;

  useFrame(({ clock }) => {
    const head = headGroupRef.current;
    const pulse = pulseRingRef.current;

    if (head) {
      const targetY = isSelected
        ? 0.62 + Math.sin(clock.getElapsedTime() * 4.2) * 0.055
        : isHovered
          ? 0.58
          : 0.52;
      const targetScale = isSelected ? 1.22 : isHovered ? 1.12 : 1.0;

      if (
        isSelected ||
        isHovered ||
        Math.abs(head.position.y - targetY) > 0.001 ||
        Math.abs(head.scale.x - targetScale) > 0.001
      ) {
        head.position.y = THREE.MathUtils.lerp(head.position.y, targetY, 0.16);
        head.scale.setScalar(THREE.MathUtils.lerp(head.scale.x, targetScale, 0.16));
      }
    }

    if (pulse) {
      if (isSelected) {
        const wave = (clock.getElapsedTime() * 1.4) % 1;
        const scale = 1 + wave * 2.1;
        pulse.scale.set(scale, scale, 1);
        const mat = pulse.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - wave) * 0.65;
        pulse.visible = true;
      } else if (pulse.visible) {
        pulse.visible = false;
      }
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    onSelectCluster(cluster.primaryAsset.id);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    onHoverCluster(cluster.primaryAsset.id);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    onHoverCluster(null);
    document.body.style.cursor = 'auto';
  };

  const hiddenCount = useMemo(
    () => cluster.items.filter((a) => (a.placement ?? 'surface') !== 'surface').length,
    [cluster.items]
  );

  return (
    <group position={[x, y + 0.02, z]}>
      {/* Double concentric base ring signifying a multi-asset container/cluster */}
      <mesh geometry={CLUSTER_RING_INNER} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <meshBasicMaterial color={meta.color} transparent opacity={0.85} />
      </mesh>
      <mesh geometry={CLUSTER_RING_OUTER} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
        <meshBasicMaterial color={meta.color} transparent opacity={0.45} />
      </mesh>

      {/* Expanding pulse ring when selected */}
      <mesh
        ref={pulseRingRef}
        geometry={CLUSTER_PULSE_RING}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.008, 0]}
        visible={false}
      >
        <meshBasicMaterial color={meta.color} transparent opacity={0.6} />
      </mesh>

      {/* Pin stem */}
      <mesh geometry={CLUSTER_STEM} material={CLUSTER_STEM_MAT} position={[0, 0.25, 0]} />

      {/* Cluster orb head */}
      <group
        ref={headGroupRef}
        position={[0, 0.52, 0]}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {/* Invisible enlarged hit target */}
        <mesh geometry={CLUSTER_HIT_SPHERE} material={CLUSTER_HIT_MAT} visible={false} />

        <mesh geometry={CLUSTER_HEAD_SPHERE}>
          <meshStandardMaterial
            color={meta.color}
            emissive={meta.color}
            emissiveIntensity={isSelected ? 0.45 : isHovered ? 0.3 : 0.16}
            roughness={0.22}
            metalness={0.08}
          />
        </mesh>

        {/* Crisp white architectural ring collar */}
        <mesh
          geometry={CLUSTER_COLLAR}
          material={CLUSTER_COLLAR_MAT}
          rotation={[Math.PI / 2, 0, 0]}
        />

        {/* Pointer tip cone */}
        <mesh geometry={CLUSTER_CONE} position={[0, -0.16, 0]} rotation={[Math.PI, 0, 0]}>
          <meshStandardMaterial color={meta.color} roughness={0.3} />
        </mesh>

        {/* Numeric cluster badge (expands on hover/selection) */}
        <Html
          position={[0, 0.28, 0]}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none' }}
        >
          {isSelected || isHovered ? (
            <div className={`pin-label pin-label--detailed ${isSelected ? 'is-selected' : ''}`}>
              <span className="pin-cluster-count" style={{ backgroundColor: meta.color }}>
                {cluster.items.length}
              </span>
              <span className="pin-label__name">{cluster.primaryAsset.name}</span>
              <span className="pin-cluster-sub">
                {hiddenCount > 0 ? `(${hiddenCount} tersimpan)` : `+${cluster.items.length - 1}`}
              </span>
            </div>
          ) : (
            <div className="pin-cluster-pill" style={{ borderColor: meta.color }}>
              <span className="pin-cluster-count" style={{ backgroundColor: meta.color }}>
                {cluster.items.length}
              </span>
              <span className="pin-cluster-pill__label">isi</span>
            </div>
          )}
        </Html>
      </group>
    </group>
  );
});
