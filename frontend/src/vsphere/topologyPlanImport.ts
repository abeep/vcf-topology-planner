import type { Edge, Node } from "reactflow";

import type { TopologyEdgeRead, TopologyNodeRead, TopologyPlanDetail } from "../lib/api/topologyGraph";
import type { VsphereEdgeData, VsphereNodeData } from "./types";

function strokeForLinkKind(kind: VsphereEdgeData["linkKind"]): string {
  if (kind === "dataPath") return "#15803d";
  if (kind === "storagePath") return "#c2410c";
  if (kind === "mgmtPath") return "#0369a1";
  return "#3f3f46";
}

function apiEdgeToRf(e: TopologyEdgeRead): Edge<VsphereEdgeData> {
  const t = e.type;
  let linkKind: VsphereEdgeData["linkKind"] = "contains";
  if (t === "contains") {
    linkKind = "contains";
  } else if (t === "connected_to") {
    const dk = e.properties?.diagramLinkKind;
    if (dk === "dataPath" || dk === "storagePath" || dk === "mgmtPath") {
      linkKind = dk;
    } else {
      linkKind = "dataPath";
    }
  } else {
    linkKind = "mgmtPath";
  }

  const apiEdgeType: VsphereEdgeData["apiEdgeType"] =
    t === "contains" ? "contains" : t === "depends_on" ? "depends_on" : "connected_to";

  return {
    id: e.external_id,
    source: e.source_external_id,
    target: e.target_external_id,
    type: "vsphereCategory",
    data: { linkKind, apiEdgeType },
    style: {
      stroke: strokeForLinkKind(linkKind),
      strokeWidth: linkKind === "contains" ? 1.5 : 2,
    },
  };
}

function apiNodeToRf(n: TopologyNodeRead): Node<VsphereNodeData> {
  const x = n.position_x ?? 0;
  const y = n.position_y ?? 0;
  const apiType = n.type;
  const meta = (n.metadata && typeof n.metadata === "object" ? n.metadata : {}) as Record<string, unknown>;
  const data: VsphereNodeData = {
    label: n.name,
    apiType,
    properties: (n.properties && typeof n.properties === "object" ? n.properties : {}) as Record<string, unknown>,
    metadata: meta,
  };

  if (apiType === "application-group") {
    const collapsed = Boolean(meta.collapsed);
    return {
      id: n.external_id,
      type: "applicationGroup",
      position: { x, y },
      style: { width: 280, height: 200 },
      zIndex: 0,
      data: { ...data, metadata: { ...meta, collapsed } },
    };
  }

  return {
    id: n.external_id,
    type: "default",
    position: { x, y },
    data,
  };
}

/**
 * Builds React Flow graph from the persisted topology plan payload (GET …/topology-plans/{id}).
 */
export function topologyPlanDetailToFlow(detail: TopologyPlanDetail): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = detail.nodes.map(apiNodeToRf);

  const edges: Edge[] = [];
  const containsSeen = new Set<string>();

  for (const e of detail.edges) {
    edges.push(apiEdgeToRf(e));
    if (e.type === "contains") {
      containsSeen.add(`${e.source_external_id}\0${e.target_external_id}`);
    }
  }

  for (const n of detail.nodes) {
    const p = n.parent_external_id;
    if (!p) continue;
    const key = `${p}\0${n.external_id}`;
    if (containsSeen.has(key)) continue;
    containsSeen.add(key);
    const linkKind = "contains" as const;
    edges.push({
      id: `parent-edge-${n.external_id}`,
      source: p,
      target: n.external_id,
      type: "vsphereCategory",
      data: { linkKind, apiEdgeType: "contains" },
      style: { stroke: strokeForLinkKind(linkKind), strokeWidth: 1.5 },
    });
  }

  return { nodes, edges };
}
