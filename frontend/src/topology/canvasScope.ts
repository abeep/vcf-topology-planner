import type { Edge, Node } from "reactflow";

function isContainsEdge(e: Edge): boolean {
  const k = e.data as { linkKind?: string } | undefined;
  if (k?.linkKind === "dataPath" || k?.linkKind === "storagePath" || k?.linkKind === "mgmtPath") return false;
  return true;
}

export function collectDescendantIds(rootId: string, edges: Edge[]): Set<string> {
  const contains = edges.filter(isContainsEdge);
  const childrenByParent = new Map<string, string[]>();
  for (const e of contains) {
    const arr = childrenByParent.get(e.source) ?? [];
    arr.push(e.target);
    childrenByParent.set(e.source, arr);
  }
  const out = new Set<string>([rootId]);
  const stack = [rootId];
  while (stack.length) {
    const id = stack.pop()!;
    for (const c of childrenByParent.get(id) ?? []) {
      if (!out.has(c)) {
        out.add(c);
        stack.push(c);
      }
    }
  }
  return out;
}

/** When `scopeRootId` is set, show only that node and its descendants (contains subtree). */
export function filterGraphByScope(
  nodes: Node[],
  edges: Edge[],
  scopeRootId: string | null,
): { nodes: Node[]; edges: Edge[] } {
  if (!scopeRootId) {
    return { nodes, edges };
  }
  const reachable = collectDescendantIds(scopeRootId, edges);
  const filteredNodes = nodes.filter((n) => reachable.has(n.id));
  const idSet = new Set(filteredNodes.map((n) => n.id));
  const filteredEdges = edges.filter((e) => idSet.has(e.source) && idSet.has(e.target));
  return { nodes: filteredNodes, edges: filteredEdges };
}
