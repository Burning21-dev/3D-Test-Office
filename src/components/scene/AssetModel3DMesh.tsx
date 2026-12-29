import { memo, useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  getGlbPathForShape,
  type AssetModel3D,
  type Builtin3DShape,
} from '../../types/asset';
import { applyXrayToObject } from '../../utils/xrayMaterial';

interface AssetModel3DMeshProps {
  assetId: string;
  model3d: AssetModel3D;
  position: [number, number, number];
  isSelected: boolean;
  xrayMode: boolean;
  interactive: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}

// Cache loaded GLB template scenes in memory so multiple instances of the same .glb load instantly
const glbSceneCache = new Map<string, Promise<THREE.Group>>();

function cloneWithUniqueMaterials(source: THREE.Group): THREE.Group {
  const cloned = source.clone(true);
  cloned.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => m.clone());
      } else if (mesh.material) {
        mesh.material = mesh.material.clone();
      }
    }
  });
  return cloned;
}

function loadGlbScene(
  url: string,
  normalizeSize: boolean,
  fitTargetSize?: number
): Promise<THREE.Group> {
  const cacheKey = `${url}|${normalizeSize ? 'norm' : 'raw'}|${fitTargetSize ?? ''}`;
  const existing = glbSceneCache.get(cacheKey);
  if (existing) return existing;

  const promise = new Promise<THREE.Group>((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.load(
      url,
      (gltf) => {
        const root = gltf.scene.clone(true);
        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        if (fitTargetSize || normalizeSize) {
          const box = new THREE.Box3().setFromObject(root);
          if (!box.isEmpty()) {
            const size = new THREE.Vector3();
            box.getSize(size);
            const maxDim = Math.max(size.x, size.y, size.z, 0.01);
            const normScale = fitTargetSize
              ? fitTargetSize / maxDim
              : maxDim > 2.2 || maxDim < 0.2
                ? 0.95 / maxDim
                : 1;
            root.scale.setScalar(normScale);

            const scaledBox = new THREE.Box3().setFromObject(root);
            const scaledCenter = new THREE.Vector3();
            scaledBox.getCenter(scaledCenter);
            root.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
          }
        }
        resolve(root);
      },
      undefined,
      (err) => {
        glbSceneCache.delete(cacheKey);
        reject(err);
      }
    );
  });

  glbSceneCache.set(cacheKey, promise);
  return promise;
}

export function LoadedGlbAsset({
  url,
  normalizeSize = false,
  fitTargetSize,
  onReady,
}: {
  url: string;
  normalizeSize?: boolean;
  fitTargetSize?: number;
  onReady?: () => void;
}) {
  const [sceneObj, setSceneObj] = useState<THREE.Group | null>(null);
  const onReadyRef = useRef(onReady);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    let active = true;
    let instance: THREE.Group | null = null;

    loadGlbScene(url, normalizeSize, fitTargetSize)
      .then((template) => {
        if (!active) return;
        instance = cloneWithUniqueMaterials(template);
        setSceneObj(instance);
        onReadyRef.current?.();
      })
      .catch(() => {
        if (active) setSceneObj(null);
      });

    return () => {
      active = false;
      if (instance) {
        instance.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mat = (obj as THREE.Mesh).material;
            if (Array.isArray(mat)) {
              mat.forEach((m) => m.dispose());
            } else if (mat) {
              mat.dispose();
            }
          }
        });
      }
    };
  }, [url, normalizeSize, fitTargetSize]);

  if (!sceneObj) {
    return (
      <mesh position={[0, 0.25, 0]}>
        <boxGeometry args={[0.35, 0.5, 0.35]} />
        <meshStandardMaterial color="#94a3b8" wireframe />
      </mesh>
    );
  }

  return <primitive object={sceneObj} />;
}

function ProceduralShapeFallback({ shape }: { shape: Builtin3DShape }) {
  switch (shape) {
    case 'pc':
      return (
        <group>
          <mesh position={[0, 0.01, 0]}>
            <boxGeometry args={[0.22, 0.018, 0.16]} />
            <meshStandardMaterial color="#1e2228" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.11, -0.02]}>
            <boxGeometry args={[0.06, 0.18, 0.05]} />
            <meshStandardMaterial color="#1e2228" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.29, -0.01]} castShadow>
            <boxGeometry args={[0.54, 0.34, 0.028]} />
            <meshStandardMaterial color="#191c22" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.29, 0.006]}>
            <planeGeometry args={[0.5, 0.3]} />
            <meshStandardMaterial color="#2a405c" emissive="#1d3557" emissiveIntensity={0.32} />
          </mesh>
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

export const AssetModel3DMesh = memo(function AssetModel3DMesh({
  assetId,
  model3d,
  position,
  isSelected,
  xrayMode,
  interactive,
  onSelect,
  onHover,
}: AssetModel3DMeshProps) {
  const rootRef = useRef<THREE.Group>(null);
  const [glbReadyTick, setGlbReadyTick] = useState(0);

  const handleGlbReady = useCallback(() => {
    setGlbReadyTick((v) => v + 1);
  }, []);

  useEffect(() => {
    applyXrayToObject(rootRef.current, xrayMode);
  }, [xrayMode, model3d.shape, model3d.glbDataUrl, glbReadyTick]);

  if (model3d.shape === 'none') return null;

  const builtinGlbPath = getGlbPathForShape(model3d.shape);
  const rotRad = ((model3d.rotationY ?? 0) * Math.PI) / 180;
  const scale = model3d.scale ?? 1;

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    onSelect(assetId);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    onHover(assetId);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    onHover(null);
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
        <LoadedGlbAsset
          url={model3d.glbDataUrl}
          normalizeSize
          onReady={handleGlbReady}
        />
      ) : builtinGlbPath ? (
        <LoadedGlbAsset
          url={builtinGlbPath}
          normalizeSize={false}
          onReady={handleGlbReady}
        />
      ) : (
        <ProceduralShapeFallback shape={model3d.shape} />
      )}

      {isSelected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
          <ringGeometry args={[0.36, 0.42, 32]} />
          <meshBasicMaterial color="#0f766e" transparent opacity={0.85} />
        </mesh>
      )}
    </group>
  );
});
