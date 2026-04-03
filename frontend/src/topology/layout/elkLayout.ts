import type { Edge, Node } from "reactflow";

import { ensureTopologyLayerBands } from "./topologyPanels";

function isFixedBackgroundNode(n: Node): boolean {
  const d = (n.data ?? {}) as { excludeFromTree?: boolean };
  return n.type === "layerBand" || Boolean(d.excludeFromTree);
}

function isContainmentEdge(e: Edge): boolean {
  const d = (e.data ?? {}) as { linkKind?: string };
  return (d.linkKind ?? "contains") === "contains";
}

function nodeSize(n: Node): { width: number; height: number } {
  const style = (n.style ?? {}) as { width?: unknown; height?: unknown };
  const w = typeof style.width === "number" ? style.width : 240;
  const h = typeof style.height === "number" ? style.height : n.type === "vsphereCluster" ? 150 : 74;
  return { width: w, height: h };
}

function overlaps(a: Node, b: Node): boolean {
  const sa = nodeSize(a);
  const sb = nodeSize(b);
  const ax1 = a.position.x;
  const ay1 = a.position.y;
  const ax2 = ax1 + sa.width;
  const ay2 = ay1 + sa.height;
  const bx1 = b.position.x;
  const by1 = b.position.y;
  const bx2 = bx1 + sb.width;
  const by2 = by1 + sb.height;
  return ax1 < bx2 && ax2 > bx1 && ay1 < by2 && ay2 > by1;
}

/**
 * Light-weight overlap resolver used after loading persisted plans.
 * Preserves relative structure while nudging colliding nodes apart.
 */
export function resolveNodeOverlaps(nodes: Node[]): Node[] {
  const fixed = nodes.filter(isFixedBackgroundNode);
  const moving = nodes.filter((n) => !isFixedBackgroundNode(n)).map((n) => ({ ...n, position: { ...n.position } }));

  const maxPass = 6;
  for (let pass = 0; pass < maxPass; pass += 1) {
    let changed = false;
    for (let i = 0; i < moving.length; i += 1) {
      for (let j = i + 1; j < moving.length; j += 1) {
        const a = moving[i];
        const b = moving[j];
        if (!overlaps(a, b)) continue;
        // Minimal nudge to preserve the original compact feel.
        const sameRow = Math.abs(a.position.y - b.position.y) < 26;
        b.position.x += sameRow ? 16 : 10;
        if (sameRow) b.position.y += 8;
        changed = true;
      }
    }
    if (!changed) break;
  }

  const byId = new Map(moving.map((n) => [n.id, n]));
  return nodes.map((n) => byId.get(n.id) ?? fixed.find((f) => f.id === n.id) ?? n);
}

function apiType(n: Node): string {
  const d = (n.data ?? {}) as { apiType?: string };
  return d.apiType ?? "unknown";
}

/**
 * Maps backend `apiType` to panel band index 0..5 (see TOPOLOGY_PANELS).
 * Keep aligned with backend ALLOWED_PARENT_TYPES keys.
 */
function layerForType(t: string): number {
  switch (t) {
    case "virtual-machine":
      return 0;
    case "network-segment":
    case "datastore":
      return 1;
    case "cluster":
    case "application-group":
      return 2;
    case "vcenter":
    case "vcf-operations":
    case "license-server":
    case "management-domain":
    case "workload-domain":
    case "sddc-manager":
    case "nsx-manager":
    case "nsx-edge":
      return 3;
    case "host":
      return 4;
    case "datacenter":
      return 5;
    default:
      return 5;
  }
}

/** Auto-layout uses absolute canvas coordinates; strip RF parent nesting so Y aligns with panel bands. */
function toAbsoluteLayoutNode(n: Node, pos: { x: number; y: number }): Node {
  const o = { ...n, position: pos } as Node & {
    parentNode?: string;
    extent?: unknown;
    expandParent?: boolean;
  };
  delete o.parentNode;
  delete o.extent;
  delete o.expandParent;
  return o;
}

/**
 * Band-aware deterministic layout with multi-row support (hierarchy-first).
 * Ensures the six canonical topology panel rows (layer bands) exist, then places nodes horizontally per layer
 * inside the matching panel band. When a layer has more than MAX_NODES_PER_ROW, nodes wrap to additional rows.
 * Dynamically expands panel heights to accommodate wrapped rows.
 */
const MAX_NODES_PER_ROW = 4; // Reduced from 5 to 4 for better spacing
const ROW_HEIGHT = 140; // Increased from 120 to 140 for better vertical spacing

/** Calculate the number of rows needed for a given number of nodes */
function calculateRowsNeeded(nodeCount: number): number {
  return Math.ceil(nodeCount / MAX_NODES_PER_ROW);
}

/** Calculate minimum panel height needed for a layer with given number of nodes */
function calculatePanelHeightForLayer(nodeCount: number): number {
  if (nodeCount === 0) return 180; // Minimum default height
  const rowsNeeded = calculateRowsNeeded(nodeCount);
  if (rowsNeeded === 1) return 180; // Default single-row height
  // For multiple rows: base height + (extra rows * ROW_HEIGHT)
  return 180 + (rowsNeeded - 1) * ROW_HEIGHT;
}

