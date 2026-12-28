import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type { RoomConfig, Vec3 } from '../../types/asset';
import { applyXrayToObject } from '../../utils/xrayMaterial';

interface GenericOfficeRoomProps {
  room: RoomConfig;
  xrayMode: boolean;
  interactiveSurface: boolean;
  onSurfaceHover: (point: Vec3 | null) => void;
  onSurfaceClick: (point: Vec3) => void;
}

const WALL_H = 3.0;
const WALL_T = 0.14;

function createDynamicTileTexture(width: number, length: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f3f4f6';
    ctx.fillRect(0, 0, size, size);
    const step = size / 2;
    for (let gx = 0; gx < 2; gx++) {
      for (let gy = 0; gy < 2; gy++) {
        ctx.fillStyle = (gx + gy) % 2 === 0 ? '#f6f7f8' : '#eff1f3';
        ctx.fillRect(gx * step + 1, gy * step + 1, step - 2, step - 2);
      }
    }
    ctx.strokeStyle = '#d4d7dc';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 2; i++) {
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
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(Math.max(2, Math.round(width * 1.1)), Math.max(2, Math.round(length * 1.1)));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function MeetingChair({ position, rotationY }: { position: Vec3; rotationY: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.05, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.26, 0.04, 5]} />
        <meshStandardMaterial color="#1f2329" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.36, 8]} />
        <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.44, 0.07, 0.43]} />
        <meshStandardMaterial color="#23262d" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.72, -0.19]} castShadow>
        <boxGeometry args={[0.42, 0.46, 0.06]} />
        <meshStandardMaterial color="#1e2127" roughness={0.75} />
      </mesh>
    </group>
  );
}

