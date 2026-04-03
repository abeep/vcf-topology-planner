import type { Node } from "reactflow";

/** Canvas width for horizontal panel bands (matches reference diagram). */
export const TOPOLOGY_PANEL_WIDTH = 1600; // Increased from 1320 to accommodate more spacing

export type TopologyPanelDef = {
  id: string;
  label: string;
  y: number;
  height: number;
  /** Matches `layerForType` in elkLayout — nodes in this layer are placed inside this band on auto-layout. */
  layer: number;
};

/**
 * Six stacked horizontal panels (layer bands) for the VMware-style topology canvas.
 * Auto-layout places nodes vertically within the band that matches their logical layer.
 * Panels are organized semantically from top to bottom.
 */
export const TOPOLOGY_PANELS: TopologyPanelDef[] = [
  { id: "vsp-band-vm", label: "Running virtual machines", y: 0, height: 180, layer: 0 },
  { id: "vsp-band-net", label: "Virtual networking & storage", y: 200, height: 200, layer: 1 },
  {
    id: "vsp-band-cluster",
    label: "vSphere cluster (HA / DRS / resource pools)",
    y: 420,
    height: 190,
    layer: 2,
  },
  { id: "vsp-band-vc", label: "vCenter Server management", y: 630, height: 180, layer: 3 },
  { id: "vsp-band-esxi", label: "Hypervisor (ESXi)", y: 830, height: 180, layer: 4 },
  { id: "vsp-band-phys", label: "Physical infrastructure", y: 1030, height: 170, layer: 5 },
];

export function topologyPanelByLayer(layer: number): TopologyPanelDef | undefined {
  return TOPOLOGY_PANELS.find((p) => p.layer === layer);
}

/** Minimum padding from the top of a panel band to the node top (before vertical centering). */
export const PANEL_NODE_TOP_INSET = 28;

export function yForLayerInsidePanel(layer: number, fallbackY: number): number {
  const p = topologyPanelByLayer(layer);
  if (!p) return fallbackY;
  return p.y + PANEL_NODE_TOP_INSET;
}

/**
 * Place the top of a node vertically inside its panel band: prefer a small top inset, or center
 * the node if it is shorter than the band (keeps nodes visually inside the dashed panel row).
 */
export function yForNodeCenteredInPanel(layer: number, nodeHeight: number, fallbackY: number): number {
  const p = topologyPanelByLayer(layer);
  if (!p) return fallbackY;
  const bottomPad = 8;
  const topPad = 8;
  const inner = p.height - topPad - bottomPad;
  if (nodeHeight >= inner) {
    return p.y + topPad;
  }
  return p.y + topPad + (inner - nodeHeight) / 2;
}

/** React Flow `layerBand` node used as a non-interactive backdrop row. */
export function buildLayerBandNode(def: TopologyPanelDef, idOverride?: string): Node {
  const id = idOverride ?? def.id;
  return {
    id,
    type: "layerBand",
    position: { x: 0, y: def.y },
    draggable: false,
    selectable: true,
    focusable: false,
    zIndex: -2,
    style: { width: TOPOLOGY_PANEL_WIDTH, height: def.height },
    data: {
      label: def.label,
      excludeFromTree: true,
      variant: "default",
      metadata: { bandHeight: def.height, panelId: def.id, bandLayer: def.layer },
    },
  };
}

/**
 * Ensures all canonical panel band nodes exist (by id). Used by auto-layout so nodes can be arranged inside them.
 */
export function ensureTopologyLayerBands(nodes: Node[]): Node[] {
  const ids = new Set(nodes.map((n) => n.id));
  const extra: Node[] = [];
  for (const p of TOPOLOGY_PANELS) {
    if (ids.has(p.id)) continue;
    extra.push(buildLayerBandNode(p));
    ids.add(p.id);
  }
  return extra.length ? [...nodes, ...extra] : nodes;
}

export function findTopologyPanelDefById(panelId: string): TopologyPanelDef | undefined {
  return TOPOLOGY_PANELS.find((p) => p.id === panelId);
}