export async function layoutWithElk(nodes: Node[], edges: Edge[]) {
  const withPanels = ensureTopologyLayerBands(nodes);
  const fixedNodes = withPanels.filter(isFixedBackgroundNode);
  const layoutNodes = withPanels.filter((n) => !isFixedBackgroundNode(n));

  const byId = new Map(layoutNodes.map((n) => [n.id, n]));
  const contains = edges.filter(isContainmentEdge).filter((e) => byId.has(e.source) && byId.has(e.target));
  const parentByChild = new Map<string, string>();
  contains.forEach((e) => {
    if (!parentByChild.has(e.target)) parentByChild.set(e.target, e.source);
  });

  const groups = new Map<number, Node[]>();
  layoutNodes.forEach((n) => {
    const l = layerForType(apiType(n));
    groups.set(l, [...(groups.get(l) ?? []), n]);
  });

  // Calculate panel height adjustments
  const panelHeightAdjustments = new Map<number, number>();
  for (const [layer, nodeArray] of groups.entries()) {
    const requiredHeight = calculatePanelHeightForLayer(nodeArray.length);
    panelHeightAdjustments.set(layer, requiredHeight);
  }

  // Recalculate Y positions based on expanded panel heights
  let cumulativeY = 0;
  const adjustedLayerY: Record<number, number> = {};
  for (let layer = 0; layer <= 5; layer++) {
    adjustedLayerY[layer] = cumulativeY;
    const panelHeight = panelHeightAdjustments.get(layer) ?? 168;
    cumulativeY += panelHeight + 10; // Add 10px gap between panels
  }

  const placedX = new Map<string, number>();
  const next = new Map<string, Node>();
  const panelUpdates = new Map<number, { newHeight: number; newY: number }>();

  const sortedLayers = [...groups.keys()].sort((a, b) => a - b);
  for (const layer of sortedLayers) {
    const arr = groups.get(layer) ?? [];
    arr.sort((a, b) => {
      const pa = parentByChild.get(a.id);
      const pb = parentByChild.get(b.id);
      const ax = pa ? (placedX.get(pa) ?? byId.get(pa)?.position.x ?? a.position.x) : a.position.x;
      const bx = pb ? (placedX.get(pb) ?? byId.get(pb)?.position.x ?? b.position.x) : b.position.x;
      if (ax !== bx) return ax - bx;
      return a.id.localeCompare(b.id);
    });

    const spacing = layer === 4 ? 280 : 320; // Increased from 220/260 for better horizontal spacing
    const baseY = adjustedLayerY[layer];
    const panelHeight = panelHeightAdjustments.get(layer) ?? 180;
    
    // Store panel updates for layer band nodes
    panelUpdates.set(layer, { newHeight: panelHeight, newY: baseY });

    // Split nodes into rows (max MAX_NODES_PER_ROW per row)
    const rows: Node[][] = [];
    for (let i = 0; i < arr.length; i += MAX_NODES_PER_ROW) {
      rows.push(arr.slice(i, i + MAX_NODES_PER_ROW));
    }

    // Position each row
    rows.forEach((rowNodes, rowIndex) => {
      // Calculate max height in this row
      const maxH = Math.max(1, ...rowNodes.map((n) => nodeSize(n).height));
      
      // Vertical padding/spacing between rows - increased for more space
      const ROW_VERTICAL_PADDING = 28; // Increased to 28px for better spacing
      
      // Calculate Y position for this row within the panel
      let rowY: number;
      if (rowIndex === 0) {
        // First row: centered in the 180px space
        rowY = baseY + 28 + (180 - 16 - maxH) / 2;
      } else {
        // Subsequent rows: positioned with ROW_HEIGHT spacing + padding
        rowY = baseY + 28 + (rowIndex * ROW_HEIGHT) + ROW_VERTICAL_PADDING;
      }

      // Calculate total width needed for this row
      const totalW = Math.max(1, rowNodes.length - 1) * spacing;
      const startX = Math.max(60, 660 - totalW / 2);

      // Position nodes in this row
      rowNodes.forEach((n, idx) => {
        const x = startX + idx * spacing;
        placedX.set(n.id, x);
        next.set(n.id, toAbsoluteLayoutNode(n, { x, y: rowY }));
      });
    });
  }

  // Update layer band nodes with new positions and heights
  const nextNodes = withPanels.map((n) => {
    if (n.type === "layerBand") {
      const metadata = (n.data as any)?.metadata as any;
      const layerNum = metadata?.bandLayer ?? -1;
      const update = panelUpdates.get(layerNum);
      if (update) {
        return {
          ...n,
          position: { ...n.position, y: update.newY },
          style: { ...n.style, height: update.newHeight },
          data: {
            ...n.data,
            metadata: {
              ...((n.data as any)?.metadata || {}),
              bandHeight: update.newHeight,
            },
          },
        };
      }
    }
    return next.get(n.id) ?? fixedNodes.find((f) => f.id === n.id) ?? n;
  });

  return { nodes: nextNodes, edges };
}

