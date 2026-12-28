import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { getModelPinOffsetY, STATUS_META, type AssetItem } from '../../types/asset';

interface AssetPin3DProps {
  asset: AssetItem;
  isSelected: boolean;
  isHovered: boolean;
  showAllLabels: boolean;
  interactive: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}

export function AssetPin3D({
  asset,
  isSelected,
  isHovered,
  showAllLabels,
  interactive,
  onSelect,
  onHover,
}: AssetPin3DProps) {
  const headGroupRef = useRef<THREE.Group>(null);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const meta = STATUS_META[asset.status];

  const [x, y, z] = asset.position;
  const pinY = y + getModelPinOffsetY(asset.model3d) + 0.015;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (headGroupRef.current) {
      const targetY = isSelected ? 0.56 + Math.sin(t * 4.2) * 0.055 : isHovered ? 0.52 : 0.46;
      headGroupRef.current.position.y = THREE.MathUtils.lerp(
        headGroupRef.current.position.y,
        targetY,
        0.16
      );
      const targetScale = isSelected ? 1.28 : isHovered ? 1.15 : 1.0;
      headGroupRef.current.scale.setScalar(
        THREE.MathUtils.lerp(headGroupRef.current.scale.x, targetScale, 0.16)
      );
    }

    if (pulseRingRef.current) {
      if (isSelected) {
        const wave = (t * 1.4) % 1;
        const scale = 1 + wave * 1.9;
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
    onSelect(asset.id);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    onHover(asset.id);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    onHover(null);
    document.body.style.cursor = 'auto';
  };

  const showDetailedLabel = isSelected || isHovered;
  const showCompactLabel = !showDetailedLabel && showAllLabels;

  return (
    <group position={[x, pinY, z]}>
      {/* Ground/desk base ring anchor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <ringGeometry args={[0.06, 0.11, 24]} />
        <meshBasicMaterial color={meta.color} transparent opacity={isSelected ? 0.95 : 0.7} />
      </mesh>

      {/* Expanding pulse ring when selected */}
      <mesh ref={pulseRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]} visible={false}>
        <ringGeometry args={[0.1, 0.14, 32]} />
        <meshBasicMaterial color={meta.color} transparent opacity={0.6} />
      </mesh>

      {/* Slender brushed metallic pin stem */}
      <mesh position={[0, 0.22, 0]} castShadow>
        <cylinderGeometry args={[0.014, 0.008, 0.44, 10]} />
        <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.3} />
      </mesh>

      {/* Pin head group (clickable & animated) */}
      <group
        ref={headGroupRef}
        position={[0, 0.46, 0]}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {/* Invisible enlarged hit target for effortless clicking */}
        <mesh visible={false}>
          <sphereGeometry args={[0.24, 12, 12]} />
          <meshBasicMaterial />
        </mesh>

        {/* Main color-coded sphere head */}
        <mesh castShadow>
          <sphereGeometry args={[0.125, 24, 24]} />
          <meshStandardMaterial
            color={meta.color}
            emissive={meta.color}
            emissiveIntensity={isSelected ? 0.45 : isHovered ? 0.3 : 0.14}
            roughness={0.22}
            metalness={0.08}
          />
        </mesh>

        {/* Crisp white architectural ring collar around head */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.132, 0.016, 12, 28]} />
          <meshStandardMaterial color="#ffffff" roughness={0.25} />
        </mesh>

        {/* Pointer tip cone beneath head */}
        <mesh position={[0, -0.14, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.06, 0.11, 14]} />
          <meshStandardMaterial color={meta.color} roughness={0.3} />
        </mesh>

        {/* Floating HTML label (fixed crisp screen size, stays beneath UI drawers) */}
        {showDetailedLabel && (
          <Html
            position={[0, 0.28, 0]}
            center
            zIndexRange={[10, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <div className={`pin-label pin-label--detailed ${isSelected ? 'is-selected' : ''}`}>
              <span className="pin-label__dot" style={{ backgroundColor: meta.color }} />
              <span className="pin-label__code">{asset.code}</span>
              <span className="pin-label__name">{asset.name}</span>
            </div>
          </Html>
        )}

        {showCompactLabel && (
          <Html
            position={[0, 0.24, 0]}
            center
            zIndexRange={[5, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <div className="pin-label pin-label--compact">
              <span className="pin-label__dot" style={{ backgroundColor: meta.color }} />
              <span className="pin-label__code">{asset.code}</span>
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}
