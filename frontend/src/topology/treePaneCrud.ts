import type { Edge, Node } from "reactflow";

type TopologyNodeData = {
  label?: string;
  apiType?: string;
  excludeFromTree?: boolean;
  metadata?: Record<string, unknown>;
};

export function getApiType(node: Node): string | null {
  const data = node.data as TopologyNodeData | undefined;
  return data?.apiType ?? null;
}

function nodeDimension(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function getNodeSize(node: Node): { width: number; height: number } {
  const style = (node.style ?? {}) as { width?: unknown; height?: unknown };
  const measured = ((node as Node & { measured?: { width?: unknown; height?: unknown } }).measured ?? {}) as {
    width?: unknown;
    height?: unknown;
  };
  const width = nodeDimension(node.width) ?? nodeDimension(measured.width) ?? nodeDimension(style.width) ?? 180;
  const height = nodeDimension(node.height) ?? nodeDimension(measured.height) ?? nodeDimension(style.height) ?? 64;
  return { width, height };
}

function absolutePosition(node: Node, byId: Map<string, Node>): { x: number; y: number } {
  let x = node.position.x;
  let y = node.position.y;
  let cur: Node | undefined = node;
  while (cur?.parentNode) {
    const p = byId.get(cur.parentNode as string);
    if (!p) break;
    x += p.position.x;
    y += p.position.y;
    cur = p;
  }
  return { x, y };
}

export const ALLOWED_PARENT_TYPES: Record<string, Set<string>> = {
  datacenter: new Set<string>(),
  "management-domain": new Set<string>(["datacenter"]),
  "workload-domain": new Set<string>(["datacenter"]),
  cluster: new Set<string>(["management-domain", "workload-domain"]),
  host: new Set<string>(["cluster"]),
  vcenter: new Set<string>(["datacenter", "management-domain"]),
  "vcf-operations": new Set<string>(["datacenter", "management-domain"]),
  "license-server": new Set<string>(["vcf-operations"]),
  "sddc-manager": new Set<string>(["datacenter", "management-domain"]),
  "nsx-manager": new Set<string>(["datacenter", "management-domain"]),
  "nsx-edge": new Set<string>(["datacenter", "management-domain", "workload-domain", "cluster"]),
  datastore: new Set<string>(["datacenter", "management-domain", "workload-domain", "cluster"]),
  "network-segment": new Set<string>(["datacenter", "management-domain", "workload-domain", "cluster"]),
  "virtual-machine": new Set<string>(["cluster", "application-group"]),
  "application-group": new Set<string>(["cluster"]),
};

export type PaletteModelNode = {
  id: string;
  label: string;
  type: string;
  children?: PaletteModelNode[];
};

export function flattenPaletteModel(model: PaletteModelNode[]): { type: string; label: string }[] {
  const out: { type: string; label: string }[] = [];
  function walk(n: PaletteModelNode) {
    out.push({ type: n.type, label: n.label });
    n.children?.forEach(walk);
  }
  model.forEach(walk);
  return out;
}

/** Root-only types: no allowed parent in the schema (e.g. datacenter). */
export function listRootPaletteOptions(all: { type: string; label: string }[]): { type: string; label: string }[] {
  return all.filter((x) => ALLOWED_PARENT_TYPES[x.type]?.size === 0);
}

export function listChildPaletteOptions(
  all: { type: string; label: string }[],
  parentApiType: string | null,
): { type: string; label: string }[] {
  if (!parentApiType) return [];
  return all.filter((x) => ALLOWED_PARENT_TYPES[x.type]?.has(parentApiType));
}

function isContainmentTreeEdge(e: Edge): boolean {
  const d = e.data as { linkKind?: string } | undefined;
  const k = d?.linkKind;
  if (k === "dataPath" || k === "storagePath" || k === "mgmtPath") return false;
  return true;
}

/** Containment subtree: rootId and all descendants via containment edges. */
export function collectSubtreeIds(edges: Edge[], rootId: string): Set<string> {
  const childrenBySource = new Map<string, string[]>();
  for (const e of edges) {
    if (!isContainmentTreeEdge(e)) continue;
    const arr = childrenBySource.get(e.source) ?? [];
    arr.push(e.target);
    childrenBySource.set(e.source, arr);
  }
  const out = new Set<string>();
  function walk(id: string) {
    if (out.has(id)) return;
    out.add(id);
    for (const c of childrenBySource.get(id) ?? []) walk(c);
  }
  walk(rootId);
  return out;
}

/** Also drop nodes that were nested under a deleted parent (React Flow parentNode). */
export function deleteTopologySubtree(nodes: Node[], edges: Edge[], rootId: string): { nodes: Node[]; edges: Edge[] } {
  let toDelete = collectSubtreeIds(edges, rootId);
  let changed = true;
  while (changed) {
    changed = false;
    for (const n of nodes) {
      if (toDelete.has(n.id)) continue;
      const p = n.parentNode;
      if (p && toDelete.has(String(p))) {
        toDelete.add(n.id);
        changed = true;
      }
    }
  }
  const nextNodes = nodes.filter((n) => !toDelete.has(n.id));
  const nextEdges = edges.filter((e) => !toDelete.has(e.source) && !toDelete.has(e.target));
  return { nodes: nextNodes, edges: nextEdges };
}

/**
 * Same behavior as canvas palette drop: new node + optional containment edge to target.
 * Pass targetNode = null for a free-floating root (no edge).
 */
export function insertPaletteItem(
  prevNodes: Node[],
  prevEdges: Edge[],
  item: { type: string; label: string },
  flowPosition: { x: number; y: number },
  targetNode: Node | null,
): { nodes: Node[]; edges: Edge[] } {
  const targetType = targetNode ? getApiType(targetNode) : null;
  const shouldNestInContainer = targetType === "application-group";
  let nextPosition = flowPosition;
  if (shouldNestInContainer && targetNode) {
    const byId = new Map(prevNodes.map((n) => [n.id, n]));
    const parentAbs = absolutePosition(targetNode, byId);
    nextPosition = {
      x: Math.max(8, flowPosition.x - parentAbs.x),
      y: Math.max(32, flowPosition.y - parentAbs.y),
    };
  }
  const id = `${item.type}-${crypto.randomUUID().slice(0, 8)}`;
  const newNode: Node =
    item.type === "application-group"
      ? {
          id,
          type: "applicationGroup",
          position: nextPosition,
          style: { width: 280, height: 200 },
          zIndex: 0,
          data: {
            label: item.label,
            apiType: "application-group",
            metadata: { collapsed: false },
          },
          ...(shouldNestInContainer && targetNode
            ? {
                parentNode: targetNode.id,
                extent: "parent" as const,
                expandParent: true,
              }
            : {}),
        }
      : {
          id,
          type: "default",
          position: nextPosition,
          style: { width: 180, height: 72 },
          data: { label: item.label, apiType: item.type },
          ...(shouldNestInContainer && targetNode
            ? {
                parentNode: targetNode.id,
                extent: "parent" as const,
                expandParent: true,
                zIndex: 1,
              }
            : {}),
        };

  let newNodes = prevNodes.concat(newNode);
  if (targetNode && getApiType(targetNode) === "application-group") {
    newNodes = newNodes.map((n) => (n.id === targetNode.id ? { ...n, zIndex: 0 } : n));
  }

  let newEdges = prevEdges;
  if (targetNode) {
    const exists = prevEdges.some((x) => x.source === targetNode.id && x.target === id);
    if (!exists) {
      newEdges = prevEdges.concat({
        id: `c-${targetNode.id}-${id}`,
        source: targetNode.id,
        target: id,
        data: { linkKind: "contains" },
      });
    }
  }

  return { nodes: newNodes, edges: newEdges };
}

export function flowPositionForChildOf(parent: Node, allNodes: Node[]): { x: number; y: number } {
  const byId = new Map(allNodes.map((n) => [n.id, n]));
  const abs = absolutePosition(parent, byId);
  const { height } = getNodeSize(parent);
  return { x: abs.x + 28, y: abs.y + height + 40 };
}

function stripParentContainerFields(n: Node): Node {
  const o = { ...(n as Node & { parentNode?: string; extent?: unknown; expandParent?: boolean; zIndex?: number }) };
  delete o.parentNode;
  delete o.extent;
  delete o.expandParent;
  delete o.zIndex;
  return o as Node;
}

export function validateReparent(
  nodes: Node[],
  edges: Edge[],
  nodeId: string,
  newParentId: string,
): { ok: true } | { ok: false; error: string } {
  if (nodeId === newParentId) return { ok: false, error: "Cannot drop a node onto itself." };
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const child = byId.get(nodeId);
  const newParent = byId.get(newParentId);
  if (!child || !newParent) return { ok: false, error: "Node not found." };
  const childType = getApiType(child);
  const parentType = getApiType(newParent);
  if (!childType || !parentType) return { ok: false, error: "Missing node type (apiType)." };
  if (!ALLOWED_PARENT_TYPES[childType]?.has(parentType)) {
    return { ok: false, error: `A ${childType} cannot be placed under a ${parentType}.` };
  }
  const subtree = collectSubtreeIds(edges, nodeId);
  if (subtree.has(newParentId)) {
    return { ok: false, error: "Cannot move under a descendant (would create a cycle)." };
  }
  if (edges.some((e) => isContainmentTreeEdge(e) && e.source === newParentId && e.target === nodeId)) {
    return { ok: false, error: "Already a direct child of this parent." };
  }
  return { ok: true };
}

/**
 * Move an existing node under a new containment parent (tree edge source → target).
 * Updates optional React Flow `parentNode` when the new parent is an application group.
 */
export function reparentContainmentNode(
  nodes: Node[],
  edges: Edge[],
  nodeId: string,
  newParentId: string,
): { ok: true; nodes: Node[]; edges: Edge[] } | { ok: false; error: string } {
  const v = validateReparent(nodes, edges, nodeId, newParentId);
  if (!v.ok) return v;

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const child = byId.get(nodeId)!;
  const newParent = byId.get(newParentId)!;
  const parentType = getApiType(newParent)!;
  const nest = parentType === "application-group";

  const nextEdges = edges.filter((e) => !(isContainmentTreeEdge(e) && e.target === nodeId));
  const newEdge: Edge = {
    id: `c-${newParentId}-${nodeId}-${Date.now()}`,
    source: newParentId,
    target: nodeId,
    data: { linkKind: "contains" },
  };
  const withEdge = nextEdges.concat(newEdge);

  const absPlacement = flowPositionForChildOf(newParent, nodes);

  let updated: Node;
  if (nest) {
    const pAbs = absolutePosition(newParent, byId);
    updated = {
      ...child,
      position: {
        x: absPlacement.x - pAbs.x,
        y: absPlacement.y - pAbs.y,
      },
      parentNode: newParentId,
      extent: "parent",
      expandParent: true,
      zIndex: 1,
    };
  } else {
    const base = stripParentContainerFields(child);
    updated = {
      ...base,
      position: { x: absPlacement.x, y: absPlacement.y },
    };
  }

  let nextNodes = nodes.map((n) => {
    if (n.id === nodeId) return updated;
    if (nest && n.id === newParentId) return { ...n, zIndex: 0 };
    return n;
  });

  return { ok: true, nodes: nextNodes, edges: withEdge };
}
