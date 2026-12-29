import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type { Vec3 } from '../../types/asset';
import { applyXrayToObject } from '../../utils/xrayMaterial';

interface ProceduralOfficeProps {
  xrayMode: boolean;
  interactiveSurface: boolean;
  onSurfaceHover: (point: Vec3 | null) => void;
  onSurfaceClick: (point: Vec3) => void;
}

const ROOM_W = 8.0; // X: -4.0 to +4.0
const ROOM_L = 11.0; // Z: -5.5 to +5.5
const WALL_H = 3.0;
const WALL_T = 0.14;

/** Creates a subtle architectural ceramic tile floor texture in memory (zero external assets). */
function createTileFloorTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f3f4f6';
    ctx.fillRect(0, 0, size, size);

    // Subtle tile tone variations
    const step = size / 4;
    for (let gx = 0; gx < 4; gx++) {
      for (let gy = 0; gy < 4; gy++) {
        const shade = (gx + gy) % 2 === 0 ? '#f6f7f8' : '#eff1f3';
        ctx.fillStyle = shade;
        ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);
      }
    }

    // Fine ceramic grout lines
    ctx.strokeStyle = '#d4d7dc';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 7);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Creates horizontal cream wall paneling lines visible in the office photos. */
function createWallPanelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ede5d5';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#d8ccb8';
    ctx.lineWidth = 2;
    for (let y = 0; y <= 256; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 1.5);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface ChairProps {
  position: Vec3;
  rotationY?: number;
}

function OfficeChair({ position, rotationY = 0 }: ChairProps) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Base star + stem */}
      <mesh position={[0, 0.05, 0]} castShadow>
        <cylinderGeometry args={[0.26, 0.28, 0.04, 5]} />
        <meshStandardMaterial color="#1f2329" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.028, 0.028, 0.36, 8]} />
        <meshStandardMaterial color="#2c313a" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Seat cushion */}
      <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.46, 0.07, 0.45]} />
        <meshStandardMaterial color="#23262d" roughness={0.75} />
      </mesh>
      {/* Backrest */}
      <mesh position={[0, 0.72, -0.2]} castShadow>
        <boxGeometry args={[0.44, 0.48, 0.06]} />
        <meshStandardMaterial color="#1e2127" roughness={0.75} />
      </mesh>
      {/* Armrests */}
      <mesh position={[-0.24, 0.57, -0.02]}>
        <boxGeometry args={[0.04, 0.04, 0.34]} />
        <meshStandardMaterial color="#2d3139" roughness={0.6} />
      </mesh>
      <mesh position={[0.24, 0.57, -0.02]}>
        <boxGeometry args={[0.04, 0.04, 0.34]} />
        <meshStandardMaterial color="#2d3139" roughness={0.6} />
      </mesh>
    </group>
  );
}

interface DeskProps {
  position: Vec3;
  rotationY?: number;
  width?: number;
  depth?: number;
  withGreenMat?: boolean;
  withMonitor?: 'black' | 'whiteAio' | 'laptop' | 'none';
  withPrinter?: 'black' | 'none';
  withWhiteDivider?: 'left' | 'right' | 'none';
}

