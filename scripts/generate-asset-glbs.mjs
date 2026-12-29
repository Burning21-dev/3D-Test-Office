#!/usr/bin/env node
/**
 * Generates lightweight, multi-part PBR binary glTF 2.0 (.glb) 3D models:
 *   - 23 office asset models into public/models/*.glb (covering 100% of KIR inventory types)
 *   - 1 full architectural room model into public/office.glb (matched to the 8 office photos,
 *     exported with named cutaway walls and furniture groups for X-Ray compatibility)
 *
 * Usage: node scripts/generate-asset-glbs.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const OUT_DIR = path.join(PUBLIC_DIR, 'models');

function hexToLinearRgb(hex) {
  const c = new THREE.Color(hex);
  return [
    Number(c.r.toFixed(4)),
    Number(c.g.toFixed(4)),
    Number(c.b.toFixed(4)),
  ];
}

function pad4(buf, padByte = 0) {
  const rem = buf.length % 4;
  if (rem === 0) return buf;
  return Buffer.concat([buf, Buffer.alloc(4 - rem, padByte)]);
}

/**
 * Serializes one or more named node groups ({ name, parts }) into a valid glTF 2.0 binary (.glb).
 * Supporting multiple named nodes lets public/office.glb expose separate walls & furniture
 * so the runtime can apply smart cutaway and X-Ray translucency cleanly.
 */
function buildGlbFromNodeGroups(sceneName, nodeGroups) {
  const materials = [];
  const matIndexMap = new Map();
  const bufferViews = [];
  const accessors = [];
  const meshes = [];
  const nodes = [];
  const binChunks = [];
  let byteOffset = 0;

  function getMaterialIndex({
    color = '#cccccc',
    roughness = 0.55,
    metalness = 0.08,
    emissive = null,
    emissiveIntensity = 1,
    opacity = 1,
  }) {
    const key = `${color}|${roughness}|${metalness}|${emissive ?? ''}|${emissiveIntensity}|${opacity}`;
    if (matIndexMap.has(key)) return matIndexMap.get(key);
    const rgb = hexToLinearRgb(color);
    const mat = {
      name: `mat_${materials.length}`,
      pbrMetallicRoughness: {
        baseColorFactor: [rgb[0], rgb[1], rgb[2], Number(opacity.toFixed(3))],
        metallicFactor: metalness,
        roughnessFactor: roughness,
      },
    };
    if (opacity < 0.999) {
      mat.alphaMode = 'BLEND';
    }
    if (emissive) {
      const e = hexToLinearRgb(emissive);
      mat.emissiveFactor = [
        Math.min(1, Number((e[0] * emissiveIntensity).toFixed(4))),
        Math.min(1, Number((e[1] * emissiveIntensity).toFixed(4))),
        Math.min(1, Number((e[2] * emissiveIntensity).toFixed(4))),
      ];
    }
    const idx = materials.length;
    materials.push(mat);
    matIndexMap.set(key, idx);
    return idx;
  }

  function appendBufferView(typedArray, target) {
    const raw = Buffer.from(
      typedArray.buffer,
      typedArray.byteOffset,
      typedArray.byteLength
    );
    const padded = pad4(raw, 0);
    const viewIndex = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset,
      byteLength: raw.length,
      ...(target ? { target } : {}),
    });
    binChunks.push(padded);
    byteOffset += padded.length;
    return viewIndex;
  }

  for (const group of nodeGroups) {
    // Group transformed geometries by material index so each node uses minimal draw calls & bytes
    const buckets = new Map();

    for (const part of group.parts) {
      const geom = part.geometry.clone();
      const matrix = new THREE.Matrix4();
      const quat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(
          part.rotation?.[0] ?? 0,
          part.rotation?.[1] ?? 0,
          part.rotation?.[2] ?? 0
        )
      );
      matrix.compose(
        new THREE.Vector3(
          part.position?.[0] ?? 0,
          part.position?.[1] ?? 0,
          part.position?.[2] ?? 0
        ),
        quat,
        new THREE.Vector3(
          part.scale?.[0] ?? 1,
          part.scale?.[1] ?? 1,
          part.scale?.[2] ?? 1
        )
      );
      geom.applyMatrix4(matrix);
      geom.computeVertexNormals();

      const posAttr = geom.getAttribute('position');
      const normAttr = geom.getAttribute('normal');
      const indexAttr = geom.getIndex();

      const matIdx = getMaterialIndex(part);
      let bucket = buckets.get(matIdx);
      if (!bucket) {
        bucket = { positions: [], normals: [], indices: [], vertexOffset: 0 };
        buckets.set(matIdx, bucket);
      }

      const vOffset = bucket.vertexOffset;
      const pArr = posAttr.array;
      const nArr = normAttr.array;
      for (let i = 0; i < pArr.length; i++) {
        bucket.positions.push(pArr[i]);
        bucket.normals.push(nArr[i]);
      }

      if (indexAttr) {
        const iArr = indexAttr.array;
        for (let i = 0; i < iArr.length; i++) {
          bucket.indices.push(iArr[i] + vOffset);
        }
      } else {
        for (let i = 0; i < posAttr.count; i++) {
          bucket.indices.push(i + vOffset);
        }
      }
      bucket.vertexOffset += posAttr.count;

      geom.dispose();
    }

    const primitives = [];
    for (const [materialIndex, bucket] of buckets.entries()) {
      const posArr = new Float32Array(bucket.positions);
      const normArr = new Float32Array(bucket.normals);

      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < posArr.length; i += 3) {
        if (posArr[i] < min[0]) min[0] = posArr[i];
        if (posArr[i + 1] < min[1]) min[1] = posArr[i + 1];
        if (posArr[i + 2] < min[2]) min[2] = posArr[i + 2];
        if (posArr[i] > max[0]) max[0] = posArr[i];
        if (posArr[i + 1] > max[1]) max[1] = posArr[i + 1];
        if (posArr[i + 2] > max[2]) max[2] = posArr[i + 2];
      }

      const posView = appendBufferView(posArr, 34962);
      const posAccessor = accessors.length;
      accessors.push({
        bufferView: posView,
        componentType: 5126,
        count: bucket.vertexOffset,
        type: 'VEC3',
        min,
        max,
      });

      const normView = appendBufferView(normArr, 34962);
      const normAccessor = accessors.length;
      accessors.push({
        bufferView: normView,
        componentType: 5126,
        count: bucket.vertexOffset,
        type: 'VEC3',
      });

      const useUint32 = bucket.vertexOffset > 65535;
      const idxArr = useUint32
        ? new Uint32Array(bucket.indices)
        : new Uint16Array(bucket.indices);
      const idxView = appendBufferView(idxArr, 34963);
      const indicesAccessor = accessors.length;
      accessors.push({
        bufferView: idxView,
        componentType: useUint32 ? 5125 : 5123,
        count: idxArr.length,
        type: 'SCALAR',
      });

      primitives.push({
        attributes: {
          POSITION: posAccessor,
          NORMAL: normAccessor,
        },
        indices: indicesAccessor,
        material: materialIndex,
      });
    }

    const meshIndex = meshes.length;
    meshes.push({ name: `${group.name}_mesh`, primitives });
    nodes.push({ name: group.name, mesh: meshIndex });
  }

  const binBuffer = Buffer.concat(binChunks);
  const gltfJson = {
    asset: {
      version: '2.0',
      generator: 'office-asset-map-glb-generator-v2',
    },
    scene: 0,
    scenes: [{ name: `${sceneName}_scene`, nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binBuffer.length }],
  };

  const jsonBuffer = pad4(Buffer.from(JSON.stringify(gltfJson), 'utf8'), 0x20);
  const totalLength = 12 + 8 + jsonBuffer.length + 8 + binBuffer.length;

  const header = Buffer.alloc(12);
  header.write('glTF', 0, 4, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);

  const jsonChunkHeader = Buffer.alloc(8);
  jsonChunkHeader.writeUInt32LE(jsonBuffer.length, 0);
  jsonChunkHeader.write('JSON', 4, 4, 'ascii');

  const binChunkHeader = Buffer.alloc(8);
  binChunkHeader.writeUInt32LE(binBuffer.length, 0);
  binChunkHeader.writeUInt32LE(0x004e4942, 4);

  return Buffer.concat([header, jsonChunkHeader, jsonBuffer, binChunkHeader, binBuffer]);
}

function buildGlbFromParts(name, parts) {
  return buildGlbFromNodeGroups(name, [{ name, parts }]);
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, seg = 18) => new THREE.CylinderGeometry(rt, rb, h, seg);

