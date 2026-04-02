import type { Edge, Node } from "reactflow";

import { ensureTopologyLayerBands, yForNodeCenteredInPanel } from "./topologyPanels";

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
 * Band-aware deterministic layout (hierarchy-first).
 * Ensures the six canonical topology panel rows (layer bands) exist, then places nodes horizontally per layer
 * inside the matching panel band.
 */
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

  const layerYFallback: Record<number, number> = {
    0: 36,
    1: 220,
    2: 420,
    3: 600,
    4: 780,
    5: 950,
  };

  const groups = new Map<number, Node[]>();
  layoutNodes.forEach((n) => {
    const l = layerForType(apiType(n));
    groups.set(l, [...(groups.get(l) ?? []), n]);
  });

  const placedX = new Map<string, number>();
  const next = new Map<string, Node>();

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

    const spacing = layer === 4 ? 220 : 260;
    const totalW = Math.max(1, arr.length - 1) * spacing;
    const startX = Math.max(60, 660 - totalW / 2);

    /** One shared row Y per layer so nodes align horizontally; centering uses max height in the row. */
    const maxH = Math.max(1, ...arr.map((n) => nodeSize(n).height));
    const fallbackY = layerYFallback[layer] ?? arr[0]?.position.y ?? 0;
    const rowY = yForNodeCenteredInPanel(layer, maxH, fallbackY);

    arr.forEach((n, idx) => {
      const x = startX + idx * spacing;
      placedX.set(n.id, x);
      next.set(n.id, toAbsoluteLayoutNode(n, { x, y: rowY }));
    });
  }

  const nextNodes = withPanels.map((n) => next.get(n.id) ?? fixedNodes.find((f) => f.id === n.id) ?? n);
  return { nodes: nextNodes, edges };
}

