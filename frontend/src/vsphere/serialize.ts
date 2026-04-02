import type { Edge, Node } from "reactflow";

import { absolutePosition } from "../topology/groupSelection";
import type { VsphereEdgeData, VsphereNodeData } from "./types";

export type TopologyNodeCreatePayload = {
  external_id: string;
  type: string;
  name: string;
  site_ref: string | null;
  tenant_ref: string | null;
  parent_external_id: string | null;
  properties: Record<string, unknown>;
  metadata: Record<string, unknown>;
  position_x: number | null;
  position_y: number | null;
};

export type TopologyEdgeCreatePayload = {
  external_id: string;
  type: string;
  source_external_id: string;
  target_external_id: string;
  properties: Record<string, unknown>;
  metadata: Record<string, unknown>;
};

function isExcluded(n: Node): boolean {
  const d = n.data as VsphereNodeData | undefined;
  return Boolean(d?.excludeFromTree);
}

function isContainsEdge(e: Edge): boolean {
  const d = e.data as VsphereEdgeData | undefined;
  const k = d?.linkKind;
  if (k === "dataPath" || k === "storagePath" || k === "mgmtPath") return false;
  return true;
}

/** Topological order: parents before children (contains forest). */
function orderNodesForCreate(nodes: Node[], edges: Edge[]): Node[] {
  const list = nodes.filter((n) => !isExcluded(n));
  const ids = new Set(list.map((n) => n.id));
  const contains = edges.filter((e) => isContainsEdge(e) && ids.has(e.source) && ids.has(e.target));

  const parentByChild = new Map<string, string>();
  for (const e of contains) {
    parentByChild.set(e.target, e.source);
  }

  const depth = new Map<string, number>();
  function getDepth(id: string): number {
    if (depth.has(id)) return depth.get(id)!;
    const p = parentByChild.get(id);
    const d = p === undefined ? 0 : getDepth(p) + 1;
    depth.set(id, d);
    return d;
  }
  for (const n of list) getDepth(n.id);

  return [...list].sort((a, b) => (depth.get(a.id) ?? 0) - (depth.get(b.id) ?? 0));
}

function nodeToCreate(n: Node, all: Node[]): TopologyNodeCreatePayload | null {
  const d = n.data as VsphereNodeData | undefined;
  if (!d?.apiType) return null;
  const props = { ...(d.properties ?? {}) };
  const meta = { ...(d.metadata ?? {}) };
  const abs = absolutePosition(n, all);
  return {
    external_id: n.id,
    type: d.apiType,
    name: typeof d.label === "string" ? d.label : n.id,
    site_ref: null,
    tenant_ref: null,
    parent_external_id: null,
    properties: props,
    metadata: meta,
    position_x: abs.x,
    position_y: abs.y,
  };
}

/** Resolve `parent_external_id` from contains edges (first parent wins). */
function attachParents(
  creates: TopologyNodeCreatePayload[],
  edges: Edge[],
): TopologyNodeCreatePayload[] {
  const contains = edges.filter(isContainsEdge);
  const parentByChild = new Map<string, string>();
  for (const e of contains) {
    if (!parentByChild.has(e.target)) parentByChild.set(e.target, e.source);
  }
  return creates.map((c) => {
    if (c.type === "datacenter") {
      return { ...c, parent_external_id: null };
    }
    const p = parentByChild.get(c.external_id);
    return { ...c, parent_external_id: p ?? null };
  });
}

function linkKindToApiEdgeType(kind: VsphereEdgeData["linkKind"] | undefined): string {
  if (kind === "contains" || kind === undefined) return "contains";
  return "connected_to";
}

/**
 * Builds API payloads from the canvas. `contains` relationships are represented both as
 * `parent_external_id` on nodes (for create order) and as explicit edges for non-auto edges;
 * the backend auto-creates `contains` edges when nodes are POSTed with a parent, so callers
 * should only POST `extraEdges` for non-contains types.
 */
export function buildTopologyImportPayload(nodes: Node[], edges: Edge[]) {
  const ordered = orderNodesForCreate(nodes, edges);
  const raw = ordered.map((n) => nodeToCreate(n, nodes)).filter((x): x is TopologyNodeCreatePayload => x !== null);
  const nodeCreates = attachParents(raw, edges);

  const idSet = new Set(nodeCreates.map((n) => n.external_id));
  const extraEdges: TopologyEdgeCreatePayload[] = [];

  for (const e of edges) {
    if (!idSet.has(e.source) || !idSet.has(e.target)) continue;
    const d = e.data as VsphereEdgeData | undefined;
    const kind = d?.linkKind ?? "contains";
    if (kind === "contains") continue;

    const apiType = linkKindToApiEdgeType(kind);
    extraEdges.push({
      external_id: `rf-${e.id}`.slice(0, 120),
      type: apiType,
      source_external_id: e.source,
      target_external_id: e.target,
      properties: {
        diagramLinkKind: kind,
      },
      metadata: {},
    });
  }

  return { nodeCreates, extraEdges };
}

export function exportDiagramJson(nodes: Node[], edges: Edge[]) {
  return {
    version: 1 as const,
    generatedAt: new Date().toISOString(),
    nodes,
    edges,
  };
}
