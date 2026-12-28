import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { STATUS_META } from '../../types/asset';
import type { PinCluster } from '../../utils/pinClustering';

interface AssetClusterPin3DProps {
  cluster: PinCluster;
  isSelected: boolean;
  isHovered: boolean;
  interactive: boolean;
  onSelectCluster: (primaryId: string) => void;
  onHoverCluster: (primaryId: string | null) => void;
}

export function AssetClusterPin3D({
  cluster,
  isSelected,
  isHovered,
  interactive,
  onSelectCluster,
  onHoverCluster,
}: AssetClusterPin3DProps) {
  const headGroupRef = useRef<THREE.Group>(null);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const meta = STATUS_META[cluster.worstStatus];
  const [x, y, z] = cluster.anchorPosition;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (headGroupRef.current) {
      const targetY = isSelected ? 0.62 + Math.sin(t * 4.2) * 0.055 : isHovered ? 0.58 : 0.52;
      headGroupRef.current.position.y = THREE.MathUtils.lerp(
        headGroupRef.current.position.y,
        targetY,
        0.16
      );
      const targetScale = isSelected ? 1.22 : isHovered ? 1.12 : 1.0;
      headGroupRef.current.scale.setScalar(
        THREE.MathUtils.lerp(headGroupRef.current.scale.x, targetScale, 0.16)
      );
    }

    if (pulseRingRef.current) {
      if (isSelected) {
        const wave = (t * 1.4) % 1;
        const scale = 1 + wave * 2.1;
        pulseRingRef.current.scale.set(scale, scale, 1);
        const mat = pulseRingRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - wave) * 0.65;
        pulseRingRef.current.visible = true;
      } else {
        pulseRingRef.current.visible = false;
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

  const hiddenCount = cluster.items.filter((a) => (a.placement ?? 'surface') !== 'surface').length;

  return (
    <group position={[x, y + 0.02, z]}>
      {/* Double concentric base ring signifying a multi-asset container/cluster */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <ringGeometry args={[0.07, 0.13, 28]} />
        <meshBasicMaterial color={meta.color} transparent opacity={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
        <ringGeometry args={[0.16, 0.19, 28]} />
        <meshBasicMaterial color={meta.color} transparent opacity={0.45} />
      </mesh>

      {/* Expanding pulse ring when selected */}
      <mesh
        ref={pulseRingRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.008, 0]}
        visible={false}
      >
        <ringGeometry args={[0.12, 0.16, 32]} />
        <meshBasicMaterial color={meta.color} transparent opacity={0.6} />
      </mesh>

      {/* Pin stem */}
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.016, 0.01, 0.5, 10]} />
        <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.3} />
      </mesh>

      {/* Cluster orb head */}
      <group
        ref={headGroupRef}
        position={[0, 0.52, 0]}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {/* Invisible enlarged hit target */}
        <mesh visible={false}>
          <sphereGeometry args={[0.28, 12, 12]} />
          <meshBasicMaterial />
        </mesh>

        <mesh castShadow>
          <sphereGeometry args={[0.145, 24, 24]} />
          <meshStandardMaterial
            color={meta.color}
            emissive={meta.color}
            emissiveIntensity={isSelected ? 0.45 : isHovered ? 0.3 : 0.16}
            roughness={0.22}
            metalness={0.08}
          />
        </mesh>

        {/* Crisp white architectural ring collar */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.155, 0.02, 12, 28]} />
          <meshStandardMaterial color="#ffffff" roughness={0.25} />
        </mesh>

        {/* Pointer tip cone */}
        <mesh position={[0, -0.16, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.07, 0.12, 14]} />
          <meshStandardMaterial color={meta.color} roughness={0.3} />
        </mesh>

        {/* Always-visible numeric cluster badge (expands on hover/selection) */}
        <Html
          position={[0, 0.28, 0]}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none' }}
        >
          {isSelected || isHovered ? (
            <div className={`pin-label pin-label--detailed ${isSelected ? 'is-selected' : ''}`}>
              <span
                className="pin-cluster-count"
                style={{ backgroundColor: meta.color }}
              >
                {cluster.items.length}
              </span>
              <span className="pin-label__name">{cluster.primaryAsset.name}</span>
              <span className="pin-cluster-sub">
                {hiddenCount > 0 ? `(${hiddenCount} tersimpan)` : `+${cluster.items.length - 1}`}
              </span>
            </div>
          ) : (
            <div className="pin-cluster-pill" style={{ borderColor: meta.color }}>
              <span
                className="pin-cluster-count"
                style={{ backgroundColor: meta.color }}
              >
                {cluster.items.length}
              </span>
              <span className="pin-cluster-pill__label">isi</span>
            </div>
          )}
        </Html>
      </group>
    </group>
  );
}
