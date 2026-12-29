import * as THREE from 'three';

interface SavedMaterialState {
  transparent: boolean;
  opacity: number;
  depthWrite: boolean;
}

function hasXrayTargetAncestor(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur.userData?.xrayTarget === true) return true;
    cur = cur.parent;
  }
  return false;
}

/**
 * Toggles translucent X-Ray glass rendering on every mesh inside groups marked
 * with `userData={{ xrayTarget: true }}`, restoring original material properties
 * cleanly when disabled.
 */
export function applyXrayToObject(root: THREE.Object3D | null, enabled: boolean): void {
  if (!root) return;

  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    if (!hasXrayTargetAncestor(obj)) return;

    const mesh = obj as THREE.Mesh;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

    materials.forEach((mat) => {
      if (!mat) return;
      if (!mat.userData.__xrayOrig) {
        mat.userData.__xrayOrig = {
          transparent: mat.transparent,
          opacity: mat.opacity,
          depthWrite: mat.depthWrite,
        } satisfies SavedMaterialState;
      }

      const orig = mat.userData.__xrayOrig as SavedMaterialState;
      const nextTransparent = enabled ? true : orig.transparent;
      const nextOpacity = enabled ? 0.22 : orig.opacity;
      const nextDepthWrite = enabled ? false : orig.depthWrite;

      if (
        mat.transparent !== nextTransparent ||
        mat.opacity !== nextOpacity ||
        mat.depthWrite !== nextDepthWrite
      ) {
        const transparentChanged = mat.transparent !== nextTransparent;
        mat.transparent = nextTransparent;
        mat.opacity = nextOpacity;
        mat.depthWrite = nextDepthWrite;
        if (transparentChanged) {
          mat.needsUpdate = true;
        }
      }
    });
  });
}