/** Transforms a list of parts by [tx, ty, tz] and rotY (radians) for composing room furniture. */
function transformParts(parts, [tx, ty, tz], rotY = 0) {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return parts.map((p) => {
    const px = p.position?.[0] ?? 0;
    const py = p.position?.[1] ?? 0;
    const pz = p.position?.[2] ?? 0;
    const rx = px * cos + pz * sin;
    const rz = -px * sin + pz * cos;
    return {
      ...p,
      position: [rx + tx, py + ty, rz + tz],
      rotation: [p.rotation?.[0] ?? 0, (p.rotation?.[1] ?? 0) + rotY, p.rotation?.[2] ?? 0],
    };
  });
}

// ============================================================================
// 23 OFFICE ASSET .GLB MODELS (100% KIR INVENTORY COVERAGE + PHOTO MATCHED)
// ============================================================================
const ASSET_MODELS = {
  // 1. Printer Multifungsi (Brother DCP-T720DW / Epson L3211 EcoTank)
  printer: [
    { geometry: box(0.45, 0.18, 0.36), position: [0, 0.092, 0], color: '#1b1f26', roughness: 0.42 },
    // Top ADF + flatbed lid
    { geometry: box(0.43, 0.032, 0.33), position: [0, 0.196, -0.005], color: '#272d38', roughness: 0.36 },
    { geometry: box(0.32, 0.014, 0.22), position: [-0.03, 0.215, -0.02], color: '#333b48', roughness: 0.4 },
    // Front angled control panel + LCD
    { geometry: box(0.25, 0.044, 0.042), position: [-0.06, 0.16, 0.18], rotation: [-0.45, 0, 0], color: '#12161c', roughness: 0.28 },
    { geometry: box(0.065, 0.024, 0.01), position: [-0.05, 0.165, 0.198], rotation: [-0.45, 0, 0], color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.55 },
    // Status buttons
    { geometry: cyl(0.008, 0.008, 0.008, 10), position: [0.02, 0.162, 0.198], rotation: [Math.PI / 2 - 0.45, 0, 0], color: '#10b981', emissive: '#10b981', emissiveIntensity: 0.5 },
    // EcoTank ink reservoir window
    { geometry: box(0.115, 0.115, 0.052), position: [0.16, 0.078, 0.176], color: '#14171d', roughness: 0.32 },
    { geometry: box(0.015, 0.058, 0.01), position: [0.128, 0.072, 0.203], color: '#0f172a' },
    { geometry: box(0.015, 0.052, 0.01), position: [0.15, 0.07, 0.203], color: '#06b6d4' },
    { geometry: box(0.015, 0.054, 0.01), position: [0.172, 0.071, 0.203], color: '#ec4899' },
    { geometry: box(0.015, 0.048, 0.01), position: [0.194, 0.068, 0.203], color: '#facc15' },
    // Rear paper feed + paper stack
    { geometry: box(0.24, 0.135, 0.016), position: [0, 0.248, -0.145], rotation: [-0.22, 0, 0], color: '#334155', roughness: 0.5 },
    { geometry: box(0.21, 0.165, 0.014), position: [0, 0.268, -0.125], rotation: [-0.22, 0, 0], color: '#f8fafc', roughness: 0.85 },
    // Lower paper cassette & output tray
    { geometry: box(0.27, 0.045, 0.02), position: [-0.04, 0.028, 0.184], color: '#2b313d', roughness: 0.45 },
    { geometry: box(0.26, 0.014, 0.145), position: [-0.04, 0.058, 0.228], color: '#334155', roughness: 0.45 },
    { geometry: box(0.21, 0.008, 0.12), position: [-0.04, 0.068, 0.232], color: '#ffffff', roughness: 0.85 },
  ],

  // 2. Meja Kerja Kayu 1/2 Biro (Dark Mahogany + Iconic Vibrant Green Desk Mat + 3 Drawers)
  meja: [
    // Mahogany tabletop with crisp bevel edge
    { geometry: box(1.32, 0.046, 0.72), position: [0, 0.74, 0], color: '#5b331e', roughness: 0.44 },
    // Signature vibrant emerald/office-green desk mat from the photos
    { geometry: box(1.18, 0.009, 0.58), position: [0, 0.768, 0.02], color: '#137a46', roughness: 0.58 },
    // Left side wood leg panel
    { geometry: box(0.052, 0.72, 0.66), position: [-0.615, 0.36, 0], color: '#492716', roughness: 0.54 },
    // Back modesty panel
    { geometry: box(1.22, 0.48, 0.03), position: [0, 0.44, -0.31], color: '#452414', roughness: 0.58 },
    // Right 3-drawer pedestal with keyhole & brushed handles
    { geometry: box(0.41, 0.7, 0.62), position: [0.425, 0.35, 0.015], color: '#502c1a', roughness: 0.52 },
    { geometry: box(0.365, 0.18, 0.016), position: [0.425, 0.56, 0.33], color: '#5d3420', roughness: 0.48 },
    { geometry: box(0.365, 0.18, 0.016), position: [0.425, 0.35, 0.33], color: '#5d3420', roughness: 0.48 },
    { geometry: box(0.365, 0.22, 0.016), position: [0.425, 0.13, 0.33], color: '#5d3420', roughness: 0.48 },
    { geometry: box(0.11, 0.016, 0.02), position: [0.425, 0.57, 0.345], color: '#d4d8df', metalness: 0.72, roughness: 0.24 },
    { geometry: box(0.11, 0.016, 0.02), position: [0.425, 0.36, 0.345], color: '#d4d8df', metalness: 0.72, roughness: 0.24 },
    { geometry: box(0.11, 0.016, 0.02), position: [0.425, 0.15, 0.345], color: '#d4d8df', metalness: 0.72, roughness: 0.24 },
    // Central lock cylinder on top drawer
    { geometry: cyl(0.011, 0.011, 0.01, 12), position: [0.56, 0.61, 0.34], rotation: [Math.PI / 2, 0, 0], color: '#cbd5e1', metalness: 0.8, roughness: 0.25 },
  ],

  // 3. Kursi Kerja Putar Tanganan (Indachi / Donati Swivel Chair from photos)
  kursi: [
    ...[0, 1, 2, 3, 4].map((i) => ({
      geometry: box(0.046, 0.032, 0.29),
      position: [Math.sin((i * 2 * Math.PI) / 5) * 0.145, 0.056, Math.cos((i * 2 * Math.PI) / 5) * 0.145],
      rotation: [0, (i * 2 * Math.PI) / 5, 0],
      color: '#1b1e24',
      roughness: 0.5,
    })),
    ...[0, 1, 2, 3, 4].map((i) => ({
      geometry: cyl(0.026, 0.026, 0.025, 12),
      position: [Math.sin((i * 2 * Math.PI) / 5) * 0.27, 0.026, Math.cos((i * 2 * Math.PI) / 5) * 0.27],
      rotation: [0, 0, Math.PI / 2],
      color: '#11141a',
      roughness: 0.72,
    })),
    { geometry: cyl(0.026, 0.032, 0.36, 14), position: [0, 0.24, 0], color: '#475569', metalness: 0.65, roughness: 0.3 },
    // Under-seat tilt mechanism
    { geometry: box(0.22, 0.045, 0.22), position: [0, 0.41, 0], color: '#181b20', roughness: 0.55 },
    // Contoured black fabric seat cushion
    { geometry: box(0.49, 0.078, 0.47), position: [0, 0.46, 0.01], color: '#20232a', roughness: 0.8 },
    // Curved spine & high ergonomic mesh/sponge backrest
    { geometry: box(0.085, 0.38, 0.036), position: [0, 0.6, -0.22], rotation: [-0.09, 0, 0], color: '#1b1e24', roughness: 0.48 },
    { geometry: box(0.46, 0.5, 0.058), position: [0, 0.79, -0.215], rotation: [-0.09, 0, 0], color: '#1d222a', roughness: 0.78 },
    // Loop armrests matching Indachi / Donati chairs in photos
    { geometry: box(0.034, 0.17, 0.034), position: [-0.245, 0.54, -0.02], color: '#262a32', roughness: 0.5 },
    { geometry: box(0.034, 0.17, 0.034), position: [0.245, 0.54, -0.02], color: '#262a32', roughness: 0.5 },
    { geometry: box(0.056, 0.03, 0.35), position: [-0.245, 0.635, 0.01], color: '#1a1d23', roughness: 0.65 },
    { geometry: box(0.056, 0.03, 0.35), position: [0.245, 0.635, 0.01], color: '#1a1d23', roughness: 0.65 },
  ],

  // 4. Mesin Ketik Manual Portable (11-13 Inci)
  'mesin-ketik': [
    { geometry: box(0.42, 0.095, 0.34), position: [0, 0.048, 0.01], color: '#cbd0c8', roughness: 0.48 },
    { geometry: box(0.38, 0.085, 0.16), position: [0, 0.125, -0.06], color: '#b7beb4', roughness: 0.45 },
    { geometry: box(0.34, 0.03, 0.15), position: [0, 0.095, 0.085], rotation: [0.22, 0, 0], color: '#23272f', roughness: 0.6 },
    ...[-0.045, 0.0, 0.045].flatMap((kz, rowIdx) =>
      [-0.13, -0.095, -0.06, -0.025, 0.01, 0.045, 0.08, 0.115].map((kx) => ({
        geometry: cyl(0.013, 0.014, 0.018, 10),
        position: [kx + (rowIdx % 2) * 0.008, 0.118 - rowIdx * 0.009, 0.055 + kz + 0.035],
        color: '#f5f5f4',
        roughness: 0.35,
      }))
    ),
    { geometry: box(0.16, 0.016, 0.024), position: [0, 0.095, 0.155], color: '#1f242c', roughness: 0.4 },
    { geometry: cyl(0.032, 0.032, 0.44, 16), position: [0, 0.185, -0.09], rotation: [0, 0, Math.PI / 2], color: '#181a1f', roughness: 0.55 },
    { geometry: cyl(0.038, 0.038, 0.03, 14), position: [-0.24, 0.185, -0.09], rotation: [0, 0, Math.PI / 2], color: '#334155', roughness: 0.4 },
    { geometry: cyl(0.038, 0.038, 0.03, 14), position: [0.24, 0.185, -0.09], rotation: [0, 0, Math.PI / 2], color: '#334155', roughness: 0.4 },
    { geometry: box(0.22, 0.18, 0.006), position: [0, 0.275, -0.11], rotation: [-0.18, 0, 0], color: '#ffffff', roughness: 0.88 },
  ],

  // 5. Hardisk Eksternal / Portable (Seagate)
  'hardisk-eksternal': [
    { geometry: box(0.14, 0.022, 0.2), position: [0, 0.012, 0], color: '#1b1f26', roughness: 0.45 },
    { geometry: box(0.134, 0.01, 0.194), position: [0, 0.026, 0], color: '#334155', metalness: 0.55, roughness: 0.32 },
    { geometry: box(0.135, 0.004, 0.018), position: [0, 0.032, -0.04], color: '#0f766e', roughness: 0.35 },
    { geometry: box(0.016, 0.006, 0.008), position: [0.042, 0.026, 0.098], color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 0.8 },
    { geometry: box(0.024, 0.014, 0.032), position: [0, 0.014, -0.115], color: '#0f172a', roughness: 0.5 },
    { geometry: cyl(0.005, 0.005, 0.07, 8), position: [0, 0.014, -0.16], rotation: [Math.PI / 2, 0, 0], color: '#1e293b', roughness: 0.65 },
  ],

  // 6. Kamera DSLR / Mirrorless
  kamera: [
    { geometry: box(0.2, 0.13, 0.095), position: [0, 0.068, -0.02], color: '#1c2026', roughness: 0.45 },
    { geometry: box(0.052, 0.125, 0.055), position: [-0.078, 0.065, 0.03], color: '#14171c', roughness: 0.72 },
    { geometry: box(0.078, 0.042, 0.08), position: [0.008, 0.15, -0.018], color: '#242933', roughness: 0.42 },
    { geometry: box(0.032, 0.008, 0.032), position: [0.008, 0.174, -0.015], color: '#cbd5e1', metalness: 0.75, roughness: 0.25 },
    { geometry: cyl(0.018, 0.018, 0.016, 14), position: [-0.055, 0.14, -0.01], color: '#334155', metalness: 0.4, roughness: 0.35 },
    { geometry: cyl(0.01, 0.01, 0.012, 12), position: [-0.076, 0.132, 0.032], color: '#94a3b8', metalness: 0.7, roughness: 0.25 },
    { geometry: cyl(0.052, 0.054, 0.075, 22), position: [0.012, 0.068, 0.055], rotation: [Math.PI / 2, 0, 0], color: '#181b20', roughness: 0.42 },
    { geometry: cyl(0.055, 0.055, 0.022, 22), position: [0.012, 0.068, 0.088], rotation: [Math.PI / 2, 0, 0], color: '#2c323c', roughness: 0.7 },
    { geometry: cyl(0.048, 0.05, 0.045, 22), position: [0.012, 0.068, 0.118], rotation: [Math.PI / 2, 0, 0], color: '#15181d', roughness: 0.35 },
    { geometry: cyl(0.05, 0.05, 0.006, 22), position: [0.012, 0.068, 0.132], rotation: [Math.PI / 2, 0, 0], color: '#dc2626', roughness: 0.3 },
    { geometry: cyl(0.038, 0.038, 0.006, 20), position: [0.012, 0.068, 0.141], rotation: [Math.PI / 2, 0, 0], color: '#1e3a5f', metalness: 0.7, roughness: 0.1 },
    { geometry: box(0.1, 0.072, 0.008), position: [0.02, 0.062, -0.069], color: '#1e293b', roughness: 0.2 },
  ],

  // 7. UPS (ICA CE 1200 Line Interactive)
  ups: [
    { geometry: box(0.145, 0.26, 0.34), position: [0, 0.135, 0], color: '#191d24', roughness: 0.45 },
    { geometry: box(0.13, 0.235, 0.018), position: [0, 0.138, 0.172], color: '#242a34', roughness: 0.3 },
    { geometry: box(0.068, 0.046, 0.01), position: [0, 0.19, 0.181], color: '#0ea5e9', emissive: '#0284c7', emissiveIntensity: 0.65 },
    { geometry: cyl(0.014, 0.014, 0.01, 14), position: [0, 0.125, 0.182], rotation: [Math.PI / 2, 0, 0], color: '#334155', roughness: 0.35 },
    { geometry: box(0.022, 0.007, 0.008), position: [0, 0.095, 0.182], color: '#10b981', emissive: '#10b981', emissiveIntensity: 0.85 },
    ...[-0.03, -0.015, 0, 0.015].map((vy) => ({
      geometry: box(0.1, 0.006, 0.008),
      position: [0, 0.055 + vy, 0.182],
      color: '#111419',
      roughness: 0.6,
    })),
    { geometry: box(0.12, 0.01, 0.3), position: [0, 0.005, 0], color: '#0f1116', roughness: 0.85 },
  ],

  // 8. CPU Tower
  cpu: [
    { geometry: box(0.21, 0.44, 0.45), position: [0, 0.23, 0], color: '#1e222a', roughness: 0.44 },
    { geometry: box(0.2, 0.425, 0.02), position: [0, 0.23, 0.23], color: '#282e38', roughness: 0.35 },
    { geometry: box(0.165, 0.2, 0.01), position: [0, 0.135, 0.242], color: '#15181e', roughness: 0.68 },
    { geometry: box(0.165, 0.042, 0.008), position: [0, 0.385, 0.242], color: '#181c23', roughness: 0.4 },
    { geometry: box(0.165, 0.026, 0.008), position: [0, 0.335, 0.242], color: '#1c2129', roughness: 0.4 },
    { geometry: cyl(0.014, 0.014, 0.008, 14), position: [0.06, 0.285, 0.243], rotation: [Math.PI / 2, 0, 0], color: '#0ea5e9', emissive: '#0ea5e9', emissiveIntensity: 0.7 },
    { geometry: box(0.018, 0.008, 0.008), position: [-0.05, 0.285, 0.243], color: '#2563eb' },
    { geometry: box(0.018, 0.008, 0.008), position: [-0.02, 0.285, 0.243], color: '#2563eb' },
    ...[[-0.08, -0.18], [0.08, -0.18], [-0.08, 0.18], [0.08, 0.18]].map(([fx, fz]) => ({
      geometry: cyl(0.018, 0.02, 0.016, 10),
      position: [fx, 0.008, fz],
      color: '#0f1115',
      roughness: 0.85,
    })),
  ],

  // 9. Monitor LCD / LED (LG)
  monitor: [
    { geometry: box(0.24, 0.014, 0.17), position: [0, 0.007, 0.01], color: '#cbd5e1', metalness: 0.55, roughness: 0.3 },
    { geometry: box(0.065, 0.19, 0.028), position: [0, 0.105, -0.02], rotation: [0.1, 0, 0], color: '#94a3b8', metalness: 0.5, roughness: 0.32 },
    { geometry: box(0.58, 0.35, 0.024), position: [0, 0.31, 0.01], color: '#171b22', roughness: 0.35 },
    { geometry: box(0.34, 0.2, 0.026), position: [0, 0.29, -0.012], color: '#20252f', roughness: 0.45 },
    { geometry: box(0.552, 0.314, 0.004), position: [0, 0.316, 0.022], color: '#1e3a5f', emissive: '#1d4ed8', emissiveIntensity: 0.28, roughness: 0.15 },
    { geometry: box(0.58, 0.018, 0.026), position: [0, 0.144, 0.01], color: '#1f2530', roughness: 0.38 },
    { geometry: box(0.014, 0.005, 0.006), position: [0.24, 0.144, 0.024], color: '#10b981', emissive: '#10b981', emissiveIntensity: 0.9 },
  ],

  // ==================== 14 NEW KIR .GLB MODELS ====================

  // 10. Ozonizer / Air Purifier (Tall white cylinder with dark top vent — seen in photos 4, 7, 8!)
  ozonizer: [
    // Rubber floor base
    { geometry: cyl(0.145, 0.155, 0.03, 24), position: [0, 0.015, 0], color: '#334155', roughness: 0.7 },
    // Main tall white cylindrical purifier tower
    { geometry: cyl(0.15, 0.15, 0.52, 26), position: [0, 0.29, 0], color: '#f1f5f9', roughness: 0.32 },
    // Lower intake perforated band
    { geometry: cyl(0.153, 0.153, 0.14, 24), position: [0, 0.13, 0], color: '#dbe3ec', roughness: 0.55 },
    // Dark charcoal top collar & exhaust grille (matching the real unit in photos 4, 7, 8!)
    { geometry: cyl(0.152, 0.152, 0.065, 24), position: [0, 0.575, 0], color: '#1e242c', roughness: 0.42 },
    { geometry: cyl(0.125, 0.125, 0.015, 22), position: [0, 0.61, 0], color: '#111419', roughness: 0.6 },
    // Glowing air-quality OLED ring on front upper face
    { geometry: cyl(0.034, 0.034, 0.01, 18), position: [0, 0.44, 0.148], rotation: [Math.PI / 2, 0, 0], color: '#111827', roughness: 0.25 },
    { geometry: cyl(0.022, 0.022, 0.012, 16), position: [0, 0.44, 0.15], rotation: [Math.PI / 2, 0, 0], color: '#10b981', emissive: '#10b981', emissiveIntensity: 0.75 },
  ],

  // 11. Scanner Dokumen ADF (Plustek PS 396 — seen on top of center partition in photos 4, 7, 8!)
  scanner: [
    // Compact white/light-grey main scanner base
    { geometry: box(0.28, 0.115, 0.17), position: [0, 0.058, 0], color: '#eceff3', roughness: 0.38 },
    // Darker slate front faceplate & exit slot
    { geometry: box(0.26, 0.078, 0.018), position: [0, 0.056, 0.086], color: '#334155', roughness: 0.42 },
    { geometry: box(0.22, 0.014, 0.016), position: [0, 0.032, 0.092], color: '#0f172a', roughness: 0.6 },
    // Blue/green scan action button + status LED
    { geometry: box(0.026, 0.022, 0.012), position: [0.095, 0.075, 0.094], color: '#0284c7', emissive: '#0284c7', emissiveIntensity: 0.45 },
    { geometry: box(0.012, 0.008, 0.01), position: [0.065, 0.075, 0.094], color: '#10b981', emissive: '#10b981', emissiveIntensity: 0.75 },
    // Angled rear ADF input chute + stack of documents
    { geometry: box(0.23, 0.15, 0.014), position: [0, 0.165, -0.075], rotation: [-0.36, 0, 0], color: '#d8dee6', roughness: 0.45 },
    { geometry: box(0.195, 0.17, 0.012), position: [0, 0.185, -0.056], rotation: [-0.36, 0, 0], color: '#ffffff', roughness: 0.85 },
    // Front fold-out document catch tray
    { geometry: box(0.22, 0.01, 0.13), position: [0, 0.018, 0.145], rotation: [0.1, 0, 0], color: '#dfe5ec', roughness: 0.45 },
  ],

  // 12. PC All-in-One (Asus EETOP / Lenovo IdeaCentre AIO + Keyboard & Mouse)
  'pc-aio': [
    // Sculpted silver metallic base + angled stand
    { geometry: box(0.25, 0.014, 0.16), position: [0, 0.007, -0.05], color: '#cbd5e1', metalness: 0.65, roughness: 0.25 },
    { geometry: box(0.075, 0.19, 0.024), position: [0, 0.105, -0.08], rotation: [0.14, 0, 0], color: '#94a3b8', metalness: 0.6, roughness: 0.28 },
    // All-in-One slim white/silver enclosure
    { geometry: box(0.56, 0.36, 0.032), position: [0, 0.305, -0.055], color: '#eef2f6', roughness: 0.3 },
    // Lower fabric speaker chin bar
    { geometry: box(0.56, 0.044, 0.034), position: [0, 0.145, -0.055], color: '#cfd7e2', roughness: 0.55 },
    // Frameless glass active display
    { geometry: box(0.535, 0.295, 0.006), position: [0, 0.328, -0.038], color: '#1b314f', emissive: '#1d4ed8', emissiveIntensity: 0.26, roughness: 0.14 },
    // Webcam dot on top bezel
    { geometry: cyl(0.006, 0.006, 0.008, 10), position: [0, 0.478, -0.038], rotation: [Math.PI / 2, 0, 0], color: '#111827' },
    // Wireless keyboard & mouse in front
    { geometry: box(0.41, 0.016, 0.13), position: [-0.05, 0.008, 0.17], color: '#1f242d', roughness: 0.48 },
    { geometry: box(0.38, 0.006, 0.095), position: [-0.05, 0.018, 0.168], color: '#333a47', roughness: 0.6 },
    { geometry: box(0.062, 0.024, 0.105), position: [0.22, 0.012, 0.175], color: '#1f242d', roughness: 0.42 },
  ],

  // 13. Notebook / Laptop (Dell Inspiron Silver)
  laptop: [
    // Aluminum lower base deck
    { geometry: box(0.36, 0.016, 0.245), position: [0, 0.008, 0.02], color: '#cbd5e1', metalness: 0.5, roughness: 0.32 },
    // Recessed dark keyboard + trackpad
    { geometry: box(0.31, 0.004, 0.115), position: [0, 0.017, -0.01], color: '#1f242d', roughness: 0.58 },
    { geometry: box(0.095, 0.003, 0.062), position: [0, 0.017, 0.09], color: '#94a3b8', metalness: 0.35, roughness: 0.35 },
    // Open angled display lid
    { geometry: box(0.36, 0.235, 0.011), position: [0, 0.125, -0.112], rotation: [-0.24, 0, 0], color: '#b9c4d1', metalness: 0.5, roughness: 0.3 },
    // Slim dark display bezel + illuminated screen
    { geometry: box(0.346, 0.222, 0.004), position: [0, 0.125, -0.105], rotation: [-0.24, 0, 0], color: '#14181f', roughness: 0.25 },
    { geometry: box(0.32, 0.195, 0.003), position: [0, 0.128, -0.102], rotation: [-0.24, 0, 0], color: '#274569', emissive: '#2563eb', emissiveIntensity: 0.26, roughness: 0.14 },
  ],

  // 14. Partisi / Sekat Meja Kerja (Dark Espresso Spine + Frosted White Acrylic Side Wing)
  partisi: [
    // Main espresso wooden divider body (matched to central spine in all 8 photos)
    { geometry: box(1.4, 1.14, 0.22), position: [0, 0.57, 0], color: '#3c2317', roughness: 0.5 },
    // Top espresso counter cap ledge
    { geometry: box(1.46, 0.04, 0.28), position: [0, 1.16, 0], color: '#4d2e1f', roughness: 0.44 },
    // Side aluminum trim posts
    { geometry: box(0.032, 1.14, 0.23), position: [-0.7, 0.57, 0], color: '#94a3b8', metalness: 0.6, roughness: 0.32 },
    { geometry: box(0.032, 1.14, 0.23), position: [0.7, 0.57, 0], color: '#94a3b8', metalness: 0.6, roughness: 0.32 },
    // Frosted white acrylic desk privacy wing (as seen between desks in photos 1-3, 5-6)
    { geometry: box(0.026, 0.42, 0.56), position: [0, 0.96, 0.38], color: '#edf2f7', roughness: 0.42 },
    { geometry: box(0.036, 0.035, 0.57), position: [0, 0.755, 0.38], color: '#64748b', metalness: 0.5, roughness: 0.35 },
  ],

  // 15. Lemari Kayu / Lemari Arsip Sliding Custom (Espresso + Cream Ribbed Sliding Doors)
  'lemari-kayu': [
    // Main dark espresso wood carcass
    { geometry: box(1.56, 2.15, 0.56), position: [0, 1.075, 0], color: '#3b261d', roughness: 0.54 },
    // Upper transom cupboard doors with silver vertical handles
    { geometry: box(0.73, 0.38, 0.022), position: [-0.38, 1.9, 0.285], color: '#472e23', roughness: 0.48 },
    { geometry: box(0.73, 0.38, 0.022), position: [0.38, 1.9, 0.285], color: '#472e23', roughness: 0.48 },
    { geometry: box(0.018, 0.12, 0.02), position: [-0.06, 1.9, 0.302], color: '#d4d8df', metalness: 0.72, roughness: 0.25 },
    { geometry: box(0.018, 0.12, 0.02), position: [0.06, 1.9, 0.302], color: '#d4d8df', metalness: 0.72, roughness: 0.25 },
    // Two cream-beige horizontal-grooved sliding doors (signature wardrobe look!)
    { geometry: box(0.74, 1.62, 0.032), position: [-0.37, 0.85, 0.285], color: '#e2d7be', roughness: 0.52 },
    { geometry: box(0.74, 1.62, 0.032), position: [0.37, 0.85, 0.268], color: '#d8ccb2', roughness: 0.52 },
    // Horizontal panel grooves
    ...[-0.4, 0, 0.4].map((gy) => ({
      geometry: box(1.46, 0.012, 0.01),
      position: [0, 0.85 + gy, 0.304],
      color: '#c2b396',
      roughness: 0.7,
    })),
    // Recessed aluminum vertical pull handles
    { geometry: box(0.028, 0.24, 0.012), position: [-0.67, 0.86, 0.305], color: '#cbd5e1', metalness: 0.7, roughness: 0.28 },
    { geometry: box(0.028, 0.24, 0.012), position: [0.67, 0.86, 0.288], color: '#cbd5e1', metalness: 0.7, roughness: 0.28 },
  ],

  // 16. Lemari Kabinet Atas (Wall-Mounted Overhead Dark Charcoal Cabinet from left wall in photos!)
  'lemari-atas': [
    { geometry: box(1.85, 0.68, 0.4), position: [0, 0.34, 0], color: '#2b2d30', roughness: 0.46 },
    // 4 matte charcoal doors with crisp shadow grooves
    ...[-0.68, -0.23, 0.23, 0.68].map((dx) => ({
      geometry: box(0.435, 0.64, 0.02),
      position: [dx, 0.34, 0.205],
      color: '#34373c',
      roughness: 0.42,
    })),
    // Under-cabinet recessed bottom rail
    { geometry: box(1.82, 0.025, 0.38), position: [0, 0.012, 0], color: '#1b1d20', roughness: 0.6 },
  ],

  // 17. Rak / Lemari Buku Arsip Dinamis (Natural Oak & Espresso Open Archive Shelving)
  'rak-arsip': [
    // Dark-espresso upright side & center stiles
    { geometry: box(0.06, 1.55, 0.36), position: [-0.75, 0.775, 0], color: '#3c261c', roughness: 0.56 },
    { geometry: box(0.06, 1.55, 0.36), position: [0, 0.775, 0], color: '#3c261c', roughness: 0.56 },
    { geometry: box(0.06, 1.55, 0.36), position: [0.75, 0.775, 0], color: '#3c261c', roughness: 0.56 },
    // Back stabilizer panel
    { geometry: box(1.5, 1.52, 0.02), position: [0, 0.77, -0.17], color: '#e9dfc9', roughness: 0.72 },
    // 4 warm oak horizontal shelves
    ...[0.12, 0.56, 1.02, 1.48].map((sy) => ({
      geometry: box(1.56, 0.042, 0.38),
      position: [0, sy, 0.01],
      color: '#c99c69',
      roughness: 0.5,
    })),
    // Colorful archive box files / ordner binders on shelves
    { geometry: box(0.08, 0.3, 0.26), position: [-0.56, 0.73, 0], color: '#2563eb', roughness: 0.65 },
    { geometry: box(0.08, 0.3, 0.26), position: [-0.46, 0.73, 0], color: '#1d4ed8', roughness: 0.65 },
    { geometry: box(0.08, 0.3, 0.26), position: [-0.36, 0.73, 0], color: '#dc2626', roughness: 0.65 },
    { geometry: box(0.08, 0.3, 0.26), position: [0.24, 1.19, 0], color: '#0f766e', roughness: 0.65 },
    { geometry: box(0.08, 0.3, 0.26), position: [0.34, 1.19, 0], color: '#d97706', roughness: 0.65 },
    { geometry: box(0.24, 0.22, 0.26), position: [0.54, 1.15, 0], color: '#b48a5a', roughness: 0.8 },
  ],

  // 18. Filing Cabinet Besi (4-Drawer Steel Filing Cabinet)
  'filing-cabinet': [
    // Heavy-gauge grey steel body
    { geometry: box(0.48, 1.34, 0.62), position: [0, 0.67, 0], color: '#78828e', metalness: 0.35, roughness: 0.42 },
    // 4 drawer fronts + aluminum recessed pull bars + label card holders
    ...[-0.45, -0.15, 0.15, 0.45].flatMap((dy) => [
      { geometry: box(0.43, 0.265, 0.02), position: [0, 0.67 + dy, 0.312], color: '#8993a0', metalness: 0.32, roughness: 0.4 },
      { geometry: box(0.14, 0.022, 0.018), position: [0, 0.735 + dy, 0.326], color: '#cbd5e1', metalness: 0.72, roughness: 0.25 },
      { geometry: box(0.085, 0.042, 0.008), position: [0, 0.665 + dy, 0.323], color: '#f8fafc', roughness: 0.6 },
    ]),
    // Top-right central lock cylinder
    { geometry: cyl(0.012, 0.012, 0.012, 12), position: [0.18, 1.28, 0.316], rotation: [Math.PI / 2, 0, 0], color: '#e2e8f0', metalness: 0.8, roughness: 0.22 },
  ],

  // 19. AC Split Wall Mounted (Panasonic 2 PK)
  'ac-split': [
    // Clean white indoor AC housing
    { geometry: box(1.06, 0.31, 0.24), position: [0, 0.16, 0], color: '#f8fafc', roughness: 0.3 },
    // Sculpted upper front intake flap
    { geometry: box(1.04, 0.18, 0.02), position: [0, 0.22, 0.125], color: '#ffffff', roughness: 0.25 },
    // Horizontal chrome brand accent strip
    { geometry: box(1.02, 0.014, 0.012), position: [0, 0.125, 0.126], color: '#cbd5e1', metalness: 0.65, roughness: 0.25 },
    // Recessed dark discharge cavity + white air louver vane
    { geometry: box(0.94, 0.068, 0.03), position: [0, 0.058, 0.112], color: '#1e293b', roughness: 0.55 },
    { geometry: box(0.92, 0.014, 0.055), position: [0, 0.048, 0.132], rotation: [0.35, 0, 0], color: '#f1f5f9', roughness: 0.35 },
    // Green power & Nanoe status LEDs
    { geometry: box(0.025, 0.012, 0.008), position: [0.4, 0.175, 0.134], color: '#10b981', emissive: '#10b981', emissiveIntensity: 0.9 },
    { geometry: box(0.018, 0.012, 0.008), position: [0.36, 0.175, 0.134], color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 0.65 },
  ],

  // 20. Dispenser Galon Bawah (Polytron PWC 778WUV from pantry corner in photos!)
  dispenser: [
    // Tall white vertical body
    { geometry: box(0.35, 1.04, 0.36), position: [0, 0.52, 0], color: '#f8fafc', roughness: 0.32 },
    // Glossy black glass upper control & spigot niche
    { geometry: box(0.31, 0.34, 0.022), position: [0, 0.78, 0.178], color: '#181c24', roughness: 0.2 },
    // 3 push-button water taps (hot red, normal white, cold blue)
    { geometry: box(0.035, 0.035, 0.022), position: [-0.075, 0.88, 0.194], color: '#ef4444', roughness: 0.35 },
    { geometry: box(0.035, 0.035, 0.022), position: [0, 0.88, 0.194], color: '#e2e8f0', roughness: 0.35 },
    { geometry: box(0.035, 0.035, 0.022), position: [0.075, 0.88, 0.194], color: '#3b82f6', roughness: 0.35 },
    // Drip tray shelf
    { geometry: box(0.28, 0.02, 0.075), position: [0, 0.61, 0.215], color: '#334155', roughness: 0.4 },
    // Bottom-loading gallon cabinet door seam & accent trim
    { geometry: box(0.31, 0.48, 0.018), position: [0, 0.29, 0.178], color: '#eef2f6', roughness: 0.36 },
    { geometry: box(0.08, 0.014, 0.014), position: [0.1, 0.5, 0.192], color: '#94a3b8', metalness: 0.6, roughness: 0.3 },
  ],

  // 21. Vertikal / Roller Blind Jendela (Sage-Green Office Roller Blind from right windows!)
  'roller-blind': [
    // Aluminum top cassette roller tube & mounting brackets
    { geometry: box(1.38, 0.068, 0.072), position: [0, 1.32, 0], color: '#e2e8f0', metalness: 0.45, roughness: 0.35 },
    { geometry: box(0.03, 0.08, 0.085), position: [-0.69, 1.32, 0], color: '#64748b', metalness: 0.5, roughness: 0.4 },
    { geometry: box(0.03, 0.08, 0.085), position: [0.69, 1.32, 0], color: '#64748b', metalness: 0.5, roughness: 0.4 },
    // Sage-green sunscreen fabric sheet
    { geometry: box(1.32, 1.18, 0.012), position: [0, 0.7, 0.02], color: '#b7c8a6', roughness: 0.86 },
    // Subtle horizontal fabric ribs
    ...[-0.3, 0, 0.3].map((ry) => ({
      geometry: box(1.32, 0.008, 0.015),
      position: [0, 0.7 + ry, 0.02],
      color: '#a3b690',
      roughness: 0.85,
    })),
    // Weighted aluminum bottom bar
    { geometry: box(1.34, 0.032, 0.024), position: [0, 0.1, 0.02], color: '#cbd5e1', metalness: 0.4, roughness: 0.38 },
    // Side pull cord & weight
    { geometry: cyl(0.004, 0.004, 0.85, 8), position: [0.67, 0.86, 0.025], color: '#f8fafc', roughness: 0.6 },
    { geometry: cyl(0.012, 0.012, 0.055, 10), position: [0.67, 0.42, 0.025], color: '#e2e8f0', roughness: 0.4 },
  ],

  // 22. Kursi Besi / Metal Kantor (Yesnice 4-Leg Static Steel Frame Chair)
  'kursi-besi': [
    // Chrome/steel 4 tubular legs
    ...[[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]].map(([lx, lz]) => ({
      geometry: cyl(0.014, 0.014, 0.44, 10),
      position: [lx, 0.22, lz],
      color: '#cbd5e1',
      metalness: 0.78,
      roughness: 0.24,
    })),
    // Under-seat tubular crossbars
    { geometry: box(0.42, 0.02, 0.02), position: [0, 0.41, 0.2], color: '#94a3b8', metalness: 0.7, roughness: 0.28 },
    { geometry: box(0.42, 0.02, 0.02), position: [0, 0.41, -0.2], color: '#94a3b8', metalness: 0.7, roughness: 0.28 },
    // Upholstered black sponge seat cushion
    { geometry: box(0.45, 0.068, 0.44), position: [0, 0.46, 0], color: '#1f232a', roughness: 0.82 },
    // Twin vertical chrome backrest rails
    { geometry: cyl(0.013, 0.013, 0.38, 10), position: [-0.15, 0.63, -0.21], rotation: [-0.08, 0, 0], color: '#cbd5e1', metalness: 0.78, roughness: 0.24 },
    { geometry: cyl(0.013, 0.013, 0.38, 10), position: [0.15, 0.63, -0.21], rotation: [-0.08, 0, 0], color: '#cbd5e1', metalness: 0.78, roughness: 0.24 },
    // Padded backrest cushion
    { geometry: box(0.43, 0.32, 0.055), position: [0, 0.74, -0.22], rotation: [-0.08, 0, 0], color: '#242830', roughness: 0.8 },
  ],

  // 23. Meja Telepon / Meja Knap (Compact Mahogany Side Stand + Office Desk Phone)
  'meja-telepon': [
    // Compact mahogany top
    { geometry: box(0.56, 0.036, 0.48), position: [0, 0.68, 0], color: '#5b331e', roughness: 0.46 },
    // Upper drawer housing + silver knob
    { geometry: box(0.5, 0.14, 0.42), position: [0, 0.59, 0], color: '#4d2a18', roughness: 0.54 },
    { geometry: box(0.44, 0.1, 0.014), position: [0, 0.59, 0.214], color: '#5e3521', roughness: 0.48 },
    { geometry: box(0.08, 0.014, 0.018), position: [0, 0.59, 0.228], color: '#cbd5e1', metalness: 0.7, roughness: 0.25 },
    // 4 square wooden legs
    ...[[-0.23, -0.19], [0.23, -0.19], [-0.23, 0.19], [0.23, 0.19]].map(([lx, lz]) => ({
      geometry: box(0.04, 0.66, 0.04),
      position: [lx, 0.33, lz],
      color: '#462514',
      roughness: 0.56,
    })),
    // Lower storage shelf
    { geometry: box(0.48, 0.026, 0.4), position: [0, 0.18, 0], color: '#542f1c', roughness: 0.54 },
    // Office PABX telephone sitting on top
    { geometry: box(0.18, 0.055, 0.19), position: [0.02, 0.725, 0], rotation: [0.15, 0, 0], color: '#1e222a', roughness: 0.4 },
    { geometry: box(0.048, 0.036, 0.2), position: [-0.045, 0.76, 0], color: '#272c36', roughness: 0.38 },
  ],
};

