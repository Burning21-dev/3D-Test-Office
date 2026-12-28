import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AssetModel3D, Builtin3DShape } from '../../types/asset';
import { applyXrayToObject } from '../../utils/xrayMaterial';

interface AssetModel3DMeshProps {
  model3d: AssetModel3D;
  position: [number, number, number];
  isSelected: boolean;
  xrayMode: boolean;
  interactive: boolean;
  onSelect: () => void;
  onHover: (hovered: boolean) => void;
}

function CustomGlbObject({ dataUrl }: { dataUrl: string }) {
  const [sceneObj, setSceneObj] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let active = true;
    const loader = new GLTFLoader();

    loader.load(
      dataUrl,
      (gltf) => {
        if (!active) return;
        const root = gltf.scene.clone(true);
        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        // Normalize model so it sits cleanly on y = 0 and fits ~0.9m footprint
        const box = new THREE.Box3().setFromObject(root);
        if (!box.isEmpty()) {
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          const maxDim = Math.max(size.x, size.y, size.z, 0.01);
          const normScale = maxDim > 2.2 || maxDim < 0.2 ? 0.95 / maxDim : 1;
          root.scale.setScalar(normScale);

          const scaledBox = new THREE.Box3().setFromObject(root);
          const scaledCenter = new THREE.Vector3();
          scaledBox.getCenter(scaledCenter);
          root.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
        }

        setSceneObj(root);
      },
      undefined,
      () => {
        if (active) setSceneObj(null);
      }
    );

    return () => {
      active = false;
    };
  }, [dataUrl]);

  if (!sceneObj) {
    // Lightweight placeholder cube while custom GLB parses
    return (
      <mesh position={[0, 0.35, 0]} castShadow>
        <boxGeometry args={[0.55, 0.7, 0.55]} />
        <meshStandardMaterial color="#94a3b8" wireframe />
      </mesh>
    );
  }

  return <primitive object={sceneObj} />;
}