function OfficeDesk({
  position,
  rotationY = 0,
  width = 1.25,
  depth = 0.68,
  withGreenMat = true,
  withMonitor = 'black',
  withPrinter = 'none',
  withWhiteDivider = 'none',
}: DeskProps) {
  const deskH = 0.75;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Mahogany tabletop */}
      <mesh position={[0, deskH, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.045, depth]} />
        <meshStandardMaterial color="#5c3622" roughness={0.48} />
      </mesh>
      {/* Classic vibrant office-green desk mat */}
      {withGreenMat && (
        <mesh position={[0, deskH + 0.026, 0.02]} receiveShadow>
          <boxGeometry args={[width - 0.14, 0.008, depth - 0.14]} />
          <meshStandardMaterial color="#137a46" roughness={0.58} />
        </mesh>
      )}
      {/* Side panels / legs */}
      <mesh position={[-width / 2 + 0.04, deskH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.05, deskH, depth - 0.06]} />
        <meshStandardMaterial color="#4b2a19" roughness={0.55} />
      </mesh>
      {/* Drawer pedestal on right */}
      <mesh position={[width / 2 - 0.2, deskH / 2 - 0.02, 0.02]} castShadow receiveShadow>
        <boxGeometry args={[0.36, deskH - 0.04, depth - 0.1]} />
        <meshStandardMaterial color="#522f1d" roughness={0.55} />
      </mesh>
      {/* Modesty back panel */}
      <mesh position={[0, deskH * 0.56, -depth / 2 + 0.04]} receiveShadow>
        <boxGeometry args={[width - 0.08, deskH * 0.62, 0.03]} />
        <meshStandardMaterial color="#472718" roughness={0.6} />
      </mesh>

      {/* Optional white privacy side divider */}
      {withWhiteDivider !== 'none' && (
        <mesh
          position={[
            withWhiteDivider === 'left' ? -width / 2 + 0.02 : width / 2 - 0.02,
            deskH + 0.24,
            -0.02,
          ]}
          castShadow
        >
          <boxGeometry args={[0.03, 0.44, depth - 0.08]} />
          <meshStandardMaterial color="#edf0f3" roughness={0.5} />
        </mesh>
      )}

      {/* Computer / Laptop on desk */}
      {withMonitor === 'black' && (
        <group position={[-0.12, deskH + 0.03, -0.14]}>
          {/* Stand */}
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[0.06, 0.16, 0.05]} />
            <meshStandardMaterial color="#1e2228" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.01, 0.02]}>
            <boxGeometry args={[0.2, 0.015, 0.14]} />
            <meshStandardMaterial color="#1e2228" roughness={0.4} />
          </mesh>
          {/* Screen bezel */}
          <mesh position={[0, 0.27, 0.01]} castShadow>
            <boxGeometry args={[0.5, 0.31, 0.025]} />
            <meshStandardMaterial color="#191c22" roughness={0.35} />
          </mesh>
          {/* Subtle glowing screen */}
          <mesh position={[0, 0.27, 0.025]}>
            <planeGeometry args={[0.46, 0.27]} />
            <meshStandardMaterial color="#2a405c" emissive="#1d3557" emissiveIntensity={0.28} />
          </mesh>
          {/* Keyboard */}
          <mesh position={[0, 0.01, 0.22]}>
            <boxGeometry args={[0.36, 0.016, 0.12]} />
            <meshStandardMaterial color="#22262d" roughness={0.6} />
          </mesh>
        </group>
      )}

      {withMonitor === 'whiteAio' && (
        <group position={[-0.14, deskH + 0.03, -0.1]}>
          <mesh position={[0, 0.1, 0]}>
            <boxGeometry args={[0.08, 0.18, 0.04]} />
            <meshStandardMaterial color="#d8dde4" metalness={0.3} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.01, 0.02]}>
            <boxGeometry args={[0.22, 0.016, 0.14]} />
            <meshStandardMaterial color="#e5e9ef" roughness={0.35} />
          </mesh>
          {/* White HP AIO bezel */}
          <mesh position={[0, 0.3, 0.01]} castShadow>
            <boxGeometry args={[0.56, 0.35, 0.032]} />
            <meshStandardMaterial color="#f1f4f8" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.31, 0.028]}>
            <planeGeometry args={[0.52, 0.28]} />
            <meshStandardMaterial color="#232c3b" emissive="#1f3a52" emissiveIntensity={0.25} />
          </mesh>
          {/* White wireless keyboard */}
          <mesh position={[0, 0.01, 0.23]}>
            <boxGeometry args={[0.38, 0.016, 0.12]} />
            <meshStandardMaterial color="#f5f7fa" roughness={0.4} />
          </mesh>
        </group>
      )}

      {withMonitor === 'laptop' && (
        <group position={[-0.08, deskH + 0.03, 0.02]}>
          <mesh position={[0, 0.01, 0]} castShadow>
            <boxGeometry args={[0.34, 0.016, 0.23]} />
            <meshStandardMaterial color="#b4bcc6" metalness={0.4} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.12, -0.12]} rotation={[-0.22, 0, 0]} castShadow>
            <boxGeometry args={[0.34, 0.22, 0.014]} />
            <meshStandardMaterial color="#262b33" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.12, -0.112]} rotation={[-0.22, 0, 0]}>
            <planeGeometry args={[0.31, 0.19]} />
            <meshStandardMaterial color="#314968" emissive="#254063" emissiveIntensity={0.25} />
          </mesh>
        </group>
      )}

      {withPrinter === 'black' && (
        <group position={[0.36, deskH + 0.03, -0.04]}>
          <mesh position={[0, 0.09, 0]} castShadow>
            <boxGeometry args={[0.36, 0.18, 0.32]} />
            <meshStandardMaterial color="#1d2026" roughness={0.42} />
          </mesh>
          {/* Paper sheet standing in rear feeder */}
          <mesh position={[0, 0.23, -0.1]} rotation={[-0.18, 0, 0]}>
            <boxGeometry args={[0.21, 0.16, 0.01]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.8} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function ProceduralOffice({
  xrayMode,
  interactiveSurface,
  onSurfaceHover,
  onSurfaceClick,
}: ProceduralOfficeProps) {
  const floorTex = useMemo(() => createTileFloorTexture(), []);
  const wallPanelTex = useMemo(() => createWallPanelTexture(), []);

  const rootRef = useRef<THREE.Group>(null);
  const wallNegXRef = useRef<THREE.Group>(null);
  const wallPosXRef = useRef<THREE.Group>(null);
  const wallNegZRef = useRef<THREE.Group>(null);
  const wallPosZRef = useRef<THREE.Group>(null);

  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    applyXrayToObject(rootRef.current, xrayMode);
  }, [xrayMode]);

  useEffect(() => {
    return () => {
      floorTex.dispose();
      wallPanelTex.dispose();
    };
  }, [floorTex, wallPanelTex]);

  // Smart architectural cutaway: hide exterior walls facing away from camera when orbiting outside
  useFrame(({ camera }) => {
    if (wallNegXRef.current) {
      wallNegXRef.current.visible = camera.position.x > -ROOM_W / 2 - 0.15;
    }
    if (wallPosXRef.current) {
      wallPosXRef.current.visible = camera.position.x < ROOM_W / 2 + 0.15;
    }
    if (wallNegZRef.current) {
      wallNegZRef.current.visible = camera.position.z > -ROOM_L / 2 - 0.15;
    }
    if (wallPosZRef.current) {
      wallPosZRef.current.visible = camera.position.z < ROOM_L / 2 + 0.15;
    }
  });

  const isObjectVisible = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  };

  const getFirstVisiblePoint = (intersections: THREE.Intersection[]): THREE.Vector3 | null => {
    const hit = intersections.find((item) => isObjectVisible(item.object));
    return hit ? hit.point : null;
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!interactiveSurface) return;
    pointerDownRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!interactiveSurface) return;
    e.stopPropagation();
    const p = getFirstVisiblePoint(e.intersections);
    if (!p) {
      onSurfaceHover(null);
      return;
    }
    onSurfaceHover([
      Number(p.x.toFixed(2)),
      Number(Math.max(0.02, p.y).toFixed(2)),
      Number(p.z.toFixed(2)),
    ]);
  };

  const handlePointerOut = () => {
    if (!interactiveSurface) return;
    onSurfaceHover(null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactiveSurface) return;
    if (pointerDownRef.current) {
      const dx = e.clientX - pointerDownRef.current.x;
      const dy = e.clientY - pointerDownRef.current.y;
      if (Math.hypot(dx, dy) > 6) return;
    }
    e.stopPropagation();
    const p = getFirstVisiblePoint(e.intersections);
    if (!p) return;
    onSurfaceClick([
      Number(p.x.toFixed(2)),
      Number(Math.max(0.02, p.y).toFixed(2)),
      Number(p.z.toFixed(2)),
    ]);
  };

  const surfaceHandlers = interactiveSurface
    ? {
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerOut: handlePointerOut,
        onClick: handleClick,
      }
    : {};

  return (
    <group ref={rootRef} {...surfaceHandlers}>
      {/* ================= FLOOR SLAB & ARCHITECTURAL PLINTH ================= */}
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <boxGeometry args={[ROOM_W + 0.36, 0.2, ROOM_L + 0.36]} />
        <meshStandardMaterial color="#e5e7eb" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[ROOM_W, ROOM_L]} />
        <meshStandardMaterial map={floorTex} roughness={0.28} metalness={0.04} />
      </mesh>

      {/* Low perimeter cutaway curbs (always visible so room footprint reads crisply) */}
      <mesh position={[-ROOM_W / 2 - WALL_T / 2, 0.1, 0]} receiveShadow>
        <boxGeometry args={[WALL_T, 0.2, ROOM_L + WALL_T * 2]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>
      <mesh position={[ROOM_W / 2 + WALL_T / 2, 0.1, 0]} receiveShadow>
        <boxGeometry args={[WALL_T, 0.2, ROOM_L + WALL_T * 2]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.1, -ROOM_L / 2 - WALL_T / 2]} receiveShadow>
        <boxGeometry args={[ROOM_W, 0.2, WALL_T]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.1, ROOM_L / 2 + WALL_T / 2]} receiveShadow>
        <boxGeometry args={[ROOM_W, 0.2, WALL_T]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>

      {/* ================= WALL -X (LEFT WALL: DARK OVERHEAD CABINETS & ENTRY DOOR) ================= */}
      <group ref={wallNegXRef}>
        {/* Cream paneled lower wall */}
        <mesh position={[-ROOM_W / 2 - WALL_T / 2, WALL_H / 2, 0]} receiveShadow>
          <boxGeometry args={[WALL_T, WALL_H, ROOM_L]} />
          <meshStandardMaterial map={wallPanelTex} roughness={0.78} />
        </mesh>
        {/* Top crown molding beam */}
        <mesh position={[-ROOM_W / 2 + 0.06, WALL_H - 0.07, 0]}>
          <boxGeometry args={[0.14, 0.14, ROOM_L]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.6} />
        </mesh>
        {/* Full-length dark charcoal overhead wall cabinets (8 doors) */}
        <group position={[-ROOM_W / 2 + 0.22, 2.48, 0.85]} userData={{ xrayTarget: true }}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.42, 0.72, 7.9]} />
            <meshStandardMaterial color="#2b2d30" roughness={0.48} />
          </mesh>
          {/* Subtle vertical door seam grooves */}
          {[-3.0, -2.0, -1.0, 0, 1.0, 2.0, 3.0].map((dz) => (
            <mesh key={dz} position={[0.215, 0, dz]}>
              <boxGeometry args={[0.01, 0.68, 0.016]} />
              <meshStandardMaterial color="#181a1d" roughness={0.7} />
            </mesh>
          ))}
        </group>
        {/* Corridor entry doorway at far end (-Z side of -X wall) */}
        <group position={[-ROOM_W / 2 + 0.03, 1.15, -4.15]}>
          {/* Dark brown door frame */}
          <mesh>
            <boxGeometry args={[0.08, 2.3, 1.35]} />
            <meshStandardMaterial color="#3f2b22" roughness={0.55} />
          </mesh>
          {/* Glass / light door panel */}
          <mesh position={[0.02, -0.05, 0]}>
            <boxGeometry args={[0.05, 2.0, 1.12]} />
            <meshStandardMaterial color="#d9e4ec" roughness={0.25} metalness={0.1} />
          </mesh>
        </group>
      </group>

      {/* ================= WALL -Z (FAR WALL: ENTRY PARTITION, FRIDGE, DISPENSER, FLOATING SHELVES, CLOCK, DISPLAY UNIT) ================= */}
      <group ref={wallNegZRef}>
        <mesh position={[0, WALL_H / 2, -ROOM_L / 2 - WALL_T / 2]} receiveShadow>
          <boxGeometry args={[ROOM_W, WALL_H, WALL_T]} />
          <meshStandardMaterial map={wallPanelTex} roughness={0.78} />
        </mesh>
        {/* Top crown trim */}
        <mesh position={[0, WALL_H - 0.07, -ROOM_L / 2 + 0.06]}>
          <boxGeometry args={[ROOM_W, 0.14, 0.14]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.6} />
        </mesh>

        {/* Tall dark-brown entry privacy partition with frosted glass cutout */}
        <group position={[-2.68, 1.3, -4.82]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.1, 2.6, 1.28]} />
            <meshStandardMaterial color="#432e25" roughness={0.55} />
          </mesh>
          {/* Square frosted window inset */}
          <mesh position={[0.01, 0.56, 0.12]}>
            <boxGeometry args={[0.11, 0.56, 0.42]} />
            <meshStandardMaterial color="#e6eef4" roughness={0.2} />
          </mesh>
        </group>

        {/* Round white wall clock mounted high center-right */}
        <group position={[0.65, 2.52, -ROOM_L / 2 + 0.04]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.24, 0.05, 24]} />
            <meshStandardMaterial color="#7a5b4a" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.028]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.21, 0.21, 0.01, 24]} />
            <meshStandardMaterial color="#ffffff" roughness={0.4} />
          </mesh>
          {/* Clock hands */}
          <mesh position={[0, 0.05, 0.036]}>
            <boxGeometry args={[0.014, 0.12, 0.008]} />
            <meshStandardMaterial color="#1f2937" />
          </mesh>
          <mesh position={[0.04, 0, 0.036]} rotation={[0, 0, -Math.PI / 3]}>
            <boxGeometry args={[0.012, 0.1, 0.008]} />
            <meshStandardMaterial color="#1f2937" />
          </mesh>
        </group>

        {/* Two-tier natural oak floating wall shelves above far desk */}
        <group position={[0.85, 1.48, -ROOM_L / 2 + 0.2]}>
          {/* Dark support risers */}
          {[-1.35, -0.05, 1.35].map((rx) => (
            <mesh key={rx} position={[rx, -0.18, 0]} castShadow>
              <boxGeometry args={[0.07, 0.72, 0.34]} />
              <meshStandardMaterial color="#3c261c" roughness={0.6} />
            </mesh>
          ))}
          {/* Upper oak shelf */}
          <mesh position={[0, 0.16, 0.02]} castShadow receiveShadow>
            <boxGeometry args={[2.95, 0.05, 0.38]} />
            <meshStandardMaterial color="#c99c69" roughness={0.52} />
          </mesh>
          {/* Lower oak shelf */}
          <mesh position={[0, -0.2, 0.02]} castShadow receiveShadow>
            <boxGeometry args={[2.95, 0.05, 0.38]} />
            <meshStandardMaterial color="#c99c69" roughness={0.52} />
          </mesh>
          {/* Decorative potted plants & photo frame on upper shelf */}
          <mesh position={[-1.05, 0.27, 0.04]}>
            <cylinderGeometry args={[0.07, 0.05, 0.14, 10]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
          </mesh>
          <mesh position={[-1.05, 0.38, 0.04]}>
            <dodecahedronGeometry args={[0.1, 0]} />
            <meshStandardMaterial color="#4d8b55" roughness={0.8} />
          </mesh>
          <mesh position={[0.45, 0.28, 0.03]}>
            <boxGeometry args={[0.24, 0.18, 0.03]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
          <mesh position={[0.92, 0.27, 0.04]}>
            <cylinderGeometry args={[0.06, 0.05, 0.13, 10]} />
            <meshStandardMaterial color="#d4b483" roughness={0.6} />
          </mesh>
          <mesh position={[0.92, 0.37, 0.04]}>
            <dodecahedronGeometry args={[0.09, 0]} />
            <meshStandardMaterial color="#589a5f" roughness={0.8} />
          </mesh>
        </group>

        {/* Tall dark-brown decorative accent cabinet in far-right corner (striped lower panels + display niche) */}
        <group position={[3.14, 1.32, -ROOM_L / 2 + 0.32]} userData={{ xrayTarget: true }}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.55, 2.64, 0.52]} />
            <meshStandardMaterial color="#422a1e" roughness={0.52} />
          </mesh>
          {/* Signature horizontal cream accent stripes on lower half */}
          {[-0.95, -0.7, -0.45, -0.2, 0.05].map((sy) => (
            <mesh key={sy} position={[0, sy, 0.266]}>
              <boxGeometry args={[1.44, 0.12, 0.015]} />
              <meshStandardMaterial color="#ede4d3" roughness={0.6} />
            </mesh>
          ))}
          {/* Upper trophy niche */}
          <mesh position={[0, 0.65, 0.14]}>
            <boxGeometry args={[1.38, 0.62, 0.28]} />
            <meshStandardMaterial color="#2f1d14" roughness={0.65} />
          </mesh>
          {/* Subtle gold trophies inside niche */}
          {[-0.4, 0, 0.4].map((tx) => (
            <mesh key={tx} position={[tx, 0.52, 0.18]}>
              <cylinderGeometry args={[0.04, 0.05, 0.24, 10]} />
              <meshStandardMaterial color="#d4a74b" metalness={0.65} roughness={0.3} />
            </mesh>
          ))}
        </group>
      </group>

      {/* ================= WALL +X (RIGHT WALL: WIDE WINDOWS WITH SAGE ROLLER BLINDS & SPLIT AC) ================= */}
      <group ref={wallPosXRef}>
        {/* Lower solid wall sill below windows */}
        <mesh position={[ROOM_W / 2 + WALL_T / 2, 0.48, 0]} receiveShadow>
          <boxGeometry args={[WALL_T, 0.96, ROOM_L]} />
          <meshStandardMaterial color="#f1f2f4" roughness={0.8} />
        </mesh>
        {/* Upper header beam above windows */}
        <mesh position={[ROOM_W / 2 + WALL_T / 2, 2.74, 0]} receiveShadow>
          <boxGeometry args={[WALL_T, 0.52, ROOM_L]} />
          <meshStandardMaterial color="#f5f6f8" roughness={0.75} />
        </mesh>
        {/* Center structural pillar between the two big window bays */}
        <mesh position={[ROOM_W / 2 + WALL_T / 2, 1.5, 0.15]} receiveShadow>
          <boxGeometry args={[WALL_T + 0.04, 3.0, 0.96]} />
          <meshStandardMaterial color="#f3f4f6" roughness={0.78} />
        </mesh>
        {/* Corner wall piers */}
        <mesh position={[ROOM_W / 2 + WALL_T / 2, 1.5, -5.08]} receiveShadow>
          <boxGeometry args={[WALL_T, 3.0, 0.85]} />
          <meshStandardMaterial color="#f3f4f6" roughness={0.78} />
        </mesh>
        <mesh position={[ROOM_W / 2 + WALL_T / 2, 1.5, 4.92]} receiveShadow>
          <boxGeometry args={[WALL_T, 3.0, 1.16]} />
          <meshStandardMaterial color="#f3f4f6" roughness={0.78} />
        </mesh>

        {/* Window Bay 1 (North/Far side: z = -4.65 to -0.33) & Bay 2 (South/Near side: z = 0.63 to 4.35) */}
        {[
          { centerZ: -2.49, width: 4.32 },
          { centerZ: 2.49, width: 3.72 },
        ].map((bay, idx) => (
          <group key={idx} position={[ROOM_W / 2 + 0.02, 1.72, bay.centerZ]}>
            {/* Daylight glass pane */}
            <mesh>
              <boxGeometry args={[0.03, 1.5, bay.width]} />
              <meshPhysicalMaterial
                color="#dbeeff"
                emissive="#c4e2ff"
                emissiveIntensity={0.28}
                transparent
                opacity={0.48}
                roughness={0.12}
              />
            </mesh>
            {/* Half-lowered sage-green roller blinds */}
            <mesh position={[-0.035, 0.16, 0]}>
              <boxGeometry args={[0.02, 0.64, bay.width - 0.14]} />
              <meshStandardMaterial color="#c4cfb6" roughness={0.85} />
            </mesh>
            {/* Dark aluminum horizontal & perimeter window mullions */}
            <mesh position={[0, 0.74, 0]}>
              <boxGeometry args={[0.07, 0.06, bay.width]} />
              <meshStandardMaterial color="#23262b" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.34, 0]}>
              <boxGeometry args={[0.06, 0.05, bay.width]} />
              <meshStandardMaterial color="#23262b" roughness={0.4} />
            </mesh>
            <mesh position={[0, -0.74, 0]}>
              <boxGeometry args={[0.07, 0.06, bay.width]} />
              <meshStandardMaterial color="#23262b" roughness={0.4} />
            </mesh>
            {[-bay.width / 2 + 0.03, -bay.width / 6, bay.width / 6, bay.width / 2 - 0.03].map(
              (mz, mIdx) => (
                <mesh key={mIdx} position={[0, 0, mz]}>
                  <boxGeometry args={[0.06, 1.5, 0.055]} />
                  <meshStandardMaterial color="#23262b" roughness={0.4} />
                </mesh>
              )
            )}
          </group>
        ))}

        {/* Split-Type Wall AC Unit mounted above center window pillar */}
        <group position={[ROOM_W / 2 - 0.14, 2.55, 0.15]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.26, 0.32, 1.15]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.32} />
          </mesh>
          {/* Air louver vent strip */}
          <mesh position={[-0.134, -0.09, 0]}>
            <boxGeometry args={[0.01, 0.05, 0.96]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
          {/* Tiny green power LED */}
          <mesh position={[-0.135, 0.04, -0.44]}>
            <boxGeometry args={[0.01, 0.02, 0.04]} />
            <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.8} />
          </mesh>
        </group>

        {/* Small round brown clock on center window pillar */}
        <group position={[ROOM_W / 2 - 0.04, 1.98, 0.15]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.14, 0.14, 0.04, 20]} />
            <meshStandardMaterial color="#5b3a29" roughness={0.5} />
          </mesh>
          <mesh position={[-0.022, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.11, 0.11, 0.01, 20]} />
            <meshStandardMaterial color="#fafaf9" roughness={0.4} />
          </mesh>
        </group>
      </group>

      {/* ================= WALL +Z (NEAR WALL: ICONIC SLIDING WARDROBE + CENTER OPEN SHELVES) ================= */}
      <group ref={wallPosZRef}>
        {/* Back wall behind wardrobe */}
        <mesh position={[0, WALL_H / 2, ROOM_L / 2 + WALL_T / 2]} receiveShadow>
          <boxGeometry args={[ROOM_W, WALL_H, WALL_T]} />
          <meshStandardMaterial color="#eceae4" roughness={0.82} />
        </mesh>

        {/* Massive built-in dark-espresso + cream 3-door sliding wardrobe (x = -2.3 to +3.85) */}
        <group position={[0.75, 1.38, ROOM_L / 2 - 0.34]} userData={{ xrayTarget: true }}>
          {/* Main espresso carcass */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[6.15, 2.76, 0.64]} />
            <meshStandardMaterial color="#3b261d" roughness={0.55} />
          </mesh>

          {/* Overhead upper cupboard doors with silver vertical handles */}
          {[-2.25, -0.75, 0.75, 2.25].map((ux, idx) => (
            <group key={idx} position={[ux, 1.12, -0.325]}>
              <mesh>
                <boxGeometry args={[1.42, 0.42, 0.02]} />
                <meshStandardMaterial color="#462e23" roughness={0.5} />
              </mesh>
              {/* Twin silver vertical handles */}
              <mesh position={[-0.06, 0, -0.02]}>
                <boxGeometry args={[0.018, 0.12, 0.02]} />
                <meshStandardMaterial color="#d4d8df" metalness={0.7} roughness={0.25} />
              </mesh>
              <mesh position={[0.06, 0, -0.02]}>
                <boxGeometry args={[0.018, 0.12, 0.02]} />
                <meshStandardMaterial color="#d4d8df" metalness={0.7} roughness={0.25} />
              </mesh>
            </group>
          ))}

          {/* 3 Large Cream-Beige Horizontal-Ribbed Sliding Doors (2 right/window side, 1 left side) */}
          {[-2.18, 0.85, 2.28].map((dx, idx) => (
            <group key={idx} position={[dx, -0.24, -0.33]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[1.38, 2.18, 0.035]} />
                <meshStandardMaterial color="#dfd4bc" roughness={0.55} />
              </mesh>
              {/* Horizontal panel groove lines */}
              {[-0.65, -0.22, 0.22, 0.65].map((gy) => (
                <mesh key={gy} position={[0, gy, -0.02]}>
                  <boxGeometry args={[1.34, 0.012, 0.008]} />
                  <meshStandardMaterial color="#c4b59a" roughness={0.7} />
                </mesh>
              ))}
              {/* Recessed aluminum vertical pull handle */}
              <mesh position={[idx === 0 ? -0.62 : 0.62, -0.08, -0.022]}>
                <boxGeometry args={[0.035, 0.24, 0.01]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.3} />
              </mesh>
            </group>
          ))}

          {/* Center warm-walnut open shelving & cupboard bay (between left & right sliding doors) */}
          <group position={[-0.68, -0.24, -0.26]}>
            <mesh>
              <boxGeometry args={[1.45, 2.18, 0.14]} />
              <meshStandardMaterial color="#6e4429" roughness={0.58} />
            </mesh>
            {/* Shelving dividers */}
            {[-0.62, 0.05, 0.68].map((sy) => (
              <mesh key={sy} position={[0, sy, -0.06]}>
                <boxGeometry args={[1.4, 0.04, 0.18]} />
                <meshStandardMaterial color="#835334" roughness={0.55} />
              </mesh>
            ))}
            {/* Stored supply boxes & binders on shelves */}
            <mesh position={[0.32, 0.35, -0.05]}>
              <boxGeometry args={[0.42, 0.24, 0.16]} />
              <meshStandardMaterial color="#2563eb" roughness={0.6} />
            </mesh>
            <mesh position={[-0.32, -0.25, -0.05]}>
              <boxGeometry args={[0.52, 0.45, 0.16]} />
              <meshStandardMaterial color="#7b4a2b" roughness={0.55} />
            </mesh>
          </group>
        </group>

        {/* Off-white two-door corner closet on the left end of the wardrobe wall */}
        <group position={[-3.12, 1.05, ROOM_L / 2 - 0.32]} userData={{ xrayTarget: true }}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.42, 2.1, 0.56]} />
            <meshStandardMaterial color="#e6e2d8" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0, -0.285]}>
            <boxGeometry args={[0.015, 2.02, 0.01]} />
            <meshStandardMaterial color="#c4bfb4" />
          </mesh>
        </group>
      </group>

      {/* ================= FREESTANDING FURNITURE & APPLIANCES (TRANSLUCENT IN X-RAY MODE) ================= */}
      <group userData={{ xrayTarget: true }}>

      {/* --- PANTRY CORNER (Silver 2-Door Fridge + White Water Dispenser) --- */}
      <group position={[-2.12, 0.74, -4.95]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.62, 1.48, 0.62]} />
          <meshStandardMaterial color="#adb4bd" metalness={0.45} roughness={0.32} />
        </mesh>
        {/* Freezer door divider seam */}
        <mesh position={[0, 0.24, 0.315]}>
          <boxGeometry args={[0.6, 0.018, 0.01]} />
          <meshStandardMaterial color="#64748b" />
        </mesh>
      </group>
      <group position={[-1.28, 0.5, -4.95]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.38, 1.0, 0.38]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.35} />
        </mesh>
        {/* Dark tap recess */}
        <mesh position={[0, 0.18, 0.195]}>
          <boxGeometry args={[0.26, 0.22, 0.02]} />
          <meshStandardMaterial color="#334155" roughness={0.5} />
        </mesh>
      </group>

      {/* --- FAR WALL BUILT-IN WOODEN WORKSTATION COUNTER (under floating oak shelves) --- */}
      <OfficeDesk
        position={[0.18, 0, -4.92]}
        rotationY={0}
        width={1.32}
        depth={0.66}
        withGreenMat={false}
        withMonitor="laptop"
      />
      <OfficeChair position={[0.18, 0, -4.18]} rotationY={Math.PI} />
      <OfficeDesk
        position={[1.52, 0, -4.92]}
        rotationY={0}
        width={1.32}
        depth={0.66}
        withGreenMat={false}
        withMonitor="laptop"
      />
      <OfficeChair position={[1.52, 0, -4.18]} rotationY={Math.PI} />

      {/* --- KASUBAG EXECUTIVE DESK AREA (Far-right corner in front of brown-cream striped backdrop, Photos 1-3, 5-6) --- */}
      <group position={[2.95, 0, -3.72]}>
        <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.52, 0.05, 0.78]} />
          <meshStandardMaterial color="#4c2c1b" roughness={0.44} />
        </mesh>
        <mesh position={[0, 0.36, 0.37]} castShadow receiveShadow>
          <boxGeometry args={[1.46, 0.68, 0.04]} />
          <meshStandardMaterial color="#e6dcc8" roughness={0.58} />
        </mesh>
        <mesh position={[-0.73, 0.36, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.05, 0.72, 0.72]} />
          <meshStandardMaterial color="#422516" roughness={0.52} />
        </mesh>
        <mesh position={[0.73, 0.36, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.05, 0.72, 0.72]} />
          <meshStandardMaterial color="#422516" roughness={0.52} />
        </mesh>
        {/* Executive laptop */}
        <mesh position={[0, 0.78, 0]} castShadow>
          <boxGeometry args={[0.36, 0.016, 0.24]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.45} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.89, -0.11]} rotation={[-0.22, 0, 0]} castShadow>
          <boxGeometry args={[0.36, 0.22, 0.014]} />
          <meshStandardMaterial color="#1f242d" roughness={0.35} />
        </mesh>
      </group>
      <OfficeChair position={[2.95, 0, -4.42]} rotationY={0} />
      <OfficeChair position={[2.85, 0, -2.78]} rotationY={Math.PI} />

      {/* --- LEFT WALL WORKSTATION ROW (-X side) + GREY METAL FILING CABINET --- */}
      {/* Grey steel 4-drawer filing cabinet */}
      <group position={[-3.52, 0.67, 3.75]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.52, 1.34, 0.62]} />
          <meshStandardMaterial color="#757d86" metalness={0.28} roughness={0.45} />
        </mesh>
        {[-0.44, -0.15, 0.15, 0.44].map((dy) => (
          <mesh key={dy} position={[0.265, dy, 0]}>
            <boxGeometry args={[0.015, 0.24, 0.54]} />
            <meshStandardMaterial color="#646c75" metalness={0.35} roughness={0.4} />
          </mesh>
        ))}
      </group>

      {/* 4 Left-Wall Desks facing -X (with green mats, monitors, printers & white dividers) */}
      <OfficeDesk
        position={[-3.18, 0, 2.45]}
        rotationY={Math.PI / 2}
        width={1.36}
        depth={0.72}
        withMonitor="black"
        withPrinter="black"
        withWhiteDivider="left"
      />
      <OfficeChair position={[-2.38, 0, 2.55]} rotationY={-Math.PI / 2} />

      <OfficeDesk
        position={[-3.18, 0, 0.65]}
        rotationY={Math.PI / 2}
        width={1.32}
        depth={0.72}
        withMonitor="black"
        withWhiteDivider="right"
      />
      <OfficeChair position={[-2.38, 0, 0.65]} rotationY={-Math.PI / 2} />

      <OfficeDesk
        position={[-3.18, 0, -0.82]}
        rotationY={Math.PI / 2}
        width={1.32}
        depth={0.72}
        withMonitor="black"
        withWhiteDivider="right"
      />
      <OfficeChair position={[-2.38, 0, -0.82]} rotationY={-Math.PI / 2} />

      <OfficeDesk
        position={[-3.18, 0, -2.2]}
        rotationY={Math.PI / 2}
        width={1.25}
        depth={0.72}
        withMonitor="black"
      />
      <OfficeChair position={[-2.38, 0, -2.2]} rotationY={-Math.PI / 2} />

      {/* --- CENTRAL BACK-TO-BACK DESK ISLAND WITH RAISED ESPRESSO PRINTER SPINE --- */}
      {/* Tall raised dark-espresso central divider counter/ledge running Z = -2.4 to +2.4 */}
      <group position={[0.45, 0.58, 0.05]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.38, 1.16, 4.9]} />
          <meshStandardMaterial color="#3c2317" roughness={0.5} />
        </mesh>
        {/* Top shelf cap */}
        <mesh position={[0, 0.59, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.44, 0.04, 4.96]} />
          <meshStandardMaterial color="#4a2c1d" roughness={0.45} />
        </mesh>

        {/* White ADF Document Scanner Plustek PS 396 on spine (seen in photos 4, 7, 8) */}
        <group position={[0, 0.68, -0.77]}>
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.12, 0.28]} />
            <meshStandardMaterial color="#eceff3" roughness={0.38} />
          </mesh>
          <mesh position={[-0.06, 0.11, 0]} rotation={[0, 0, 0.34]}>
            <boxGeometry args={[0.014, 0.16, 0.2]} />
            <meshStandardMaterial color="#ffffff" roughness={0.85} />
          </mesh>
        </group>

        {/* Shared printer perched on the center spine */}
        <group position={[0, 0.72, 0.83]}>
          <mesh castShadow>
            <boxGeometry args={[0.34, 0.2, 0.36]} />
            <meshStandardMaterial color="#eceff3" roughness={0.42} />
          </mesh>
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[0.24, 0.12, 0.02]} />
            <meshStandardMaterial color="#ffffff" roughness={0.8} />
          </mesh>
        </group>

        {/* Blue SiDU paper ream stacks on spine */}
        <mesh position={[0, 0.67, 1.48]} castShadow>
          <boxGeometry args={[0.24, 0.12, 0.34]} />
          <meshStandardMaterial color="#2563eb" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.67, 0.18]} castShadow>
          <boxGeometry args={[0.26, 0.12, 0.28]} />
          <meshStandardMaterial color="#f5f5f4" roughness={0.75} />
        </mesh>

        {/* Shared Brother printer on north section of center spine */}
        <group position={[0, 0.72, -1.5]}>
          <mesh castShadow>
            <boxGeometry args={[0.34, 0.22, 0.36]} />
            <meshStandardMaterial color="#272a30" roughness={0.45} />
          </mesh>
        </group>
      </group>

      {/* --- TWO STANDING WHITE OZONIZER AIR PURIFIERS (seen in photos 4, 7, 8) --- */}
      {[
        [1.56, 0, -2.28] as Vec3,
        [2.25, 0, 2.55] as Vec3,
      ].map((ozPos, idx) => (
        <group key={idx} position={ozPos}>
          <mesh position={[0, 0.29, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.15, 0.15, 0.54, 22]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.58, 0]} castShadow>
            <cylinderGeometry args={[0.152, 0.152, 0.06, 22]} />
            <meshStandardMaterial color="#1e242c" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.44, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 0.012, 14]} />
            <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.7} />
          </mesh>
        </group>
      ))}

      {/* End-cap desk facing Wardrobe (+Z) with White AIO PC + Black EcoTank Printer */}
      <OfficeDesk
        position={[0.45, 0, 2.95]}
        rotationY={0}
        width={1.72}
        depth={0.78}
        withGreenMat={true}
        withMonitor="whiteAio"
        withPrinter="black"
      />
      <OfficeChair position={[0.15, 0, 3.72]} rotationY={Math.PI} />

      {/* West side of Central Island (facing +X into the raised center spine, backs to main aisle) */}
      <OfficeDesk
        position={[-0.12, 0, 1.45]}
        rotationY={-Math.PI / 2}
        width={1.34}
        depth={0.72}
        withMonitor="black"
        withWhiteDivider="left"
      />
      <OfficeChair position={[-0.92, 0, 1.45]} rotationY={Math.PI / 2} />

      <OfficeDesk
        position={[-0.12, 0, 0.05]}
        rotationY={-Math.PI / 2}
        width={1.34}
        depth={0.72}
        withMonitor="black"
      />
      <OfficeChair position={[-0.92, 0, 0.05]} rotationY={Math.PI / 2} />

      <OfficeDesk
        position={[-0.12, 0, -1.42]}
        rotationY={-Math.PI / 2}
        width={1.38}
        depth={0.72}
        withMonitor="laptop"
        withWhiteDivider="right"
      />
      <OfficeChair position={[-0.92, 0, -1.42]} rotationY={Math.PI / 2} />

      {/* East side of Central Island (facing -X into the raised center spine) */}
      <OfficeDesk
        position={[1.02, 0, 1.25]}
        rotationY={Math.PI / 2}
        width={1.38}
        depth={0.72}
        withMonitor="black"
        withWhiteDivider="left"
      />
      <OfficeChair position={[1.82, 0, 1.25]} rotationY={-Math.PI / 2} />

      <OfficeDesk
        position={[1.02, 0, -0.25]}
        rotationY={Math.PI / 2}
        width={1.38}
        depth={0.72}
        withMonitor="black"
        withWhiteDivider="right"
      />
      <OfficeChair position={[1.82, 0, -0.25]} rotationY={-Math.PI / 2} />

      <OfficeDesk
        position={[1.02, 0, -1.68]}
        rotationY={Math.PI / 2}
        width={1.3}
        depth={0.72}
        withMonitor="black"
      />
      <OfficeChair position={[1.82, 0, -1.68]} rotationY={-Math.PI / 2} />

      {/* --- WINDOW-SIDE WORKSTATION ROW (+X side) + ESPRESSO HUTCH + MEJA TELEPON --- */}
      <mesh position={[3.62, 0.54, 0.0]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 1.08, 4.4]} />
        <meshStandardMaterial color="#3b2418" roughness={0.52} />
      </mesh>
      <OfficeDesk
        position={[3.12, 0, 1.4]}
        rotationY={-Math.PI / 2}
        width={1.45}
        depth={0.72}
        withMonitor="black"
      />
      <OfficeChair position={[2.35, 0, 1.4]} rotationY={Math.PI / 2} />

      <OfficeDesk
        position={[3.12, 0, -0.1]}
        rotationY={-Math.PI / 2}
        width={1.45}
        depth={0.72}
        withMonitor="black"
      />
      <OfficeChair position={[2.35, 0, -0.1]} rotationY={Math.PI / 2} />

      <OfficeDesk
        position={[3.12, 0, -1.55]}
        rotationY={-Math.PI / 2}
        width={1.35}
        depth={0.72}
        withMonitor="black"
        withPrinter="black"
      />
      <OfficeChair position={[2.35, 0, -1.55]} rotationY={Math.PI / 2} />

      {/* Meja Telepon / Meja Knap near window corner */}
      <group position={[3.42, 0, 3.25]}>
        <mesh position={[0, 0.68, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.48, 0.036, 0.56]} />
          <meshStandardMaterial color="#5b331e" roughness={0.46} />
        </mesh>
        <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.44, 0.64, 0.5]} />
          <meshStandardMaterial color="#4d2a18" roughness={0.54} />
        </mesh>
      </group>

      {/* Low privacy divider screen separating corner storage nook */}
      <mesh position={[3.15, 0.85, 3.92]} castShadow receiveShadow>
        <boxGeometry args={[1.4, 1.7, 0.08]} />
        <meshStandardMaterial color="#ded5c3" roughness={0.65} />
      </mesh>
      {/* Storage boxes in corner nook */}
      <mesh position={[3.42, 0.22, 4.52]} castShadow>
        <boxGeometry args={[0.45, 0.44, 0.45]} />
        <meshStandardMaterial color="#b48a5a" roughness={0.85} />
      </mesh>
      <mesh position={[2.86, 0.18, 4.65]} castShadow>
        <boxGeometry args={[0.38, 0.36, 0.38]} />
        <meshStandardMaterial color="#9e764a" roughness={0.85} />
      </mesh>
      </group>
    </group>
  );
}
