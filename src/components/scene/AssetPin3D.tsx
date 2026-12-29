import { memo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useAssetStore } from '../../store/useAssetStore';
import {
  getModelPinOffsetY,
  PLACEMENT_META,
  STATUS_META,
  type AssetItem,
  type Vec3,
} from '../../types/asset';

// Shared module-level GPU geometries & static materials across all pins (zero duplicate buffers)
const PIN_BASE_RING = new THREE.RingGeometry(0.06, 0.11, 20);
const PIN_PULSE_RING = new THREE.RingGeometry(0.1, 0.14, 24);
const PIN_STEM_STD = new THREE.CylinderGeometry(0.014, 0.008, 0.44, 8);
const PIN_STEM_SHORT = new THREE.CylinderGeometry(0.014, 0.008, 0.24, 8);
const PIN_HIT_SPHERE = new THREE.SphereGeometry(0.24, 8, 8);
const PIN_HEAD_SPHERE = new THREE.SphereGeometry(0.125, 16, 16);
const PIN_HEAD_OCTA = new THREE.OctahedronGeometry(0.135, 0);
const PIN_COLLAR = new THREE.TorusGeometry(0.132, 0.016, 8, 20);
const PIN_CONE = new THREE.ConeGeometry(0.06, 0.11, 10);

const PIN_STEM_MAT = new THREE.MeshStandardMaterial({
  color: '#334155',
  metalness: 0.55,
  roughness: 0.3,
});
const PIN_COLLAR_MAT = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  roughness: 0.25,
});
const PIN_HIT_MAT = new THREE.MeshBasicMaterial();

interface AssetPin3DProps {
  asset: AssetItem;
  overridePosition?: Vec3;
  xrayMode?: boolean;
  isSelected: boolean;
  showAllLabels: boolean;
  interactive: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}

export const AssetPin3D = memo(function AssetPin3D({
  asset,
  overridePosition,
  xrayMode = false,
  isSelected,
  showAllLabels,
  interactive,
  onSelect,
  onHover,
}: AssetPin3DProps) {
  const isHovered = useAssetStore((s) => s.hoveredAssetId === asset.id);
  const headGroupRef = useRef<THREE.Group>(null);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const meta = STATUS_META[asset.status];
  const placement = asset.placement ?? 'surface';
  const isHiddenStorage = placement !== 'surface';

  const [x, y, z] = overridePosition ?? asset.position;
  const isShortStem = xrayMode && isHiddenStorage;
  const stemHeight = isShortStem ? 0.24 : 0.44;
  const baseHeadY = isShortStem ? 0.26 : 0.46;
  const pinY =
    overridePosition !== undefined
      ? y + 0.015
      : y + getModelPinOffsetY(asset.model3d) + 0.015;

  useFrame(({ clock }) => {
    const head = headGroupRef.current;
    const pulse = pulseRingRef.current;

    if (head) {
      const targetY = isSelected
        ? baseHeadY + 0.1 + Math.sin(clock.getElapsedTime() * 4.2) * 0.055
        : isHovered
          ? baseHeadY + 0.06
          : baseHeadY;
      const targetScale = isSelected ? 1.28 : isHovered ? 1.15 : 1.0;

      // Skip unnecessary math once resting pin has settled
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
        const scale = 1 + wave * 1.9;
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
  const showCompactLabel = !showDetailedLabel && (showAllLabels || (xrayMode && isHiddenStorage));

  return (
    <group position={[x, pinY, z]}>
      {/* Ground/desk base ring anchor */}
      <mesh geometry={PIN_BASE_RING} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <meshBasicMaterial color={meta.color} transparent opacity={isSelected ? 0.95 : 0.7} />
      </mesh>

      {/* Expanding pulse ring when selected */}
      <mesh
        ref={pulseRingRef}
        geometry={PIN_PULSE_RING}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.008, 0]}
        visible={false}
      >
        <meshBasicMaterial color={meta.color} transparent opacity={0.6} />
      </mesh>

      {/* Slender brushed metallic pin stem */}
      <mesh
        geometry={isShortStem ? PIN_STEM_SHORT : PIN_STEM_STD}
        material={PIN_STEM_MAT}
        position={[0, stemHeight / 2, 0]}
      />

      {/* Pin head group (clickable & animated) */}
      <group
        ref={headGroupRef}
        position={[0, baseHeadY, 0]}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {/* Invisible enlarged hit target for effortless clicking */}
        <mesh geometry={PIN_HIT_SPHERE} material={PIN_HIT_MAT} visible={false} />

        {/* Main color-coded head: diamond octahedron for hidden storage items, sphere for surface */}
        <mesh geometry={isHiddenStorage ? PIN_HEAD_OCTA : PIN_HEAD_SPHERE}>
          <meshStandardMaterial
            color={meta.color}
            emissive={meta.color}
            emissiveIntensity={
              isSelected ? 0.45 : isHovered ? 0.3 : xrayMode && isHiddenStorage ? 0.35 : 0.14
            }
            roughness={0.22}
            metalness={0.08}
          />
        </mesh>

        {/* Crisp white architectural ring collar around head */}
        <mesh geometry={PIN_COLLAR} material={PIN_COLLAR_MAT} rotation={[Math.PI / 2, 0, 0]} />

        {/* Pointer tip cone beneath head */}
        <mesh geometry={PIN_CONE} position={[0, -0.14, 0]} rotation={[Math.PI, 0, 0]}>
          <meshStandardMaterial color={meta.color} roughness={0.3} />
        </mesh>

        {/* Floating HTML label (only mounted when needed to avoid DOM overhead) */}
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
              {isHiddenStorage && (
                <span className="pin-label__placement">
                  {PLACEMENT_META[placement].shortLabel}
                </span>
              )}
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
            <div className={`pin-label pin-label--compact ${isHiddenStorage ? 'is-hidden-tag' : ''}`}>
              <span className="pin-label__dot" style={{ backgroundColor: meta.color }} />
              <span className="pin-label__code">{asset.code}</span>
              {isHiddenStorage && (
                <span className="pin-label__placement-mini">
                  {PLACEMENT_META[placement].shortLabel}
                </span>
              )}
            </div>
          </Html>
        )}
      </group>
    </group>
  );
});
