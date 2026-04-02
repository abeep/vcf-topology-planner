import type { Edge, Node } from "reactflow";

/** One upgrade step badge (sequence order + palette color) shown on topology nodes during simulation. */
export type SimulationStepBadgeItem = {
  order: number;
  color: string;
};

/** Semantic edge category for styling and API mapping (non-contains). */
export type VsphereLinkKind = "contains" | "dataPath" | "storagePath" | "mgmtPath";

export type VsphereNodeData = {
  label: string;
  subtitle?: string;
  /** When true, node is diagram chrome (layer band, physical placeholder) and omitted from hierarchy tree + API export. */
  excludeFromTree?: boolean;
  /** Backend `topology_nodes.type` when persisted. */
  apiType?: string;
  /** Extra properties mirrored to API `properties`. */
  properties?: Record<string, unknown>;
  /** Extra metadata mirrored to API `metadata`. */
  metadata?: Record<string, unknown>;
  /** Visual variant for custom components. */
  variant?: "default" | "cluster" | "vm" | "host" | "network" | "datastore" | "vc" | "vcf" | "license" | "physical";
  /** Set by upgrade simulation canvas: step sequence numbers targeting this node (colored badges). */
  simulationStepBadges?: SimulationStepBadgeItem[];
};

export type VsphereEdgeData = {
  linkKind: VsphereLinkKind;
  /** Maps to API `topology_edges.type` when persisting non-contains edges. */
  apiEdgeType?: "contains" | "connected_to" | "depends_on";
};

export type VsphereDiagramJson = {
  version: 1;
  generatedAt: string;
  nodes: Node[];
  edges: Edge[];
};