function BuiltinShapeMesh({ shape }: { shape: Builtin3DShape }) {
  switch (shape) {
    case 'desk':
      return (
        <group>
          <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.28, 0.045, 0.68]} />
            <meshStandardMaterial color="#5c3622" roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.766, 0.02]} receiveShadow>
            <boxGeometry args={[1.14, 0.008, 0.54]} />
            <meshStandardMaterial color="#1e6f46" roughness={0.65} />
          </mesh>
          <mesh position={[-0.6, 0.37, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.05, 0.74, 0.62]} />
            <meshStandardMaterial color="#4b2a19" roughness={0.55} />
          </mesh>
          <mesh position={[0.42, 0.35, 0.02]} castShadow receiveShadow>
            <boxGeometry args={[0.36, 0.7, 0.58]} />
            <meshStandardMaterial color="#522f1d" roughness={0.55} />
          </mesh>
        </group>
      );

    case 'chair':
      return (
        <group>
          <mesh position={[0, 0.05, 0]} castShadow>
            <cylinderGeometry args={[0.26, 0.28, 0.04, 5]} />
            <meshStandardMaterial color="#1f2329" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.028, 0.028, 0.36, 8]} />
            <meshStandardMaterial color="#2c313a" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.46, 0.07, 0.45]} />
            <meshStandardMaterial color="#23262d" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.72, -0.2]} castShadow>
            <boxGeometry args={[0.44, 0.48, 0.06]} />
            <meshStandardMaterial color="#1e2127" roughness={0.75} />
          </mesh>
        </group>
      );

    case 'pc':
      return (
        <group>
          {/* Monitor stand */}
          <mesh position={[0, 0.01, 0]}>
            <boxGeometry args={[0.22, 0.018, 0.16]} />
            <meshStandardMaterial color="#1e2228" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.11, -0.02]}>
            <boxGeometry args={[0.06, 0.18, 0.05]} />
            <meshStandardMaterial color="#1e2228" roughness={0.4} />
          </mesh>
          {/* Display */}
          <mesh position={[0, 0.29, -0.01]} castShadow>
            <boxGeometry args={[0.54, 0.34, 0.028]} />
            <meshStandardMaterial color="#191c22" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.29, 0.006]}>
            <planeGeometry args={[0.5, 0.3]} />
            <meshStandardMaterial color="#2a405c" emissive="#1d3557" emissiveIntensity={0.32} />
          </mesh>
          {/* Keyboard */}
          <mesh position={[0, 0.01, 0.2]}>
            <boxGeometry args={[0.38, 0.016, 0.12]} />
            <meshStandardMaterial color="#22262d" roughness={0.6} />
          </mesh>
        </group>
      );

    case 'laptop':
      return (
        <group>
          <mesh position={[0, 0.012, 0.04]} castShadow>
            <boxGeometry args={[0.36, 0.018, 0.24]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.45} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.13, -0.09]} rotation={[-0.22, 0, 0]} castShadow>
            <boxGeometry args={[0.36, 0.23, 0.014]} />
            <meshStandardMaterial color="#262b33" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.13, -0.082]} rotation={[-0.22, 0, 0]}>
            <planeGeometry args={[0.33, 0.2]} />
            <meshStandardMaterial color="#314968" emissive="#254063" emissiveIntensity={0.28} />
          </mesh>
        </group>
      );

    case 'printer':
      return (
        <group>
          <mesh position={[0, 0.095, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.42, 0.19, 0.34]} />
            <meshStandardMaterial color="#1f242d" roughness={0.42} />
          </mesh>
          <mesh position={[0, 0.23, -0.11]} rotation={[-0.18, 0, 0]}>
            <boxGeometry args={[0.22, 0.16, 0.01]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.06, 0.19]}>
            <boxGeometry args={[0.28, 0.02, 0.12]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
        </group>
      );

    case 'cabinet':
      return (
        <group>
          <mesh position={[0, 0.67, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.52, 1.34, 0.6]} />
            <meshStandardMaterial color="#757d86" metalness={0.28} roughness={0.45} />
          </mesh>
          {[0.22, 0.52, 0.82, 1.12].map((dy) => (
            <mesh key={dy} position={[0, dy, 0.305]}>
              <boxGeometry args={[0.44, 0.24, 0.015]} />
              <meshStandardMaterial color="#646c75" metalness={0.35} roughness={0.4} />
            </mesh>
          ))}
        </group>
      );

    case 'fridge':
      return (
        <group>
          <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.62, 1.48, 0.62]} />
            <meshStandardMaterial color="#adb4bd" metalness={0.45} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.98, 0.315]}>
            <boxGeometry args={[0.6, 0.018, 0.01]} />
            <meshStandardMaterial color="#64748b" />
          </mesh>
        </group>
      );

    case 'dispenser':
      return (
        <group>
          <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.38, 1.0, 0.38]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.68, 0.195]}>
            <boxGeometry args={[0.26, 0.22, 0.02]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
        </group>
      );

    case 'ac':
      return (
        <group>
          <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.1, 0.3, 0.24]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.06, 0.125]}>
            <boxGeometry args={[0.94, 0.045, 0.01]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
        </group>
      );

    default:
      return null;
  }
}

export function AssetModel3DMesh({
  model3d,
  position,
  isSelected,
  xrayMode,
  interactive,
  onSelect,
  onHover,
}: AssetModel3DMeshProps) {
  const rootRef = useRef<THREE.Group>(null);

  useEffect(() => {
    applyXrayToObject(rootRef.current, xrayMode);
  }, [xrayMode, model3d.shape, model3d.glbDataUrl]);

  if (model3d.shape === 'none') return null;

  const rotRad = ((model3d.rotationY ?? 0) * Math.PI) / 180;
  const scale = model3d.scale ?? 1;

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    onSelect();
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    onHover(true);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    onHover(false);
    document.body.style.cursor = 'auto';
  };

  return (
    <group
      ref={rootRef}
      position={position}
      rotation={[0, rotRad, 0]}
      scale={[scale, scale, scale]}
      userData={{ xrayTarget: true }}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {model3d.shape === 'custom_glb' && model3d.glbDataUrl ? (
        <CustomGlbObject dataUrl={model3d.glbDataUrl} />
      ) : (
        <BuiltinShapeMesh shape={model3d.shape} />
      )}

      {/* Subtle architectural selection ring on base */}
      {isSelected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
          <ringGeometry args={[0.42, 0.48, 32]} />
          <meshBasicMaterial color="#0f766e" transparent opacity={0.85} />
        </mesh>
      )}
    </group>
  );
}
