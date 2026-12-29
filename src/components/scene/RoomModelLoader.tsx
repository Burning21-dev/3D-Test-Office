import { Component, memo, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ProceduralOffice } from './ProceduralOffice';
import { GenericOfficeRoom } from './GenericOfficeRoom';
import { useAssetStore } from '../../store/useAssetStore';
import { applyXrayToObject } from '../../utils/xrayMaterial';
import type { RoomConfig, Vec3 } from '../../types/asset';

const PUBLIC_GLB_URL = '/office.glb';

interface RoomModelLoaderProps {
  activeRoom: RoomConfig;
  xrayMode: boolean;
  interactiveSurface: boolean;
  onSurfaceHover: (point: Vec3 | null) => void;
  onSurfaceClick: (point: Vec3) => void;
}

interface ErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class GlbErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface GlbModelViewProps {
  url: string;
  xrayMode: boolean;
  interactiveSurface: boolean;
  onSurfaceHover: (point: Vec3 | null) => void;
  onSurfaceClick: (point: Vec3) => void;
}

function isObjectTreeVisible(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

function GlbModelView({
  url,
  xrayMode,
  interactiveSurface,
  onSurfaceHover,
  onSurfaceClick,
}: GlbModelViewProps) {
  const { scene } = useGLTF(url);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);

  const normalizedScene = useMemo(() => {
    const cloned = scene.clone(true);
    cloned.traverse((obj) => {
      if (obj.name === 'furniture') {
        obj.userData.xrayTarget = true;
      }
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = obj.name === 'furniture' || obj.parent?.name === 'furniture';
        mesh.receiveShadow = true;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => m.clone());
        } else if (mesh.material) {
          mesh.material = mesh.material.clone();
        }
      }
    });

    // Only auto-recenter arbitrary third-party GLBs; our generated office.glb already uses exact room coordinates
    if (!cloned.getObjectByName('wall_neg_x')) {
      const box = new THREE.Box3().setFromObject(cloned);
      if (!box.isEmpty()) {
        const center = new THREE.Vector3();
        box.getCenter(center);
        cloned.position.set(-center.x, -box.min.y, -center.z);
      }
    }
    return cloned;
  }, [scene]);

  const cutawayWallsRef = useRef<{
    wNegX: THREE.Object3D | null;
    wPosX: THREE.Object3D | null;
    wNegZ: THREE.Object3D | null;
    wPosZ: THREE.Object3D | null;
  }>({ wNegX: null, wPosX: null, wNegZ: null, wPosZ: null });

  useEffect(() => {
    cutawayWallsRef.current = {
      wNegX: normalizedScene.getObjectByName('wall_neg_x') ?? null,
      wPosX: normalizedScene.getObjectByName('wall_pos_x') ?? null,
      wNegZ: normalizedScene.getObjectByName('wall_neg_z') ?? null,
      wPosZ: normalizedScene.getObjectByName('wall_pos_z') ?? null,
    };
  }, [normalizedScene]);

  useEffect(() => {
    applyXrayToObject(normalizedScene, xrayMode);
  }, [normalizedScene, xrayMode]);

  useFrame(({ camera }) => {
    const { wNegX, wPosX, wNegZ, wPosZ } = cutawayWallsRef.current;
    if (wNegX) wNegX.visible = camera.position.x > -4.15;
    if (wPosX) wPosX.visible = camera.position.x < 4.15;
    if (wNegZ) wNegZ.visible = camera.position.z > -5.65;
    if (wPosZ) wPosZ.visible = camera.position.z < 5.65;
  });

  const getVisibleHit = (intersections: THREE.Intersection[]) =>
    intersections.find((item) => isObjectTreeVisible(item.object))?.point ?? null;

  const handlers = interactiveSurface
    ? {
        onPointerDown: (e: ThreeEvent<PointerEvent>) => {
          pointerDownRef.current = { x: e.clientX, y: e.clientY };
        },
        onPointerMove: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          const p = getVisibleHit(e.intersections);
          if (!p) {
            onSurfaceHover(null);
            return;
          }
          onSurfaceHover([
            Number(p.x.toFixed(2)),
            Number(Math.max(0.02, p.y).toFixed(2)),
            Number(p.z.toFixed(2)),
          ]);
        },
        onPointerOut: () => onSurfaceHover(null),
        onClick: (e: ThreeEvent<MouseEvent>) => {
          if (pointerDownRef.current) {
            const dist = Math.hypot(
              e.clientX - pointerDownRef.current.x,
              e.clientY - pointerDownRef.current.y
            );
            if (dist > 6) return;
          }
          e.stopPropagation();
          const p = getVisibleHit(e.intersections);
          if (!p) return;
          onSurfaceClick([
            Number(p.x.toFixed(2)),
            Number(Math.max(0.02, p.y).toFixed(2)),
            Number(p.z.toFixed(2)),
          ]);
        },
      }
    : {};

  return <primitive object={normalizedScene} {...handlers} />;
}

