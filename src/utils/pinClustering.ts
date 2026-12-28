import {
  getModelPinOffsetY,
  type AssetItem,
  type AssetStatus,
  type Vec3,
} from '../types/asset';

export interface PinCluster {
  id: string;
  anchorPosition: Vec3;
  primaryAsset: AssetItem;
  items: AssetItem[];
  worstStatus: AssetStatus;
}

const STATUS_SEVERITY: Record<AssetStatus, number> = {
  Active: 0,
  Maintenance: 1,
  Broken: 2,
};

function getWorstStatus(items: AssetItem[]): AssetStatus {
  let worst: AssetStatus = 'Active';
  for (const item of items) {
    if (STATUS_SEVERITY[item.status] > STATUS_SEVERITY[worst]) {
      worst = item.status;
    }
  }
  return worst;
}

function getRootContainerId(asset: AssetItem, byId: Map<string, AssetItem>): string {
  let cur = asset;
  const visited = new Set<string>([cur.id]);
  while (cur.parentAssetId) {
    const parent = byId.get(cur.parentAssetId);
    if (!parent || visited.has(parent.id)) break;
    visited.add(parent.id);
    cur = parent;
  }
  return cur.id;
}

/**
 * Groups visible assets that share the same container (parentAssetId) or occupy
 * virtually the same XZ footprint (< 0.36m apart) so pins never overlap in 3D.
 */
export function buildPinClusters(assets: AssetItem[]): PinCluster[] {
  const byId = new Map(assets.map((a) => [a.id, a]));
  const groups: AssetItem[][] = [];
  const rootToGroupIdx = new Map<string, number>();

  for (const asset of assets) {
    const rootId = getRootContainerId(asset, byId);
    const existingByRoot = rootToGroupIdx.get(rootId);
    if (existingByRoot !== undefined) {
      groups[existingByRoot].push(asset);
      continue;
    }

    // Also cluster nearby items within 0.36m on the XZ plane
    let matchedIdx = -1;
    for (let i = 0; i < groups.length; i++) {
      const ref = groups[i][0];
      const dx = asset.position[0] - ref.position[0];
      const dz = asset.position[2] - ref.position[2];
      if (Math.hypot(dx, dz) < 0.36) {
        matchedIdx = i;
        break;
      }
    }

    if (matchedIdx !== -1) {
      groups[matchedIdx].push(asset);
      rootToGroupIdx.set(rootId, matchedIdx);
    } else {
      const idx = groups.length;
      groups.push([asset]);
      rootToGroupIdx.set(rootId, idx);
    }
  }

  return groups.map((items) => {
    // Prefer the root container or surface asset as the primary anchor
    const primaryAsset =
      items.find((a) => !a.parentAssetId && (a.placement ?? 'surface') === 'surface') ??
      items.find((a) => !a.parentAssetId) ??
      items[0];

    const maxY = Math.max(
      ...items.map((a) => a.position[1] + getModelPinOffsetY(a.model3d))
    );

    return {
      id: `cluster-${primaryAsset.id}`,
      anchorPosition: [primaryAsset.position[0], maxY, primaryAsset.position[2]],
      primaryAsset,
      items,
      worstStatus: getWorstStatus(items),
    };
  });
}

/**
 * Computes separated 3D elevation positions for X-Ray mode so items inside drawers,
 * under desks, or on different cabinet shelves are clearly visible and clickable.
 */
export function getXrayExpandedPositions(assets: AssetItem[]): Map<string, Vec3> {
  const clusters = buildPinClusters(assets);
  const result = new Map<string, Vec3>();

  for (const cluster of clusters) {
    if (cluster.items.length === 1) {
      const item = cluster.items[0];
      const [x, y, z] = item.position;
      const placement = item.placement ?? 'surface';
      if (placement === 'under_desk') {
        result.set(item.id, [x, 0.16, z]);
      } else if (placement === 'drawer') {
        result.set(item.id, [x, Math.max(0.42, Math.min(0.54, y - 0.24)), z]);
      } else if (placement === 'inside_cabinet') {
        result.set(item.id, [x, Math.max(0.55, y - 0.35), z]);
      } else {
        result.set(item.id, [x, y, z]);
      }
      continue;
    }

    const hiddenItems = cluster.items.filter((a) => (a.placement ?? 'surface') !== 'surface');
    const surfaceItems = cluster.items.filter((a) => (a.placement ?? 'surface') === 'surface');

    surfaceItems.forEach((item, idx) => {
      const [x, y, z] = item.position;
      const spreadX = surfaceItems.length > 1 ? (idx - (surfaceItems.length - 1) / 2) * 0.26 : 0;
      result.set(item.id, [Number((x + spreadX).toFixed(2)), y, z]);
    });

    hiddenItems.forEach((item, idx) => {
      const [x, y, z] = item.position;
      const placement = item.placement ?? 'inside_cabinet';
      const spreadX = hiddenItems.length > 1 ? (idx - (hiddenItems.length - 1) / 2) * 0.34 : 0;

      if (placement === 'under_desk') {
        result.set(item.id, [Number((x + spreadX).toFixed(2)), 0.16, z]);
      } else if (placement === 'drawer') {
        result.set(item.id, [
          Number((x + spreadX).toFixed(2)),
          Math.max(0.42, Math.min(0.54, y - 0.24)),
          z,
        ]);
      } else {
        // Inside cabinet / shelf tiers
        const tierY = Number((0.46 + (idx % 3) * 0.38).toFixed(2));
        result.set(item.id, [Number((x + spreadX).toFixed(2)), tierY, z]);
      }
    });
  }

  return result;
}

/**
 * Returns all room assets sharing the same container or close location as the selected asset.
 */
export function getRelatedLocationAssets(
  selected: AssetItem,
  roomAssets: AssetItem[]
): AssetItem[] {
  const clusters = buildPinClusters(roomAssets);
  const found = clusters.find((c) => c.items.some((i) => i.id === selected.id));
  return found ? found.items : [selected];
}