export function GenericOfficeRoom({
  room,
  xrayMode,
  interactiveSurface,
  onSurfaceHover,
  onSurfaceClick,
}: GenericOfficeRoomProps) {
  const roomW = Math.max(4, Math.min(20, room.width));
  const roomL = Math.max(4, Math.min(20, room.length));

  const floorTex = useMemo(() => createDynamicTileTexture(roomW, roomL), [roomW, roomL]);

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
    };
  }, [floorTex]);

  useFrame(({ camera }) => {
    if (wallNegXRef.current) wallNegXRef.current.visible = camera.position.x > -roomW / 2 - 0.15;
    if (wallPosXRef.current) wallPosXRef.current.visible = camera.position.x < roomW / 2 + 0.15;
    if (wallNegZRef.current) wallNegZRef.current.visible = camera.position.z > -roomL / 2 - 0.15;
    if (wallPosZRef.current) wallPosZRef.current.visible = camera.position.z < roomL / 2 + 0.15;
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

  const surfaceHandlers = interactiveSurface
    ? {
        onPointerDown: (e: ThreeEvent<PointerEvent>) => {
          pointerDownRef.current = { x: e.clientX, y: e.clientY };
        },
        onPointerMove: (e: ThreeEvent<PointerEvent>) => {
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
        },
        onPointerOut: () => onSurfaceHover(null),
        onClick: (e: ThreeEvent<MouseEvent>) => {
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
        },
      }
    : {};

  const windowSpan = Math.max(2.2, roomL - 2.4);
  const tableLen = Math.min(roomL - 3.2, 4.6);
  const tableW = Math.min(roomW - 2.6, 1.85);
  const chairCountPerSide = Math.max(2, Math.floor(tableLen / 1.05));

  return (
    <group ref={rootRef} {...surfaceHandlers}>
      {/* Floor slab & ceramic tiles */}
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <boxGeometry args={[roomW + 0.36, 0.2, roomL + 0.36]} />
        <meshStandardMaterial color="#e5e7eb" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[roomW, roomL]} />
        <meshStandardMaterial map={floorTex} roughness={0.28} metalness={0.04} />
      </mesh>

      {/* Low perimeter cutaway curbs */}
      <mesh position={[-roomW / 2 - WALL_T / 2, 0.1, 0]} receiveShadow>
        <boxGeometry args={[WALL_T, 0.2, roomL + WALL_T * 2]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>
      <mesh position={[roomW / 2 + WALL_T / 2, 0.1, 0]} receiveShadow>
        <boxGeometry args={[WALL_T, 0.2, roomL + WALL_T * 2]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.1, -roomL / 2 - WALL_T / 2]} receiveShadow>
        <boxGeometry args={[roomW, 0.2, WALL_T]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.1, roomL / 2 + WALL_T / 2]} receiveShadow>
        <boxGeometry args={[roomW, 0.2, WALL_T]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
      </mesh>

      {/* Wall -X (Entry door side) */}
      <group ref={wallNegXRef}>
        <mesh position={[-roomW / 2 - WALL_T / 2, WALL_H / 2, 0]} receiveShadow>
          <boxGeometry args={[WALL_T, WALL_H, roomL]} />
          <meshStandardMaterial color="#efe9dd" roughness={0.8} />
        </mesh>
        <mesh position={[-roomW / 2 + 0.05, WALL_H - 0.07, 0]}>
          <boxGeometry args={[0.12, 0.14, roomL]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.6} />
        </mesh>
        {/* Entry door */}
        <group position={[-roomW / 2 + 0.03, 1.12, -roomL / 2 + 1.25]}>
          <mesh>
            <boxGeometry args={[0.08, 2.24, 1.05]} />
            <meshStandardMaterial color="#4a3123" roughness={0.55} />
          </mesh>
          <mesh position={[0.03, 0, 0.34]}>
            <sphereGeometry args={[0.04, 10, 10]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.25} />
          </mesh>
        </group>
      </group>

      {/* Wall -Z (Front / Presentation wall) */}
      <group ref={wallNegZRef}>
        <mesh position={[0, WALL_H / 2, -roomL / 2 - WALL_T / 2]} receiveShadow>
          <boxGeometry args={[roomW, WALL_H, WALL_T]} />
          <meshStandardMaterial color="#efe9dd" roughness={0.8} />
        </mesh>
        <mesh position={[0, WALL_H - 0.07, -roomL / 2 + 0.05]}>
          <boxGeometry args={[roomW, 0.14, 0.12]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.6} />
        </mesh>

        {room.template === 'meeting_room' && (
          <>
            {/* Wall-mounted presentation TV screen */}
            <group position={[0, 1.65, -roomL / 2 + 0.06]}>
              <mesh castShadow>
                <boxGeometry args={[Math.min(roomW * 0.45, 2.3), 1.25, 0.06]} />
                <meshStandardMaterial color="#181c24" roughness={0.35} />
              </mesh>
              <mesh position={[0, 0, 0.034]}>
                <planeGeometry args={[Math.min(roomW * 0.45, 2.3) - 0.12, 1.13]} />
                <meshStandardMaterial
                  color="#1e3a5f"
                  emissive="#1d4ed8"
                  emissiveIntensity={0.2}
                />
              </mesh>
            </group>
            {/* Credenza cabinet beneath screen */}
            <mesh
              position={[0, 0.38, -roomL / 2 + 0.28]}
              castShadow
              receiveShadow
              userData={{ xrayTarget: true }}
            >
              <boxGeometry args={[Math.min(roomW * 0.55, 2.8), 0.76, 0.46]} />
              <meshStandardMaterial color="#4e3020" roughness={0.55} />
            </mesh>
          </>
        )}
      </group>

      {/* Wall +X (Window + Split AC wall) */}
      <group ref={wallPosXRef}>
        <mesh position={[roomW / 2 + WALL_T / 2, 0.48, 0]} receiveShadow>
          <boxGeometry args={[WALL_T, 0.96, roomL]} />
          <meshStandardMaterial color="#f1f2f4" roughness={0.8} />
        </mesh>
        <mesh position={[roomW / 2 + WALL_T / 2, 2.74, 0]} receiveShadow>
          <boxGeometry args={[WALL_T, 0.52, roomL]} />
          <meshStandardMaterial color="#f5f6f8" roughness={0.75} />
        </mesh>
        {/* Corner piers */}
        <mesh position={[roomW / 2 + WALL_T / 2, 1.5, -roomL / 2 + 0.6]} receiveShadow>
          <boxGeometry args={[WALL_T, WALL_H, 1.2]} />
          <meshStandardMaterial color="#f3f4f6" roughness={0.78} />
        </mesh>
        <mesh position={[roomW / 2 + WALL_T / 2, 1.5, roomL / 2 - 0.6]} receiveShadow>
          <boxGeometry args={[WALL_T, WALL_H, 1.2]} />
          <meshStandardMaterial color="#f3f4f6" roughness={0.78} />
        </mesh>

        {/* Wide horizontal window with sage roller blind */}
        <group position={[roomW / 2 + 0.02, 1.72, 0]}>
          <mesh>
            <boxGeometry args={[0.03, 1.5, windowSpan]} />
            <meshPhysicalMaterial
              color="#dbeeff"
              emissive="#c4e2ff"
              emissiveIntensity={0.26}
              transparent
              opacity={0.46}
              roughness={0.12}
            />
          </mesh>
          <mesh position={[-0.035, 0.22, 0]}>
            <boxGeometry args={[0.02, 0.58, windowSpan - 0.14]} />
            <meshStandardMaterial color="#c4cfb6" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.74, 0]}>
            <boxGeometry args={[0.07, 0.06, windowSpan]} />
            <meshStandardMaterial color="#23262b" roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.74, 0]}>
            <boxGeometry args={[0.07, 0.06, windowSpan]} />
            <meshStandardMaterial color="#23262b" roughness={0.4} />
          </mesh>
          {[-windowSpan / 2 + 0.03, 0, windowSpan / 2 - 0.03].map((mz, idx) => (
            <mesh key={idx} position={[0, 0, mz]}>
              <boxGeometry args={[0.06, 1.5, 0.055]} />
              <meshStandardMaterial color="#23262b" roughness={0.4} />
            </mesh>
          ))}
        </group>

        {/* Split AC unit */}
        <group position={[roomW / 2 - 0.14, 2.58, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.26, 0.3, 1.1]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.32} />
          </mesh>
          <mesh position={[-0.134, -0.08, 0]}>
            <boxGeometry args={[0.01, 0.045, 0.92]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
        </group>
      </group>

      {/* Wall +Z (Back wall) */}
      <group ref={wallPosZRef}>
        <mesh position={[0, WALL_H / 2, roomL / 2 + WALL_T / 2]} receiveShadow>
          <boxGeometry args={[roomW, WALL_H, WALL_T]} />
          <meshStandardMaterial color="#eceae4" roughness={0.82} />
        </mesh>
        <mesh position={[0, WALL_H - 0.07, roomL / 2 - 0.05]}>
          <boxGeometry args={[roomW, 0.14, 0.12]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.6} />
        </mesh>
      </group>

      {/* Meeting Room Central Conference Table & Chairs */}
      {room.template === 'meeting_room' && tableLen >= 1.8 && tableW >= 1.0 && (
        <group position={[0, 0, 0.35]} userData={{ xrayTarget: true }}>
          {/* Tabletop */}
          <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
            <boxGeometry args={[tableW, 0.055, tableLen]} />
            <meshStandardMaterial color="#5c3622" roughness={0.42} />
          </mesh>
          {/* Center cable tray inlay */}
          <mesh position={[0, 0.78, 0]}>
            <boxGeometry args={[0.24, 0.008, tableLen * 0.65]} />
            <meshStandardMaterial color="#272c35" roughness={0.5} />
          </mesh>
          {/* Twin pedestal bases */}
          <mesh position={[0, 0.37, -tableLen * 0.28]} castShadow>
            <boxGeometry args={[tableW * 0.52, 0.74, 0.28]} />
            <meshStandardMaterial color="#3c2317" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.37, tableLen * 0.28]} castShadow>
            <boxGeometry args={[tableW * 0.52, 0.74, 0.28]} />
            <meshStandardMaterial color="#3c2317" roughness={0.55} />
          </mesh>

          {/* Left & Right side chairs */}
          {Array.from({ length: chairCountPerSide }).map((_, idx) => {
            const zPos =
              chairCountPerSide === 1
                ? 0
                : -tableLen / 2 + 0.55 + (idx / (chairCountPerSide - 1)) * (tableLen - 1.1);
            return (
              <group key={idx}>
                <MeetingChair
                  position={[-tableW / 2 - 0.42, 0, zPos]}
                  rotationY={Math.PI / 2}
                />
                <MeetingChair
                  position={[tableW / 2 + 0.42, 0, zPos]}
                  rotationY={-Math.PI / 2}
                />
              </group>
            );
          })}
          {/* Head & Foot chairs */}
          <MeetingChair position={[0, 0, tableLen / 2 + 0.45]} rotationY={Math.PI} />
        </group>
      )}
    </group>
  );
}
