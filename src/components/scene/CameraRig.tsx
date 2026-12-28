import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useAssetStore } from '../../store/useAssetStore';
import { DEFAULT_CAMERA_VIEW } from '../../types/asset';

const TARGET_MIN = new THREE.Vector3(-10.5, 0.15, -10.5);
const TARGET_MAX = new THREE.Vector3(10.5, 3.2, 10.5);

export function CameraRig() {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const cameraGoal = useAssetStore((s) => s.cameraGoal);
  const clearCameraGoal = useAssetStore((s) => s.clearCameraGoal);

  const goalPosVec = useRef(new THREE.Vector3(...DEFAULT_CAMERA_VIEW.position));
  const goalTargetVec = useRef(new THREE.Vector3(...DEFAULT_CAMERA_VIEW.target));
  const isAnimatingRef = useRef(false);

  // Set initial OrbitControls target once mounted
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.target.set(...DEFAULT_CAMERA_VIEW.target);
      controlsRef.current.update();
    }
  }, []);

  // Trigger smooth camera animation whenever cameraGoal changes
  useEffect(() => {
    if (!cameraGoal) {
      isAnimatingRef.current = false;
      return;
    }
    goalPosVec.current.set(...cameraGoal.position);
    goalTargetVec.current.set(...cameraGoal.target);
    isAnimatingRef.current = true;
  }, [cameraGoal]);

  // Cancel automatic flight immediately when user interacts with OrbitControls
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const handleStart = () => {
      if (isAnimatingRef.current) {
        isAnimatingRef.current = false;
        clearCameraGoal();
      }
    };

    controls.addEventListener('start', handleStart);
    return () => {
      controls.removeEventListener('start', handleStart);
    };
  }, [clearCameraGoal]);

  useFrame((state, rawDelta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const delta = Math.min(rawDelta, 0.1);
    const cam = state.camera;

    if (isAnimatingRef.current) {
      const alpha = 1 - Math.exp(-5.8 * delta);
      cam.position.lerp(goalPosVec.current, alpha);
      controls.target.lerp(goalTargetVec.current, alpha);

      const posDist = cam.position.distanceTo(goalPosVec.current);
      const tgtDist = controls.target.distanceTo(goalTargetVec.current);

      if (posDist < 0.03 && tgtDist < 0.03) {
        cam.position.copy(goalPosVec.current);
        controls.target.copy(goalTargetVec.current);
        isAnimatingRef.current = false;
        clearCameraGoal();
      }
    }

    // Never allow camera to clip below the floor or target to drift outside office bounds
    if (cam.position.y < 0.45) {
      cam.position.setY(0.45);
    }
    controls.target.clamp(TARGET_MIN, TARGET_MAX);
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.075}
      rotateSpeed={0.75}
      zoomSpeed={0.9}
      panSpeed={0.8}
      minDistance={2.2}
      maxDistance={26}
      minPolarAngle={0.12}
      maxPolarAngle={Math.PI / 2 - 0.04}
    />
  );
}
