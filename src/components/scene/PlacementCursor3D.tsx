import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { Vec3 } from '../../types/asset';

interface PlacementCursor3DProps {
  position: Vec3;
  locked?: boolean;
  label?: string;
}

export function PlacementCursor3D({ position, locked = false, label }: PlacementCursor3DProps) {
  const ringRef = useRef<THREE.Mesh>(null);
  const headRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ringRef.current) {
      const pulse = 1 + Math.sin(t * 5) * 0.18;
      ringRef.current.scale.set(pulse, pulse, 1);
    }
    if (headRef.current) {
      headRef.current.position.y = 0.48 + Math.sin(t * 4.5) * 0.04;
    }
  });

  const [x, y, z] = position;
  const color = locked ? '#0284c7' : '#0f766e';

  return (
    <group position={[x, y + 0.015, z]}>
      {/* Surface target crosshair ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
        <ringGeometry args={[0.11, 0.16, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
        <circleGeometry args={[0.05, 20]} />
        <meshBasicMaterial color={color} transparent opacity={0.45} />
      </mesh>

      {/* Ghost stem */}
      <mesh position={[0, 0.23, 0]}>
        <cylinderGeometry args={[0.014, 0.01, 0.46, 10]} />
        <meshStandardMaterial color={color} transparent opacity={0.75} />
      </mesh>

      {/* Ghost orb head */}
      <mesh ref={headRef} position={[0, 0.48, 0]}>
        <sphereGeometry args={[0.13, 20, 20]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.35}
          transparent
          opacity={locked ? 0.92 : 0.72}
          roughness={0.25}
        />
      </mesh>

      <Html position={[0, 0.8, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div className={`placement-pill ${locked ? 'is-locked' : ''}`}>
          <span className="placement-pill__title">
            {label ?? (locked ? 'Titik Pin Dipilih' : 'Klik untuk Letakkan')}
          </span>
          <span className="placement-pill__coords">
            X {x.toFixed(2)} · Y {y.toFixed(2)} · Z {z.toFixed(2)}
          </span>
        </div>
      </Html>
    </group>
  );
}