function UploadedRoomGlbView({
  dataUrl,
  fallback,
  interactiveSurface,
  onSurfaceHover,
  onSurfaceClick,
}: {
  dataUrl: string;
  fallback: ReactNode;
  interactiveSurface: boolean;
  onSurfaceHover: (point: Vec3 | null) => void;
  onSurfaceClick: (point: Vec3) => void;
}) {
  const [sceneObj, setSceneObj] = useState<THREE.Group | null>(null);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let active = true;
    const loader = new GLTFLoader();
    loader.load(
      dataUrl,
      (gltf) => {
        if (!active) return;
        const cloned = gltf.scene.clone(true);
        cloned.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });
        const box = new THREE.Box3().setFromObject(cloned);
        if (!box.isEmpty()) {
          const center = new THREE.Vector3();
          box.getCenter(center);
          cloned.position.set(-center.x, -box.min.y, -center.z);
        }
        setSceneObj(cloned);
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

  if (!sceneObj) return <>{fallback}</>;

  const handlers = interactiveSurface
    ? {
        onPointerDown: (e: ThreeEvent<PointerEvent>) => {
          pointerDownRef.current = { x: e.clientX, y: e.clientY };
        },
        onPointerMove: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          onSurfaceHover([
            Number(e.point.x.toFixed(2)),
            Number(Math.max(0.02, e.point.y).toFixed(2)),
            Number(e.point.z.toFixed(2)),
          ]);
        },
        onPointerOut: () => onSurfaceHover(null),
        onClick: (e: ThreeEvent<MouseEvent>) => {
          if (pointerDownRef.current) {
            const dist = Math.hypot(
              e.clientX - pointerDownRef.current.x,
              e.clientY - pointerDownRef.current.y
            );
            if (dist > 6) return;
          }
          e.stopPropagation();
          onSurfaceClick([
            Number(e.point.x.toFixed(2)),
            Number(Math.max(0.02, e.point.y).toFixed(2)),
            Number(e.point.z.toFixed(2)),
          ]);
        },
      }
    : {};

  return <primitive object={sceneObj} {...handlers} />;
}

/**
 * Renders the 3D architecture for the active room:
 * - custom_glb with uploaded .glb data URL -> UploadedRoomGlbView
 * - main_office -> /public/office.glb if valid binary glTF exists, else ProceduralOffice
 * - meeting_room / empty_room -> GenericOfficeRoom sized to room.width x room.length
 */
export const RoomModelLoader = memo(function RoomModelLoader({
  activeRoom,
  xrayMode,
  interactiveSurface,
  onSurfaceHover,
  onSurfaceClick,
}: RoomModelLoaderProps) {
  const glbAvailable = useAssetStore((s) => s.glbAvailable);
  const roomModelMode = useAssetStore((s) => s.roomModelMode);
  const setGlbAvailable = useAssetStore((s) => s.setGlbAvailable);

  useEffect(() => {
    let cancelled = false;

    async function probeGlb() {
      try {
        const res = await fetch(PUBLIC_GLB_URL, {
          method: 'GET',
          headers: { Range: 'bytes=0-15' },
        });
        if (!res.ok) {
          if (!cancelled) setGlbAvailable(false);
          return;
        }
        const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
        if (contentType.includes('text/html')) {
          if (!cancelled) setGlbAvailable(false);
          return;
        }
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const isValidGlb =
          bytes.length >= 4 &&
          bytes[0] === 0x67 &&
          bytes[1] === 0x6c &&
          bytes[2] === 0x54 &&
          bytes[3] === 0x46;

        if (!cancelled) {
          setGlbAvailable(isValidGlb);
        }
      } catch {
        if (!cancelled) setGlbAvailable(false);
      }
    }

    void probeGlb();
    return () => {
      cancelled = true;
    };
  }, [setGlbAvailable]);

  const genericFallback = (
    <GenericOfficeRoom
      room={activeRoom}
      xrayMode={xrayMode}
      interactiveSurface={interactiveSurface}
      onSurfaceHover={onSurfaceHover}
      onSurfaceClick={onSurfaceClick}
    />
  );

  if (activeRoom.template === 'custom_glb' && activeRoom.glbDataUrl) {
    return (
      <UploadedRoomGlbView
        dataUrl={activeRoom.glbDataUrl}
        fallback={genericFallback}
        interactiveSurface={interactiveSurface}
        onSurfaceHover={onSurfaceHover}
        onSurfaceClick={onSurfaceClick}
      />
    );
  }

  if (activeRoom.template !== 'main_office') {
    return genericFallback;
  }

  const proceduralMainFallback = (
    <ProceduralOffice
      xrayMode={xrayMode}
      interactiveSurface={interactiveSurface}
      onSurfaceHover={onSurfaceHover}
      onSurfaceClick={onSurfaceClick}
    />
  );

  const shouldRenderPublicGlb =
    glbAvailable && (roomModelMode === 'auto' || roomModelMode === 'glb');

  if (!shouldRenderPublicGlb) {
    return proceduralMainFallback;
  }

  return (
    <GlbErrorBoundary fallback={proceduralMainFallback}>
      <Suspense fallback={proceduralMainFallback}>
        <GlbModelView
          url={PUBLIC_GLB_URL}
          xrayMode={xrayMode}
          interactiveSurface={interactiveSurface}
          onSurfaceHover={onSurfaceHover}
          onSurfaceClick={onSurfaceClick}
        />
      </Suspense>
    </GlbErrorBoundary>
  );
});
