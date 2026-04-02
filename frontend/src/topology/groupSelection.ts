import type { Edge, Node } from "reactflow";

type NodeData = {
  label?: string;
  apiType?: string;
  metadata?: Record<string, unknown>;
};

function isContainsEdge(e: Edge): boolean {
  const k = e.data as { linkKind?: string } | undefined;
  if (k?.linkKind === "dataPath" || k?.linkKind === "storagePath" || k?.linkKind === "mgmtPath") return false;
  return true;
}

function getContainsParent(childId: string, edges: Edge[]): string | null {
  const e = edges.find((x) => x.target === childId && isContainsEdge(x));
  return e?.source ?? null;
}

/** Absolute flow position (sums parent chain). */
export function absolutePosition(n: Node, all: Node[]): { x: number; y: number } {
  let x = n.position.x;
  let y = n.position.y;
  let cur: Node | undefined = n;
  const byId = new Map(all.map((node) => [node.id, node]));
  while (cur?.parentNode) {
    const p = byId.get(cur.parentNode as string);
    if (!p) break;
    x += p.position.x;
    y += p.position.y;
    cur = p;
  }
  return { x, y };
}

const PAD = 16;
const HEADER = 28;

/**
 * Group ≥2 sibling VMs under the same cluster into a new application-group (nested on canvas).
 */
export function groupSelectedVirtualMachines(
  nodes: Node[],
  edges: Edge[],
  selectedIds: string[],
): { nodes: Node[]; edges: Edge[] } | { error: string } {
  const ids = [...new Set(selectedIds)].filter((id) => nodes.some((n) => n.id === id));
  if (ids.length < 2) {
    return { error: "Select at least two nodes to group." };
  }

  const selected = ids.map((id) => nodes.find((n) => n.id === id)!).filter(Boolean);
  const vmNodes = selected.filter((n) => {
    const d = n.data as NodeData | undefined;
    return d?.apiType === "virtual-machine";
  });
  if (vmNodes.length !== ids.length) {
    return { error: "Only virtual-machine nodes can be grouped (MVP)." };
  }

  const parents = new Set<string>();
  for (const vm of vmNodes) {
    const p = getContainsParent(vm.id, edges);
    if (!p) {
      return { error: "Each VM must be connected to its parent with a contains edge." };
    }
    parents.add(p);
  }
  if (parents.size !== 1) {
    return { error: "Selected VMs must share the same parent cluster." };
  }
  const clusterId = [...parents][0];
  const cluster = nodes.find((n) => n.id === clusterId);
  const cd = cluster?.data as NodeData | undefined;
  if (!cluster || cd?.apiType !== "cluster") {
    return { error: "Parent must be a cluster node." };
  }

  const abs = vmNodes.map((vm) => absolutePosition(vm, nodes));
  const minX = Math.min(...abs.map((p) => p.x));
  const minY = Math.min(...abs.map((p) => p.y));
  const maxX = Math.max(...abs.map((p) => p.x + 160));
  const maxY = Math.max(...abs.map((p) => p.y + 56));

  const gw = Math.max(240, maxX - minX + PAD * 2);
  const gh = Math.max(140, maxY - minY + PAD * 2 + HEADER);
  const groupPos = { x: minX - PAD, y: minY - PAD - HEADER };

  const groupId = `application-group-${crypto.randomUUID().slice(0, 8)}`;

  const groupNode: Node = {
    id: groupId,
    type: "applicationGroup",
    position: groupPos,
    style: { width: gw, height: gh },
    data: {
      label: "Application group",
      apiType: "application-group",
      metadata: { collapsed: false },
    },
    zIndex: 0,
  };

  const nextNodes: Node[] = [];
  for (const n of nodes) {
    if (n.id === clusterId) {
      nextNodes.push(n);
      continue;
    }
    if (ids.includes(n.id)) {
      const a = absolutePosition(n, nodes);
      const relX = a.x - groupPos.x;
      const relY = a.y - groupPos.y;
      nextNodes.push({
        ...n,
        parentNode: groupId,
        expandParent: true,
        extent: "parent" as const,
        position: { x: relX, y: relY },
        zIndex: 1,
      });
      continue;
    }
    nextNodes.push(n);
  }
  const nextEdges: Edge[] = [];
  for (const e of edges) {
    if (!isContainsEdge(e)) {
      nextEdges.push(e);
      continue;
    }
    if (ids.includes(e.target) && e.source === clusterId) {
      continue;
    }
    nextEdges.push(e);
  }
  nextEdges.push({
    id: `c-${clusterId}-${groupId}`,
    source: clusterId,
    target: groupId,
    data: { linkKind: "contains" },
  });
  for (const vmId of ids) {
    nextEdges.push({
      id: `c-${groupId}-${vmId}`,
      source: groupId,
      target: vmId,
      data: { linkKind: "contains" },
    });
  }

  nextNodes.unshift(groupNode);

  return { nodes: nextNodes, edges: nextEdges };
}

export function canGroupSelection(nodes: Node[], edges: Edge[], selectedIds: string[]): boolean {
  if (selectedIds.length < 2) return false;
  const result = groupSelectedVirtualMachines(nodes, edges, selectedIds);
  return !("error" in result);
}