// ============================================================================
// FULL ARCHITECTURAL ROOM MODEL (public/office.glb) MATCHING ALL 8 NEW PHOTOS
// ============================================================================
function buildOfficeRoomGlb() {
  const ROOM_W = 8.0;
  const ROOM_L = 11.0;
  const WALL_H = 3.0;
  const WALL_T = 0.14;

  const floorParts = [
    // Architectural plinth + glossy off-white tiled floor slab
    { geometry: box(ROOM_W + 0.36, 0.2, ROOM_L + 0.36), position: [0, -0.1, 0], color: '#e5e7eb', roughness: 0.85 },
    { geometry: box(ROOM_W, 0.01, ROOM_L), position: [0, 0.005, 0], color: '#f3f5f8', roughness: 0.32 },
    // Perimeter cutaway curbs (always visible)
    { geometry: box(WALL_T, 0.2, ROOM_L + WALL_T * 2), position: [-ROOM_W / 2 - WALL_T / 2, 0.1, 0], color: '#cbd5e1', roughness: 0.7 },
    { geometry: box(WALL_T, 0.2, ROOM_L + WALL_T * 2), position: [ROOM_W / 2 + WALL_T / 2, 0.1, 0], color: '#cbd5e1', roughness: 0.7 },
    { geometry: box(ROOM_W, 0.2, WALL_T), position: [0, 0.1, -ROOM_L / 2 - WALL_T / 2], color: '#cbd5e1', roughness: 0.7 },
    { geometry: box(ROOM_W, 0.2, WALL_T), position: [0, 0.1, ROOM_L / 2 + WALL_T / 2], color: '#cbd5e1', roughness: 0.7 },
  ];

  // Wall -X (Left wall: cream lower paneling, dark-charcoal overhead cabinets, glass double entry door)
  const wallNegXParts = [
    { geometry: box(WALL_T, WALL_H, ROOM_L), position: [-ROOM_W / 2 - WALL_T / 2, WALL_H / 2, 0], color: '#ede5d5', roughness: 0.78 },
    { geometry: box(0.14, 0.14, ROOM_L), position: [-ROOM_W / 2 + 0.06, WALL_H - 0.07, 0], color: '#f8fafc', roughness: 0.6 },
    // Dark charcoal overhead cabinet bank (7 doors)
    { geometry: box(0.42, 0.72, 7.9), position: [-ROOM_W / 2 + 0.22, 2.48, 0.85], color: '#2b2d30', roughness: 0.48 },
    ...[-3.0, -2.0, -1.0, 0, 1.0, 2.0, 3.0].map((dz) => ({
      geometry: box(0.012, 0.68, 0.016),
      position: [-ROOM_W / 2 + 0.435, 2.48, 0.85 + dz],
      color: '#181a1d',
      roughness: 0.7,
    })),
    // Double glass entry doorway at far-left
    { geometry: box(0.08, 2.3, 1.35), position: [-ROOM_W / 2 + 0.03, 1.15, -4.15], color: '#3f2b22', roughness: 0.55 },
    { geometry: box(0.05, 2.0, 1.12), position: [-ROOM_W / 2 + 0.05, 1.1, -4.15], color: '#d9e4ec', roughness: 0.25 },
  ];

  // Wall -Z (Far wall: entry partition, open oak shelves + round clock, Kasubag brown-cream striped trophy wall)
  const wallNegZParts = [
    { geometry: box(ROOM_W, WALL_H, WALL_T), position: [0, WALL_H / 2, -ROOM_L / 2 - WALL_T / 2], color: '#ede5d5', roughness: 0.78 },
    { geometry: box(ROOM_W, 0.14, 0.14), position: [0, WALL_H - 0.07, -ROOM_L / 2 + 0.06], color: '#f8fafc', roughness: 0.6 },
    // Entry privacy partition with frosted glass cutout
    { geometry: box(0.1, 2.6, 1.28), position: [-2.68, 1.3, -4.82], color: '#432e25', roughness: 0.55 },
    { geometry: box(0.11, 0.56, 0.42), position: [-2.67, 1.86, -4.7], color: '#e6eef4', roughness: 0.2 },
    // Center round white wall clock
    { geometry: cyl(0.22, 0.22, 0.04, 20), position: [0.55, 2.52, -ROOM_L / 2 + 0.03], rotation: [Math.PI / 2, 0, 0], color: '#f8fafc', roughness: 0.4 },
    // Open oak archive bookshelf above back desks
    { geometry: box(2.95, 0.05, 0.36), position: [0.55, 1.64, -ROOM_L / 2 + 0.2], color: '#c99c69', roughness: 0.52 },
    { geometry: box(2.95, 0.05, 0.36), position: [0.55, 1.28, -ROOM_L / 2 + 0.2], color: '#c99c69', roughness: 0.52 },
    ...[-0.85, 0.55, 1.95].map((rx) => ({
      geometry: box(0.07, 1.65, 0.34),
      position: [rx, 0.92, -ROOM_L / 2 + 0.2],
      color: '#3c261c',
      roughness: 0.6,
    })),
    // Kasubag signature brown & cream striped trophy backdrop (right-far corner, clearly seen in photos 1-3, 5-6)
    { geometry: box(1.62, 2.68, 0.32), position: [3.12, 1.34, -ROOM_L / 2 + 0.18], color: '#422a1e', roughness: 0.52 },
    ...[-0.95, -0.7, -0.45, -0.2, 0.05].map((sy) => ({
      geometry: box(1.5, 0.12, 0.015),
      position: [3.12, 1.34 + sy, -ROOM_L / 2 + 0.35],
      color: '#ede4d3',
      roughness: 0.6,
    })),
    { geometry: box(1.44, 0.58, 0.18), position: [3.12, 1.98, -ROOM_L / 2 + 0.28], color: '#2f1d14', roughness: 0.65 },
    ...[-0.4, 0, 0.4].map((tx) => ({
      geometry: cyl(0.04, 0.05, 0.24, 10),
      position: [3.12 + tx, 1.84, -ROOM_L / 2 + 0.3],
      color: '#d4a74b',
      metalness: 0.65,
      roughness: 0.3,
    })),
  ];

  // Wall +X (Right wall: wide windows, sage-green roller blinds, Panasonic AC Split, round brown clock)
  const wallPosXParts = [
    { geometry: box(WALL_T, 0.96, ROOM_L), position: [ROOM_W / 2 + WALL_T / 2, 0.48, 0], color: '#f1f2f4', roughness: 0.8 },
    { geometry: box(WALL_T, 0.52, ROOM_L), position: [ROOM_W / 2 + WALL_T / 2, 2.74, 0], color: '#f5f6f8', roughness: 0.75 },
    { geometry: box(WALL_T + 0.04, 3.0, 0.96), position: [ROOM_W / 2 + WALL_T / 2, 1.5, 0.15], color: '#f3f4f6', roughness: 0.78 },
    { geometry: box(WALL_T, 3.0, 0.85), position: [ROOM_W / 2 + WALL_T / 2, 1.5, -5.08], color: '#f3f4f6', roughness: 0.78 },
    { geometry: box(WALL_T, 3.0, 1.16), position: [ROOM_W / 2 + WALL_T / 2, 1.5, 4.92], color: '#f3f4f6', roughness: 0.78 },
    // Two window bays with sage-green roller blinds
    ...[{ centerZ: -2.49, width: 4.32 }, { centerZ: 2.49, width: 3.72 }].flatMap((bay) => [
      { geometry: box(0.025, 1.5, bay.width), position: [ROOM_W / 2 + 0.02, 1.72, bay.centerZ], color: '#cfe8ff', opacity: 0.42, roughness: 0.12 },
      { geometry: box(0.02, 0.66, bay.width - 0.14), position: [ROOM_W / 2 - 0.02, 1.88, bay.centerZ], color: '#b7c8a6', roughness: 0.85 },
      { geometry: box(0.07, 0.06, bay.width), position: [ROOM_W / 2 + 0.02, 2.46, bay.centerZ], color: '#23262b', roughness: 0.4 },
      { geometry: box(0.06, 0.05, bay.width), position: [ROOM_W / 2 + 0.02, 2.06, bay.centerZ], color: '#23262b', roughness: 0.4 },
      { geometry: box(0.07, 0.06, bay.width), position: [ROOM_W / 2 + 0.02, 0.98, bay.centerZ], color: '#23262b', roughness: 0.4 },
    ]),
    // Split AC Panasonic above center pillar
    ...transformParts(ASSET_MODELS['ac-split'], [ROOM_W / 2 - 0.14, 2.4, 0.15], -Math.PI / 2),
    // Round brown wall clock on center pillar
    { geometry: cyl(0.14, 0.14, 0.04, 18), position: [ROOM_W / 2 - 0.04, 1.96, 0.15], rotation: [0, 0, Math.PI / 2], color: '#5b3a29', roughness: 0.5 },
    { geometry: cyl(0.11, 0.11, 0.01, 18), position: [ROOM_W / 2 - 0.062, 1.96, 0.15], rotation: [0, 0, Math.PI / 2], color: '#fafaf9', roughness: 0.4 },
  ];

  // Wall +Z (South wall: iconic full-width dark espresso + cream 3-door sliding wardrobe & open center shelves)
  const wallPosZParts = [
    { geometry: box(ROOM_W, WALL_H, WALL_T), position: [0, WALL_H / 2, ROOM_L / 2 + WALL_T / 2], color: '#eceae4', roughness: 0.82 },
    { geometry: box(6.15, 2.76, 0.64), position: [0.75, 1.38, ROOM_L / 2 - 0.34], color: '#3b261d', roughness: 0.55 },
    ...[-2.18, 0.85, 2.28].map((dx) => ({
      geometry: box(1.38, 2.18, 0.035),
      position: [0.75 + dx, 1.14, ROOM_L / 2 - 0.67],
      color: '#dfd4bc',
      roughness: 0.55,
    })),
    { geometry: box(1.45, 2.18, 0.14), position: [0.07, 1.14, ROOM_L / 2 - 0.6], color: '#6e4429', roughness: 0.58 },
    { geometry: box(1.42, 2.1, 0.56), position: [-3.12, 1.05, ROOM_L / 2 - 0.32], color: '#e6e2d8', roughness: 0.62 },
  ];

  // Freestanding Furniture (tagged as 'furniture' node so X-Ray Mode works seamlessly on public/office.glb!)
  const furnitureParts = [
    // Pantry fridge + Polytron bottom-loading dispenser
    { geometry: box(0.62, 1.48, 0.62), position: [-2.12, 0.74, -4.95], color: '#adb4bd', metalness: 0.45, roughness: 0.32 },
    ...transformParts(ASSET_MODELS.dispenser, [-1.32, 0, -4.95], 0),

    // Back-wall desks (under floating oak shelves)
    ...transformParts(ASSET_MODELS.meja, [0.15, 0, -4.88], 0),
    ...transformParts(ASSET_MODELS.kursi, [0.15, 0, -4.18], Math.PI),
    ...transformParts(ASSET_MODELS.meja, [1.5, 0, -4.88], 0),
    ...transformParts(ASSET_MODELS.kursi, [1.5, 0, -4.18], Math.PI),

    // Kasubag Executive Desk facing +Z in front of brown-cream striped trophy backdrop (Photos 1-3, 5-6!)
    { geometry: box(1.52, 0.05, 0.78), position: [2.95, 0.74, -3.72], color: '#4c2c1b', roughness: 0.44 },
    { geometry: box(1.46, 0.68, 0.04), position: [2.95, 0.36, -3.35], color: '#e6dcc8', roughness: 0.58 },
    { geometry: box(0.05, 0.72, 0.72), position: [2.22, 0.36, -3.72], color: '#422516', roughness: 0.52 },
    { geometry: box(0.05, 0.72, 0.72), position: [3.68, 0.36, -3.72], color: '#422516', roughness: 0.52 },
    ...transformParts(ASSET_MODELS.laptop, [2.95, 0.765, -3.72], 0),
    ...transformParts(ASSET_MODELS.kursi, [2.95, 0, -4.42], 0),
    ...transformParts(ASSET_MODELS['kursi-besi'], [2.85, 0, -2.75], Math.PI),

    // Left-wall steel filing cabinet + 4 workstation desks
    ...transformParts(ASSET_MODELS['filing-cabinet'], [-3.52, 0, 3.75], Math.PI / 2),
    ...transformParts(ASSET_MODELS.meja, [-3.18, 0, 2.45], Math.PI / 2),
    ...transformParts(ASSET_MODELS['pc-aio'], [-3.22, 0.77, 2.38], Math.PI / 2),
    ...transformParts(ASSET_MODELS.printer, [-3.18, 0.77, 2.9], Math.PI / 2),
    ...transformParts(ASSET_MODELS.kursi, [-2.38, 0, 2.48], -Math.PI / 2),

    ...transformParts(ASSET_MODELS.meja, [-3.18, 0, 0.7], Math.PI / 2),
    ...transformParts(ASSET_MODELS['pc-aio'], [-3.22, 0.77, 0.7], Math.PI / 2),
    ...transformParts(ASSET_MODELS.kursi, [-2.38, 0, 0.7], -Math.PI / 2),

    ...transformParts(ASSET_MODELS.meja, [-3.18, 0, -0.82], Math.PI / 2),
    ...transformParts(ASSET_MODELS['pc-aio'], [-3.22, 0.77, -0.82], Math.PI / 2),
    ...transformParts(ASSET_MODELS.kursi, [-2.38, 0, -0.82], -Math.PI / 2),

    ...transformParts(ASSET_MODELS.meja, [-3.18, 0, -2.25], Math.PI / 2),
    ...transformParts(ASSET_MODELS.monitor, [-3.22, 0.77, -2.25], Math.PI / 2),
    ...transformParts(ASSET_MODELS.kursi, [-2.38, 0, -2.25], -Math.PI / 2),

    // Central raised dark-espresso workstation partition spine + ADF scanner + shared printers
    { geometry: box(0.38, 1.16, 4.9), position: [0.45, 0.58, 0.05], color: '#3c2317', roughness: 0.5 },
    { geometry: box(0.44, 0.04, 4.96), position: [0.45, 1.17, 0.05], color: '#4a2c1d', roughness: 0.45 },
    ...transformParts(ASSET_MODELS.scanner, [0.45, 1.19, -0.72], -Math.PI / 2),
    ...transformParts(ASSET_MODELS.printer, [0.45, 1.19, 0.85], Math.PI / 2),
    ...transformParts(ASSET_MODELS.printer, [0.45, 1.19, -1.62], -Math.PI / 2),

    // Standing Ozonizer air purifiers (exact floor spot seen in photos 4, 7, 8!)
    ...transformParts(ASSET_MODELS.ozonizer, [1.56, 0, -2.28], 0),
    ...transformParts(ASSET_MODELS.ozonizer, [2.25, 0, 2.55], Math.PI),

    // Front end-cap desk facing Wardrobe (+Z) with AIO + Printer
    ...transformParts(ASSET_MODELS.meja, [0.45, 0, 2.95], 0),
    ...transformParts(ASSET_MODELS['pc-aio'], [0.22, 0.77, 2.86], 0),
    ...transformParts(ASSET_MODELS.printer, [0.82, 0.77, 2.92], 0),
    ...transformParts(ASSET_MODELS.kursi, [0.25, 0, 3.68], Math.PI),

    // Central Island — West side (3 desks)
    ...transformParts(ASSET_MODELS.meja, [-0.14, 0, 1.45], -Math.PI / 2),
    ...transformParts(ASSET_MODELS['pc-aio'], [-0.08, 0.77, 1.45], -Math.PI / 2),
    ...transformParts(ASSET_MODELS.kursi, [-0.94, 0, 1.45], Math.PI / 2),

    ...transformParts(ASSET_MODELS.meja, [-0.14, 0, 0.05], -Math.PI / 2),
    ...transformParts(ASSET_MODELS['pc-aio'], [-0.08, 0.77, 0.05], -Math.PI / 2),
    ...transformParts(ASSET_MODELS.kursi, [-0.94, 0, 0.05], Math.PI / 2),

    ...transformParts(ASSET_MODELS.meja, [-0.14, 0, -1.42], -Math.PI / 2),
    ...transformParts(ASSET_MODELS.laptop, [-0.14, 0.77, -1.42], -Math.PI / 2),
    ...transformParts(ASSET_MODELS.kursi, [-0.94, 0, -1.42], Math.PI / 2),

    // Central Island — East side (3 desks)
    ...transformParts(ASSET_MODELS.meja, [1.04, 0, 1.25], Math.PI / 2),
    ...transformParts(ASSET_MODELS['pc-aio'], [0.98, 0.77, 1.25], Math.PI / 2),
    ...transformParts(ASSET_MODELS.kursi, [1.84, 0, 1.25], -Math.PI / 2),

    ...transformParts(ASSET_MODELS.meja, [1.04, 0, -0.25], Math.PI / 2),
    ...transformParts(ASSET_MODELS['pc-aio'], [0.98, 0.77, -0.25], Math.PI / 2),
    ...transformParts(ASSET_MODELS.kursi, [1.84, 0, -0.25], -Math.PI / 2),

    ...transformParts(ASSET_MODELS.meja, [1.04, 0, -1.68], Math.PI / 2),
    ...transformParts(ASSET_MODELS['pc-aio'], [0.98, 0.77, -1.68], Math.PI / 2),
    ...transformParts(ASSET_MODELS.kursi, [1.84, 0, -1.68], -Math.PI / 2),

    // Window-side workstation row (+X side) + low espresso hutch partition
    { geometry: box(0.14, 1.08, 4.4), position: [3.62, 0.54, 0.0], color: '#3b2418', roughness: 0.52 },
    ...transformParts(ASSET_MODELS.meja, [3.12, 0, 1.4], -Math.PI / 2),
    ...transformParts(ASSET_MODELS['pc-aio'], [3.18, 0.77, 1.4], -Math.PI / 2),
    ...transformParts(ASSET_MODELS.kursi, [2.36, 0, 1.4], Math.PI / 2),

    ...transformParts(ASSET_MODELS.meja, [3.12, 0, -0.1], -Math.PI / 2),
    ...transformParts(ASSET_MODELS['pc-aio'], [3.18, 0.77, -0.1], -Math.PI / 2),
    ...transformParts(ASSET_MODELS.kursi, [2.36, 0, -0.1], Math.PI / 2),

    ...transformParts(ASSET_MODELS.meja, [3.12, 0, -1.55], -Math.PI / 2),
    ...transformParts(ASSET_MODELS.printer, [3.15, 0.77, -1.55], -Math.PI / 2),
    ...transformParts(ASSET_MODELS['kursi-besi'], [2.36, 0, -1.55], Math.PI / 2),

    // Side telephone/knap stand & corner storage screen
    ...transformParts(ASSET_MODELS['meja-telepon'], [3.42, 0, 3.25], -Math.PI / 2),
    { geometry: box(1.4, 1.7, 0.08), position: [3.15, 0.85, 3.92], color: '#ded5c3', roughness: 0.65 },
  ];

  return buildGlbFromNodeGroups('office_room', [
    { name: 'floor', parts: floorParts },
    { name: 'wall_neg_x', parts: wallNegXParts },
    { name: 'wall_pos_x', parts: wallPosXParts },
    { name: 'wall_neg_z', parts: wallNegZParts },
    { name: 'wall_pos_z', parts: wallPosZParts },
    { name: 'furniture', parts: furnitureParts },
  ]);
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const results = [];

  for (const [slug, parts] of Object.entries(ASSET_MODELS)) {
    const glbBuffer = buildGlbFromParts(slug, parts);
    const outPath = path.join(OUT_DIR, `${slug}.glb`);
    fs.writeFileSync(outPath, glbBuffer);
    results.push({ slug, bytes: glbBuffer.length });
  }

  // Also generate the full updated room model at public/office.glb
  const officeGlb = buildOfficeRoomGlb();
  const officePath = path.join(PUBLIC_DIR, 'office.glb');
  fs.writeFileSync(officePath, officeGlb);

  console.log(`Generated ${results.length} GLB office asset models in ${OUT_DIR}:`);
  for (const r of results) {
    console.log(`  - models/${r.slug}.glb (${(r.bytes / 1024).toFixed(1)} KB)`);
  }
  console.log(`Generated full room model: public/office.glb (${(officeGlb.length / 1024).toFixed(1)} KB)`);
}

main();
