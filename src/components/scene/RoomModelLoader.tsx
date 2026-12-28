import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { ProceduralOffice } from './ProceduralOffice';
import { useAssetStore } from '../../store/useAssetStore';
import type { Vec3 } from '../../types/asset';

const GLB_URL = '/office.glb';

interface RoomModelLoaderProps {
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
  interactiveSurface: boolean;
  onSurfaceHover: (point: Vec3 | null) => void;
  onSurfaceClick: (point: Vec3) => void;
}

function GlbModelView({
  url,
  interactiveSurface,
  onSurfaceHover,
  onSurfaceClick,
}: GlbModelViewProps) {
  const { scene } = useGLTF(url);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);

  const normalizedScene = useMemo(() => {
    const cloned = scene.clone(true);
    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    // Center X/Z and place floor cleanly at y = 0
    const box = new THREE.Box3().setFromObject(cloned);
    if (!box.isEmpty()) {
      const center = new THREE.Vector3();
      box.getCenter(center);
      cloned.position.set(-center.x, -box.min.y, -center.z);
    }
    return cloned;
  }, [scene]);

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

  return <primitive object={normalizedScene} {...handlers} />;
}

/**
 * Checks whether /public/office.glb actually exists as a valid binary glTF file
 * (ignoring Vite dev server's HTML SPA fallback). Falls back seamlessly to ProceduralOffice.
 */
export function RoomModelLoader({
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
        const res = await fetch(GLB_URL, { method: 'GET', headers: { Range: 'bytes=0-15' } });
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
        // Binary glTF magic header: 0x67 0x6C 0x54 0x46 ("glTF")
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

  const shouldRenderGlb =
    glbAvailable && (roomModelMode === 'auto' || roomModelMode === 'glb');

  const proceduralFallback = (
    <ProceduralOffice
      interactiveSurface={interactiveSurface}
      onSurfaceHover={onSurfaceHover}
      onSurfaceClick={onSurfaceClick}
    />
  );

  if (!shouldRenderGlb) {
    return proceduralFallback;
  }

  return (
    <GlbErrorBoundary fallback={proceduralFallback}>
      <Suspense fallback={proceduralFallback}>
        <GlbModelView
          url={GLB_URL}
          interactiveSurface={interactiveSurface}
          onSurfaceHover={onSurfaceHover}
          onSurfaceClick={onSurfaceClick}
        />
      </Suspense>
    </GlbErrorBoundary>
  );
}
