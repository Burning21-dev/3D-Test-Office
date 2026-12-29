#!/usr/bin/env node
/**
 * Generates lightweight, multi-part PBR binary glTF 2.0 (.glb) 3D models for office assets
 * directly into public/models/*.glb using Three.js geometries (zero external dependencies).
 *
 * Usage: node scripts/generate-asset-glbs.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.resolve(__dirname, '..', 'public', 'models');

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
 * Serializes a list of parts ({ geometry, position, rotation, scale, color, roughness, metalness, emissive })
 * into a valid glTF 2.0 binary (.glb) buffer.
 */
function buildGlbFromParts(name, parts) {
  const materials = [];
  const matIndexMap = new Map();
  const bufferViews = [];
  const accessors = [];
  const primitives = [];
  const binChunks = [];
  let byteOffset = 0;

  function getMaterialIndex({
    color = '#cccccc',
    roughness = 0.55,
    metalness = 0.08,
    emissive = null,
    emissiveIntensity = 1,
  }) {
    const key = `${color}|${roughness}|${metalness}|${emissive ?? ''}|${emissiveIntensity}`;
    if (matIndexMap.has(key)) return matIndexMap.get(key);
    const rgb = hexToLinearRgb(color);
    const mat = {
      name: `mat_${materials.length}`,
      pbrMetallicRoughness: {
        baseColorFactor: [rgb[0], rgb[1], rgb[2], 1.0],
        metallicFactor: metalness,
        roughnessFactor: roughness,
      },
    };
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

  for (const part of parts) {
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

    const posArr = new Float32Array(posAttr.array);
    const normArr = new Float32Array(normAttr.array);

    // Compute exact min/max for POSITION accessor (required by glTF 2.0 spec)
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

    const posView = appendBufferView(posArr, 34962); // ARRAY_BUFFER
    const posAccessor = accessors.length;
    accessors.push({
      bufferView: posView,
      componentType: 5126, // FLOAT
      count: posAttr.count,
      type: 'VEC3',
      min,
      max,
    });

    const normView = appendBufferView(normArr, 34962);
    const normAccessor = accessors.length;
    accessors.push({
      bufferView: normView,
      componentType: 5126,
      count: normAttr.count,
      type: 'VEC3',
    });

    let indicesAccessor;
    if (indexAttr) {
      const useUint32 = posAttr.count > 65535;
      const idxArr = useUint32
        ? new Uint32Array(indexAttr.array)
        : new Uint16Array(indexAttr.array);
      const idxView = appendBufferView(idxArr, 34963); // ELEMENT_ARRAY_BUFFER
      indicesAccessor = accessors.length;
      accessors.push({
        bufferView: idxView,
        componentType: useUint32 ? 5125 : 5123, // UNSIGNED_INT / UNSIGNED_SHORT
        count: idxArr.length,
        type: 'SCALAR',
      });
    }

    const materialIndex = getMaterialIndex(part);
    primitives.push({
      attributes: {
        POSITION: posAccessor,
        NORMAL: normAccessor,
      },
      ...(indicesAccessor !== undefined ? { indices: indicesAccessor } : {}),
      material: materialIndex,
    });

    geom.dispose();
  }

  const binBuffer = Buffer.concat(binChunks);
  const gltfJson = {
    asset: {
      version: '2.0',
      generator: 'office-asset-map-glb-generator',
    },
    scene: 0,
    scenes: [{ name: `${name}_scene`, nodes: [0] }],
    nodes: [{ name, mesh: 0 }],
    meshes: [{ name: `${name}_mesh`, primitives }],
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
  binChunkHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  return Buffer.concat([header, jsonChunkHeader, jsonBuffer, binChunkHeader, binBuffer]);
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, seg = 18) => new THREE.CylinderGeometry(rt, rb, h, seg);

const ASSET_MODELS = {
  // 1. Printer Multifungsi (EcoTank / All-in-One)
  printer: [
    // Main chassis
    { geometry: box(0.44, 0.17, 0.35), position: [0, 0.09, 0], color: '#1f242c', roughness: 0.42 },
    // Top flatbed scanner lid
    { geometry: box(0.42, 0.028, 0.32), position: [0, 0.188, -0.005], color: '#2b313c', roughness: 0.38 },
    // Front angled control panel
    { geometry: box(0.24, 0.042, 0.04), position: [-0.07, 0.155, 0.175], rotation: [-0.45, 0, 0], color: '#14181f', roughness: 0.3 },
    // Small LCD status screen on control panel
    { geometry: box(0.06, 0.022, 0.01), position: [-0.05, 0.16, 0.193], rotation: [-0.45, 0, 0], color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.55 },
    // EcoTank ink reservoir block on front-right
    { geometry: box(0.11, 0.11, 0.05), position: [0.155, 0.075, 0.172], color: '#14171d', roughness: 0.32 },
    // CMYK ink level bars
    { geometry: box(0.014, 0.055, 0.01), position: [0.125, 0.07, 0.198], color: '#111827' },
    { geometry: box(0.014, 0.048, 0.01), position: [0.146, 0.068, 0.198], color: '#06b6d4' },
    { geometry: box(0.014, 0.052, 0.01), position: [0.167, 0.07, 0.198], color: '#ec4899' },
    { geometry: box(0.014, 0.045, 0.01), position: [0.188, 0.066, 0.198], color: '#facc15' },
    // Rear paper feed stand + crisp white paper stack
    { geometry: box(0.24, 0.13, 0.015), position: [0, 0.24, -0.14], rotation: [-0.22, 0, 0], color: '#334155', roughness: 0.5 },
    { geometry: box(0.21, 0.16, 0.012), position: [0, 0.26, -0.12], rotation: [-0.22, 0, 0], color: '#f8fafc', roughness: 0.85 },
    // Front output paper tray + printed sheet
    { geometry: box(0.26, 0.014, 0.14), position: [-0.04, 0.042, 0.22], color: '#334155', roughness: 0.45 },
    { geometry: box(0.21, 0.008, 0.12), position: [-0.04, 0.052, 0.225], color: '#ffffff', roughness: 0.85 },
  ],

  // 2. Meja Kerja Kantor (Mahogany + Green Mat + Drawer Pedestal)
  meja: [
    // Tabletop
    { geometry: box(1.32, 0.045, 0.7), position: [0, 0.74, 0], color: '#5c3622', roughness: 0.48 },
    // Classic office dark-green desk mat
    { geometry: box(1.18, 0.008, 0.56), position: [0, 0.766, 0.02], color: '#1e6f46', roughness: 0.65 },
    // Left side panel
    { geometry: box(0.05, 0.72, 0.64), position: [-0.62, 0.36, 0], color: '#4b2a19', roughness: 0.55 },
    // Back modesty panel
    { geometry: box(1.22, 0.46, 0.03), position: [0, 0.43, -0.3], color: '#472718', roughness: 0.6 },
    // Right 3-drawer pedestal
    { geometry: box(0.4, 0.7, 0.6), position: [0.43, 0.35, 0.02], color: '#522f1d', roughness: 0.55 },
    // 3 drawer faces + silver handles
    { geometry: box(0.36, 0.18, 0.015), position: [0.43, 0.56, 0.325], color: '#5f3723', roughness: 0.5 },
    { geometry: box(0.36, 0.18, 0.015), position: [0.43, 0.35, 0.325], color: '#5f3723', roughness: 0.5 },
    { geometry: box(0.36, 0.22, 0.015), position: [0.43, 0.13, 0.325], color: '#5f3723', roughness: 0.5 },
    { geometry: box(0.11, 0.016, 0.018), position: [0.43, 0.57, 0.34], color: '#cbd5e1', metalness: 0.7, roughness: 0.25 },
    { geometry: box(0.11, 0.016, 0.018), position: [0.43, 0.36, 0.34], color: '#cbd5e1', metalness: 0.7, roughness: 0.25 },
    { geometry: box(0.11, 0.016, 0.018), position: [0.43, 0.15, 0.34], color: '#cbd5e1', metalness: 0.7, roughness: 0.25 },
  ],

  // 3. Kursi Kantor Ergonomis
  kursi: [
    // 5-star caster base arms
    ...[0, 1, 2, 3, 4].map((i) => ({
      geometry: box(0.045, 0.032, 0.28),
      position: [Math.sin((i * 2 * Math.PI) / 5) * 0.14, 0.055, Math.cos((i * 2 * Math.PI) / 5) * 0.14],
      rotation: [0, (i * 2 * Math.PI) / 5, 0],
      color: '#1f2329',
      roughness: 0.55,
    })),
    // 5 caster wheels
    ...[0, 1, 2, 3, 4].map((i) => ({
      geometry: cyl(0.025, 0.025, 0.024, 12),
      position: [Math.sin((i * 2 * Math.PI) / 5) * 0.26, 0.025, Math.cos((i * 2 * Math.PI) / 5) * 0.26],
      rotation: [0, 0, Math.PI / 2],
      color: '#111827',
      roughness: 0.7,
    })),
    // Pneumatic lift cylinder
    { geometry: cyl(0.026, 0.03, 0.36, 14), position: [0, 0.24, 0], color: '#64748b', metalness: 0.65, roughness: 0.3 },
    // Seat cushion
    { geometry: box(0.48, 0.075, 0.46), position: [0, 0.45, 0.01], color: '#23262d', roughness: 0.78 },
    // Backrest spine + ergonomic mesh back
    { geometry: box(0.08, 0.36, 0.035), position: [0, 0.58, -0.22], rotation: [-0.08, 0, 0], color: '#1e2127', roughness: 0.5 },
    { geometry: box(0.45, 0.48, 0.055), position: [0, 0.76, -0.21], rotation: [-0.08, 0, 0], color: '#1f242d', roughness: 0.75 },
    // Left & right armrests
    { geometry: box(0.035, 0.16, 0.035), position: [-0.24, 0.53, -0.02], color: '#2d3139', roughness: 0.5 },
    { geometry: box(0.035, 0.16, 0.035), position: [0.24, 0.53, -0.02], color: '#2d3139', roughness: 0.5 },
    { geometry: box(0.055, 0.03, 0.34), position: [-0.24, 0.62, 0.01], color: '#1e2127', roughness: 0.65 },
    { geometry: box(0.055, 0.03, 0.34), position: [0.24, 0.62, 0.01], color: '#1e2127', roughness: 0.65 },
  ],

  // 4. Mesin Ketik (Classic Office Typewriter)
  'mesin-ketik': [
    // Main base housing
    { geometry: box(0.42, 0.095, 0.34), position: [0, 0.048, 0.01], color: '#cbd0c8', roughness: 0.48 },
    // Upper rear hood
    { geometry: box(0.38, 0.085, 0.16), position: [0, 0.125, -0.06], color: '#b7beb4', roughness: 0.45 },
    // Sloped keywell recess
    { geometry: box(0.34, 0.03, 0.15), position: [0, 0.095, 0.085], rotation: [0.22, 0, 0], color: '#23272f', roughness: 0.6 },
    // 3 rows of typewriter keys
    ...[-0.045, 0.0, 0.045].flatMap((kz, rowIdx) =>
      [-0.13, -0.095, -0.06, -0.025, 0.01, 0.045, 0.08, 0.115].map((kx) => ({
        geometry: cyl(0.013, 0.014, 0.018, 10),
        position: [kx + (rowIdx % 2) * 0.008, 0.118 - rowIdx * 0.009, 0.055 + kz + 0.035],
        color: '#f5f5f4',
        roughness: 0.35,
      }))
    ),
    // Spacebar
    { geometry: box(0.16, 0.016, 0.024), position: [0, 0.095, 0.155], color: '#1f242c', roughness: 0.4 },
    // Carriage & rubber platen roller
    { geometry: cyl(0.032, 0.032, 0.44, 16), position: [0, 0.185, -0.09], rotation: [0, 0, Math.PI / 2], color: '#181a1f', roughness: 0.55 },
    // Left & right platen turn knobs
    { geometry: cyl(0.038, 0.038, 0.03, 14), position: [-0.24, 0.185, -0.09], rotation: [0, 0, Math.PI / 2], color: '#334155', roughness: 0.4 },
    { geometry: cyl(0.038, 0.038, 0.03, 14), position: [0.24, 0.185, -0.09], rotation: [0, 0, Math.PI / 2], color: '#334155', roughness: 0.4 },
    // Paper sheet loaded in roller
    { geometry: box(0.22, 0.18, 0.006), position: [0, 0.275, -0.11], rotation: [-0.18, 0, 0], color: '#ffffff', roughness: 0.88 },
  ],

  // 5. Hardisk Eksternal (Portable External HDD)
  'hardisk-eksternal': [
    // Lower matte chassis
    { geometry: box(0.14, 0.022, 0.2), position: [0, 0.012, 0], color: '#1b1f26', roughness: 0.45 },
    // Upper brushed gunmetal cover plate
    { geometry: box(0.134, 0.01, 0.194), position: [0, 0.026, 0], color: '#334155', metalness: 0.55, roughness: 0.32 },
    // Accent stripe across lid
    { geometry: box(0.135, 0.004, 0.018), position: [0, 0.032, -0.04], color: '#0f766e', roughness: 0.35 },
    // Status LED dot
    { geometry: box(0.016, 0.006, 0.008), position: [0.042, 0.026, 0.098], color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 0.8 },
    // USB connector plug + short cable stub
    { geometry: box(0.024, 0.014, 0.032), position: [0, 0.014, -0.115], color: '#0f172a', roughness: 0.5 },
    { geometry: cyl(0.005, 0.005, 0.07, 8), position: [0, 0.014, -0.16], rotation: [Math.PI / 2, 0, 0], color: '#1e293b', roughness: 0.65 },
  ],

  // 6. Kamera DSLR / Mirrorless
  kamera: [
    // Main magnesium camera body
    { geometry: box(0.2, 0.13, 0.095), position: [0, 0.068, -0.02], color: '#1c2026', roughness: 0.45 },
    // Right ergonomic handgrip
    { geometry: box(0.052, 0.125, 0.055), position: [-0.078, 0.065, 0.03], color: '#14171c', roughness: 0.72 },
    // Pentaprism viewfinder hump
    { geometry: box(0.078, 0.042, 0.08), position: [0.008, 0.15, -0.018], color: '#242933', roughness: 0.42 },
    // Metallic hotshoe mount on top
    { geometry: box(0.032, 0.008, 0.032), position: [0.008, 0.174, -0.015], color: '#cbd5e1', metalness: 0.75, roughness: 0.25 },
    // Mode dial & shutter button
    { geometry: cyl(0.018, 0.018, 0.016, 14), position: [-0.055, 0.14, -0.01], color: '#334155', metalness: 0.4, roughness: 0.35 },
    { geometry: cyl(0.01, 0.01, 0.012, 12), position: [-0.076, 0.132, 0.032], color: '#94a3b8', metalness: 0.7, roughness: 0.25 },
    // Telescopic zoom lens barrel (base + focus ring + front barrel)
    { geometry: cyl(0.052, 0.054, 0.075, 22), position: [0.012, 0.068, 0.055], rotation: [Math.PI / 2, 0, 0], color: '#181b20', roughness: 0.42 },
    { geometry: cyl(0.055, 0.055, 0.022, 22), position: [0.012, 0.068, 0.088], rotation: [Math.PI / 2, 0, 0], color: '#2c323c', roughness: 0.7 },
    { geometry: cyl(0.048, 0.05, 0.045, 22), position: [0.012, 0.068, 0.118], rotation: [Math.PI / 2, 0, 0], color: '#15181d', roughness: 0.35 },
    // Signature red lens ring accent
    { geometry: cyl(0.05, 0.05, 0.006, 22), position: [0.012, 0.068, 0.132], rotation: [Math.PI / 2, 0, 0], color: '#dc2626', roughness: 0.3 },
    // Coated optical front glass element
    { geometry: cyl(0.038, 0.038, 0.006, 20), position: [0.012, 0.068, 0.141], rotation: [Math.PI / 2, 0, 0], color: '#1e3a5f', metalness: 0.7, roughness: 0.1 },
    // Rear LCD screen
    { geometry: box(0.1, 0.072, 0.008), position: [0.02, 0.062, -0.069], color: '#1e293b', roughness: 0.2 },
  ],

  // 7. UPS (Uninterruptible Power Supply Tower)
  ups: [
    // Compact matte black UPS tower body
    { geometry: box(0.145, 0.26, 0.34), position: [0, 0.135, 0], color: '#191d24', roughness: 0.45 },
    // Slightly raised glossy front faceplate
    { geometry: box(0.13, 0.235, 0.018), position: [0, 0.138, 0.172], color: '#242a34', roughness: 0.3 },
    // Backlit status LCD screen
    { geometry: box(0.068, 0.046, 0.01), position: [0, 0.19, 0.181], color: '#0ea5e9', emissive: '#0284c7', emissiveIntensity: 0.65 },
    // Power button + green active LED
    { geometry: cyl(0.014, 0.014, 0.01, 14), position: [0, 0.125, 0.182], rotation: [Math.PI / 2, 0, 0], color: '#334155', roughness: 0.35 },
    { geometry: box(0.022, 0.007, 0.008), position: [0, 0.095, 0.182], color: '#10b981', emissive: '#10b981', emissiveIntensity: 0.85 },
    // Front bottom vent louver stripes
    ...[-0.03, -0.015, 0, 0.015].map((vy) => ({
      geometry: box(0.1, 0.006, 0.008),
      position: [0, 0.055 + vy, 0.182],
      color: '#111419',
      roughness: 0.6,
    })),
    // Rubber feet
    { geometry: box(0.12, 0.01, 0.3), position: [0, 0.005, 0], color: '#0f1116', roughness: 0.85 },
  ],

  // 8. CPU Tower (Desktop Mid-Tower Chassis)
  cpu: [
    // Main mid-tower steel chassis
    { geometry: box(0.21, 0.44, 0.45), position: [0, 0.23, 0], color: '#1e222a', roughness: 0.44 },
    // Brushed front bezel frame
    { geometry: box(0.2, 0.425, 0.02), position: [0, 0.23, 0.23], color: '#282e38', roughness: 0.35 },
    // Front airflow mesh lower half
    { geometry: box(0.165, 0.2, 0.01), position: [0, 0.135, 0.242], color: '#15181e', roughness: 0.68 },
    // Optical drive / front I/O bay slots
    { geometry: box(0.165, 0.042, 0.008), position: [0, 0.385, 0.242], color: '#181c23', roughness: 0.4 },
    { geometry: box(0.165, 0.026, 0.008), position: [0, 0.335, 0.242], color: '#1c2129', roughness: 0.4 },
    // Power button + glowing LED ring
    { geometry: cyl(0.014, 0.014, 0.008, 14), position: [0.06, 0.285, 0.243], rotation: [Math.PI / 2, 0, 0], color: '#0ea5e9', emissive: '#0ea5e9', emissiveIntensity: 0.7 },
    // USB ports accent
    { geometry: box(0.018, 0.008, 0.008), position: [-0.05, 0.285, 0.243], color: '#2563eb' },
    { geometry: box(0.018, 0.008, 0.008), position: [-0.02, 0.285, 0.243], color: '#2563eb' },
    // 4 rubber feet
    ...[
      [-0.08, -0.18],
      [0.08, -0.18],
      [-0.08, 0.18],
      [0.08, 0.18],
    ].map(([fx, fz]) => ({
      geometry: cyl(0.018, 0.02, 0.016, 10),
      position: [fx, 0.008, fz],
      color: '#0f1115',
      roughness: 0.85,
    })),
  ],

  // 9. Monitor LCD / LED Widescreen
  monitor: [
    // Slim weighted stand base
    { geometry: box(0.24, 0.014, 0.17), position: [0, 0.007, 0.01], color: '#cbd5e1', metalness: 0.55, roughness: 0.3 },
    // Angled neck stand
    { geometry: box(0.065, 0.19, 0.028), position: [0, 0.105, -0.02], rotation: [0.1, 0, 0], color: '#94a3b8', metalness: 0.5, roughness: 0.32 },
    // Thin-bezel outer frame
    { geometry: box(0.58, 0.35, 0.024), position: [0, 0.31, 0.01], color: '#171b22', roughness: 0.35 },
    // Rear sculpted electronics bump
    { geometry: box(0.34, 0.2, 0.026), position: [0, 0.29, -0.012], color: '#20252f', roughness: 0.45 },
    // Active screen panel
    { geometry: box(0.552, 0.314, 0.004), position: [0, 0.316, 0.022], color: '#1e3a5f', emissive: '#1d4ed8', emissiveIntensity: 0.28, roughness: 0.15 },
    // Bottom chin accent + subtle power LED
    { geometry: box(0.58, 0.018, 0.026), position: [0, 0.144, 0.01], color: '#1f2530', roughness: 0.38 },
    { geometry: box(0.014, 0.005, 0.006), position: [0.24, 0.144, 0.024], color: '#10b981', emissive: '#10b981', emissiveIntensity: 0.9 },
  ],
};

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const results = [];

  for (const [slug, parts] of Object.entries(ASSET_MODELS)) {
    const glbBuffer = buildGlbFromParts(slug, parts);
    const outPath = path.join(OUT_DIR, `${slug}.glb`);
    fs.writeFileSync(outPath, glbBuffer);
    results.push({ slug, bytes: glbBuffer.length });
  }

  console.log(`Generated ${results.length} GLB office asset models in ${OUT_DIR}:`);
  for (const r of results) {
    console.log(`  - ${r.slug}.glb (${(r.bytes / 1024).toFixed(1)} KB)`);
  }
}

main();
