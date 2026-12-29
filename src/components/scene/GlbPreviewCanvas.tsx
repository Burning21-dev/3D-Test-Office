import { useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { LoadedGlbAsset } from './AssetModel3DMesh';

interface GlbPreviewCanvasProps {
  glbPath: string;
  height?: number;
}

function TurntableGlb({ glbPath }: { glbPath: string }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += Math.min(delta, 0.05) * 0.55;
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.36, 0]}>
      <LoadedGlbAsset url={glbPath} fitTargetSize={1.08} />
    </group>
  );
}

/**
 * Lightweight interactive 3D studio turntable for inspecting any /models/*.glb file
 * in the Landing Page hero and Master Data 3D Catalog.
 */
export function GlbPreviewCanvas({ glbPath, height = 280 }: GlbPreviewCanvasProps) {
  return (
    <div className="glb-preview-stage" style={{ height: `${height}px` }}>
      <Canvas
        dpr={[1, 1.5]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ position: [1.45, 1.05, 1.65], fov: 36, near: 0.05, far: 30 }}
      >
        <color attach="background" args={['#f3f5f8']} />
        <hemisphereLight args={['#ffffff', '#d8d0c3', 1.15]} />
        <directionalLight position={[4, 6, 4]} intensity={1.25} />
        <directionalLight position={[-4, 3, -3]} intensity={0.45} color="#dbeafe" />

        <TurntableGlb key={glbPath} glbPath={glbPath} />

        <ContactShadows
          key={`shadow-${glbPath}`}
          frames={1}
          resolution={256}
          position={[0, -0.36, 0]}
          opacity={0.32}
          scale={3.4}
          blur={2}
          far={1.8}
        />

        <OrbitControls
          enablePan={false}
          enableZoom={true}
          minDistance={0.9}
          maxDistance={3.6}
          maxPolarAngle={Math.PI / 2 - 0.04}
        />
      </Canvas>
    </div>
  );
}
