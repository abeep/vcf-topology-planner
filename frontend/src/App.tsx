import { type DragEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import {
  ALLOWED_PARENT_TYPES,
  deleteTopologySubtree,
  flattenPaletteModel,
  flowPositionForChildOf,
  getApiType,
  insertPaletteItem,
  listChildPaletteOptions,
  listRootPaletteOptions,
  reparentContainmentNode,
  type PaletteModelNode,
  validateReparent,
} from "./topology/treePaneCrud";

import { DrPlansWorkspace } from "./components/DrPlansWorkspace";
import { UpgradePlansWorkspace } from "./components/UpgradePlansWorkspace";
import { TopologyPlansSummary } from "./components/TopologyPlansSummary";
import { TopologyToolbar } from "./components/TopologyToolbar";
import { TopologyDefinitionPage } from "./pages/TopologyDefinitionPage";
import { TopologyVisualizationPage } from "./pages/TopologyVisualizationPage";
import { TopologyListPage } from "./pages/TopologyListPage";
import { fetchTopologyPlanDetail } from "./lib/api/topologyGraph";
import { saveTopologyDefinition } from "./lib/api/topologyPlans";
import { usePersistedBoolean } from "./hooks/usePersistedBoolean";
import { vsphereEdgeTypes, vsphereNodeTypes } from "./components/vsphere/nodeTypes";
import { canGroupSelection, groupSelectedVirtualMachines } from "./topology/groupSelection";
import { layoutWithElk, resolveNodeOverlaps } from "./topology/layout/elkLayout";
import { topologyPlanDetailToFlow } from "./vsphere/topologyPlanImport";
import { buildLayerBandNode, findTopologyPanelDefById, TOPOLOGY_PANELS } from "./topology/layout/topologyPanels";
import { buildVsphereReferenceTopology } from "./vsphere/referenceLayout";
import { JointJsWorkspace } from "./components/JointJsWorkspace";
import { EditModeContext } from "./topology/editModeContext";
import "./components/vsphere/vsphere.css";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  ReactFlowProvider,
  addEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
} from "reactflow";
import "reactflow/dist/style.css";

/** Top menu — wire to real routes or views when you add them */
const MENU: { id: string; label: string }[] = [
  { id: "topology", label: "Topology" },
  { id: "topology-list", label: "Saved Topologies" },
  { id: "topology-def", label: "Define Topology" },
  { id: "dr", label: "DR plans" },
  { id: "jointjs", label: "JointJS (prototype)" },
  { id: "upgrade", label: "Upgrade" },
  { id: "simulation", label: "Simulation" },
];

/**
 * Canonical containment palette — aligned with backend `ALLOWED_PARENT_TYPES` and functional spec:
 * - Canvas-visible root: **Datacenter** (Site is ownership/filter only).
 * - **Management domain** and **Workload domain** are **siblings** under Datacenter (both are direct children of DC).
 * - **Cluster** attaches to either domain; **Host** attaches to Cluster.
 * (If you meant “workflow” — in VCF this is **Workload domain**, not a separate “workflow domain”.)
 */
const PALETTE_MODEL: PaletteModelNode[] = [
  {
    id: "pal-dc",
    label: "Datacenter",
    type: "datacenter",
    children: [
      {
        id: "pal-md",
        label: "Management domain",
        type: "management-domain",
        children: [
          {
            id: "pal-md-cluster",
            label: "Cluster",
            type: "cluster",
            children: [
              { id: "pal-md-host", label: "Host", type: "host" },
              { id: "pal-md-vm", label: "Virtual machine", type: "virtual-machine" },
              { id: "pal-md-appg", label: "Application group", type: "application-group" },
            ],
          },
          { id: "pal-md-vc", label: "vCenter", type: "vcenter" },
          {
            id: "pal-md-vcf",
            label: "VCF Operations",
            type: "vcf-operations",
            children: [{ id: "pal-md-lic", label: "License server", type: "license-server" }],
          },
          { id: "pal-md-sddc", label: "SDDC Manager", type: "sddc-manager" },
          { id: "pal-md-nsx", label: "NSX Manager", type: "nsx-manager" },
        ],
      },
      {
        id: "pal-wd",
        label: "Workload domain",
        type: "workload-domain",
        children: [
          {
            id: "pal-wd-cluster",
            label: "Cluster",
            type: "cluster",
            children: [
              { id: "pal-wd-host", label: "Host", type: "host" },
              { id: "pal-wd-vm", label: "Virtual machine", type: "virtual-machine" },
              { id: "pal-wd-appg", label: "Application group", type: "application-group" },
            ],
          },
          { id: "pal-wd-edge", label: "NSX Edge", type: "nsx-edge" },
        ],
      },
    ],
  },
];

const DND_MIME = "application/reactflow";

export type TopologyTreeItem = { id: string; label: string; children: TopologyTreeItem[] };
type TopologyNodeData = {
  label?: string;
  apiType?: string;
  excludeFromTree?: boolean;
  metadata?: Record<string, unknown>;
};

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

function findDropTarget(nodes: Node[], position: { x: number; y: number }, childType: string): Node | null {
  const allowed = ALLOWED_PARENT_TYPES[childType];
  if (!allowed || allowed.size === 0) return null;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const candidates = nodes.filter((n) => {
    const parentType = getApiType(n);
    if (!parentType || !allowed.has(parentType)) return false;
    const abs = absolutePosition(n, byId);
    const { width, height } = getNodeSize(n);
    return (
      position.x >= abs.x &&
      position.x <= abs.x + width &&
      position.y >= abs.y &&
      position.y <= abs.y + height
    );
  });
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const sa = getNodeSize(a);
    const sb = getNodeSize(b);
    return sa.width * sa.height - sb.width * sb.height;
  });
  return candidates[0] ?? null;
}

function nodeLabel(node: Node): string {
  const d = node.data;
  if (d && typeof d === "object" && "label" in d && typeof (d as { label: unknown }).label === "string") {
    return (d as { label: string }).label;
  }
  return node.id;
}

function nodeExcludedFromTree(n: Node): boolean {
  const d = n.data as TopologyNodeData | undefined;
  return Boolean(d?.excludeFromTree);
}

/** vSphere-style paths are excluded so the left tree stays a containment forest. */
function isTopologyTreeEdge(e: Edge): boolean {
  const d = e.data as { linkKind?: string } | undefined;
  const k = d?.linkKind;
  if (k === "dataPath" || k === "storagePath" || k === "mgmtPath") return false;
  return true;
}

/** Parent = edge source, child = edge target. Roots = nodes that are never a target. */
export function buildTopologyTree(nodes: Node[], edges: Edge[]): TopologyTreeItem[] {
  const canvasNodes = nodes.filter((n) => !nodeExcludedFromTree(n));
  if (canvasNodes.length === 0) return [];

  const byId = new Map(canvasNodes.map((n) => [n.id, n]));
  const ids = new Set(canvasNodes.map((n) => n.id));
  const treeEdges = edges.filter((e) => isTopologyTreeEdge(e) && ids.has(e.source) && ids.has(e.target));

  const isTarget = new Set(treeEdges.map((e) => e.target));
  const childrenBySource = new Map<string, string[]>();
  for (const e of treeEdges) {
    if (!byId.has(e.source) || !byId.has(e.target)) continue;
    const arr = childrenBySource.get(e.source) ?? [];
    arr.push(e.target);
    childrenBySource.set(e.source, arr);
  }
  for (const arr of childrenBySource.values()) {
    arr.sort((a, b) => a.localeCompare(b));
  }

  let rootIds = canvasNodes.filter((n) => !isTarget.has(n.id)).map((n) => n.id);
  rootIds.sort((a, b) => a.localeCompare(b));

  if (rootIds.length === 0) {
    return canvasNodes.map((n) => ({ id: n.id, label: nodeLabel(n), children: [] }));
  }

  const covered = new Set<string>();

  function build(id: string, stack: Set<string>): TopologyTreeItem | null {
    if (stack.has(id)) return null;
    stack.add(id);
    const childIds = (childrenBySource.get(id) ?? []).filter((cid) => byId.has(cid));
    const children: TopologyTreeItem[] = [];
    for (const cid of childIds) {
      if (covered.has(cid)) continue;
      const sub = build(cid, stack);
      if (sub) children.push(sub);
    }
    stack.delete(id);
    covered.add(id);
    return { id, label: nodeLabel(byId.get(id)!), children };
  }

  const forest: TopologyTreeItem[] = [];
  for (const rid of rootIds) {
    const t = build(rid, new Set());
    if (t) forest.push(t);
  }

  for (const n of canvasNodes) {
    if (!covered.has(n.id)) {
      forest.push({ id: n.id, label: nodeLabel(n), children: [] });
    }
  }

  return forest;
}

function PaletteModelBranch({
  node,
  depth,
  onDragStart,
}: {
  node: PaletteModelNode;
  depth: number;
  onDragStart: (event: DragEvent, item: { type: string; label: string }) => void;
}) {
  const item = { type: node.type, label: node.label };
  const kids = node.children ?? [];

  return (
    <div className="paletteBranch" style={{ paddingLeft: depth === 0 ? 0 : 12 }}>
      <button
        type="button"
        className="paletteChip paletteChipTree"
        draggable
        onDragStart={(e) => onDragStart(e, item)}
      >
        {node.label}
      </button>
      {kids.length > 0 ? (
        <div className="paletteBranchChildren" role="group">
          {kids.map((ch) => (
            <PaletteModelBranch key={ch.id} node={ch} depth={depth + 1} onDragStart={onDragStart} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Palette({ onCollapse, editMode = true }: { onCollapse?: () => void; editMode?: boolean }) {
  const onDragStart = (event: DragEvent, item: { type: string; label: string }) => {
    event.dataTransfer.setData(DND_MIME, JSON.stringify(item));
    event.dataTransfer.effectAllowed = "move";
  };

  const onPanelDragStart = (event: DragEvent, panelId: string) => {
    event.dataTransfer.setData(DND_MIME, JSON.stringify({ kind: "layerBand", panelId }));
    event.dataTransfer.effectAllowed = "copy";
  };

  return (
    <aside
      className="palette paletteRight"
      aria-label="Node palette"
      style={{ pointerEvents: editMode ? "auto" : "none", opacity: editMode ? 1 : 0.55 }}
    >
      <div className="flowPaneSideHeader flowPaneSideHeaderPalette">
        <p className="paletteTitle">Palette (model order)</p>
        {onCollapse ? (
          <button
            type="button"
            className="flowPaneSideCollapseBtn"
            onClick={onCollapse}
            aria-label="Hide palette"
            title="Hide panel"
          >
            ▶
          </button>
        ) : null}
      </div>
      <p className="paletteHelp">
        Drag a type onto a compatible node/container to auto-link containment, or drop on empty canvas and connect{" "}
        <strong>source → target</strong> manually.
      </p>
      <p className="paletteModelNote">
        <strong>Workload domain</strong> is placed under <strong>Datacenter</strong>, as a <em>sibling</em> of{" "}
        <strong>Management domain</strong> (not under it). Clusters go under either domain.
      </p>
      <div className="paletteModelTree">
        {PALETTE_MODEL.map((n) => (
          <PaletteModelBranch key={n.id} node={n} depth={0} onDragStart={onDragStart} />
        ))}
      </div>
      <p className="paletteSectionTitle">Topology panels</p>
      <p className="palettePanelHelp">
        Horizontal row bands (e.g. <strong>Running virtual machines</strong>, <strong>vCenter Server management</strong>).
        Drop on the canvas to add; <strong>Auto-layout</strong> aligns nodes into these rows.
      </p>
      <div className="palettePanelGrid" role="group" aria-label="Topology panel components">
        {TOPOLOGY_PANELS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="paletteChip paletteChipPanel"
            draggable
            onDragStart={(e) => onPanelDragStart(e, p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>
    </aside>
  );
}

const TREE_DND_MIME = "application/x-vcf-topology-node-id";

function TreeBranch({
  item,
  depth,
  expanded,
  toggle,
  selectedId,
  onSelect,
  editMode,
  nodes,
  edges,
  dragSourceId,
  dropHover,
  onDragRowStart,
  onDragRowEnd,
  onDragRowHover,
  onDropOnRow,
  onRowContextMenu,
}: {
  item: TopologyTreeItem;
  depth: number;
  expanded: Set<string>;
  toggle: (id: string) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  editMode: boolean;
  nodes: Node[];
  edges: Edge[];
  dragSourceId: string | null;
  dropHover: { targetId: string; valid: boolean } | null;
  onDragRowStart: (id: string) => void;
  onDragRowEnd: () => void;
  onDragRowHover: (targetId: string) => void;
  onDropOnRow: (dragId: string, targetId: string) => void;
  onRowContextMenu: (nodeId: string, clientX: number, clientY: number) => void;
}) {
  const hasKids = item.children.length > 0;
  const isOpen = expanded.has(item.id);
  const isSelected = selectedId === item.id;
  const isDragging = dragSourceId === item.id;
  const isDropTarget = dropHover?.targetId === item.id;
  const dropValid = Boolean(isDropTarget && dropHover?.valid);
  const dropInvalid = Boolean(isDropTarget && !dropHover?.valid);

  const rowClass = [
    "treeRow",
    isSelected ? "treeRowSelected" : "",
    isDragging ? "treeRowDragging" : "",
    dropValid ? "treeRowDropValid" : "",
    dropInvalid ? "treeRowDropInvalid" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <li className="treeItem" role="treeitem" aria-expanded={hasKids ? isOpen : undefined}>
      <div
        className={rowClass}
        style={{ paddingLeft: 8 + depth * 14 }}
        draggable={editMode}
        onDragStart={(e) => {
          if (!editMode) return;
          e.dataTransfer.setData(TREE_DND_MIME, item.id);
          e.dataTransfer.effectAllowed = "move";
          onDragRowStart(item.id);
        }}
        onDragEnd={() => {
          onDragRowEnd();
        }}
        onDragOver={(e) => {
          if (!editMode || !dragSourceId) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = "move";
          onDragRowHover(item.id);
        }}
        onDrop={(e) => {
          if (!editMode) return;
          e.preventDefault();
          e.stopPropagation();
          const dragId = e.dataTransfer.getData(TREE_DND_MIME) || dragSourceId || "";
          if (dragId && dragId !== item.id) {
            onDropOnRow(dragId, item.id);
          }
          onDragRowEnd();
        }}
        onContextMenu={(e) => {
          if (!editMode) return;
          e.preventDefault();
          e.stopPropagation();
          onRowContextMenu(item.id, e.clientX, e.clientY);
        }}
      >
        {hasKids ? (
          <button
            type="button"
            className="treeToggle"
            draggable={false}
            aria-label={isOpen ? "Collapse" : "Expand"}
            onClick={() => toggle(item.id)}
          >
            {isOpen ? "▾" : "▸"}
          </button>
        ) : (
          <span className="treeToggleSpacer" />
        )}
        <button type="button" className="treeLabel" draggable={false} onClick={() => onSelect(item.id)}>
          {item.label}
        </button>
      </div>
      {hasKids && isOpen ? (
        <ul className="treeChildren" role="group">
          {item.children.map((ch) => (
            <TreeBranch
              key={ch.id}
              item={ch}
              depth={depth + 1}
              expanded={expanded}
              toggle={toggle}
              selectedId={selectedId}
              onSelect={onSelect}
              editMode={editMode}
              nodes={nodes}
              edges={edges}
              dragSourceId={dragSourceId}
              dropHover={dropHover}
              onDragRowStart={onDragRowStart}
              onDragRowEnd={onDragRowEnd}
              onDragRowHover={onDragRowHover}
              onDropOnRow={onDropOnRow}
              onRowContextMenu={onRowContextMenu}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function TopologyTreePanel({
  nodes,
  edges,
  selectedId,
  onSelect,
  onCollapse,
  editMode,
  paletteOptions,
  onAddRoot,
  onAddChild,
  onUpdateNode,
  onDeleteNode,
  onReparentGraph,
}: {
  nodes: Node[];
  edges: Edge[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCollapse?: () => void;
  editMode: boolean;
  paletteOptions: { type: string; label: string }[];
  onAddRoot: (item: { type: string; label: string }) => void;
  onAddChild: (parentId: string, item: { type: string; label: string }) => void;
  onUpdateNode: (id: string, label: string) => void;
  onDeleteNode: (id: string) => void;
  onReparentGraph: (nextNodes: Node[], nextEdges: Edge[]) => void;
}) {
  const tree = useMemo(() => buildTopologyTree(nodes, edges), [nodes, edges]);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(nodes.map((n) => n.id)));

  const selectedNode = useMemo(() => nodes.find((n) => n.id === selectedId) ?? null, [nodes, selectedId]);
  const [labelDraft, setLabelDraft] = useState("");
  useEffect(() => {
    setLabelDraft(selectedNode ? nodeLabel(selectedNode) : "");
  }, [selectedId, selectedNode]);

  const rootChoices = useMemo(() => listRootPaletteOptions(paletteOptions), [paletteOptions]);
  const childChoices = useMemo(
    () => listChildPaletteOptions(paletteOptions, selectedNode ? getApiType(selectedNode) : null),
    [paletteOptions, selectedNode],
  );

  const [rootPick, setRootPick] = useState("");
  const [childPick, setChildPick] = useState("");
  useEffect(() => {
    if (rootChoices.length) setRootPick((p) => (rootChoices.some((x) => x.type === p) ? p : rootChoices[0].type));
  }, [rootChoices]);
  useEffect(() => {
    if (childChoices.length) setChildPick((p) => (childChoices.some((x) => x.type === p) ? p : childChoices[0].type));
  }, [childChoices]);

  useEffect(() => {
    setExpanded((prev) => {
      const next = new Set(prev);
      nodes.forEach((n) => next.add(n.id));
      return next;
    });
  }, [nodes]);

  const toggle = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const paletteItem = (type: string) => paletteOptions.find((x) => x.type === type);

  const [dragSourceId, setDragSourceId] = useState<string | null>(null);
  const [dropHover, setDropHover] = useState<{ targetId: string; valid: boolean } | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; nodeId: string } | null>(null);
  const [ctxChildPick, setCtxChildPick] = useState("");
  const ctxMenuRef = useRef<HTMLDivElement | null>(null);

  const ctxNode = useMemo(
    () => (ctxMenu ? nodes.find((n) => n.id === ctxMenu.nodeId) ?? null : null),
    [ctxMenu, nodes],
  );
  const ctxChildChoices = useMemo(
    () => (ctxNode ? listChildPaletteOptions(paletteOptions, getApiType(ctxNode)) : []),
    [ctxNode, paletteOptions],
  );

  useEffect(() => {
    if (!ctxChildChoices.length) {
      setCtxChildPick("");
      return;
    }
    setCtxChildPick((p) => (ctxChildChoices.some((c) => c.type === p) ? p : ctxChildChoices[0].type));
  }, [ctxChildChoices]);

  useEffect(() => {
    if (!ctxMenu) return;
    const onDoc = (e: MouseEvent) => {
      const el = ctxMenuRef.current;
      if (el && !el.contains(e.target as HTMLElement)) setCtxMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCtxMenu(null);
    };
    const t = window.setTimeout(() => {
      document.addEventListener("mousedown", onDoc, true);
    }, 0);
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("mousedown", onDoc, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [ctxMenu]);

  const onDragRowStart = useCallback((id: string) => {
    setDragSourceId(id);
    setDropHover(null);
  }, []);

  const onDragRowEnd = useCallback(() => {
    setDragSourceId(null);
    setDropHover(null);
  }, []);

  const onDragRowHover = useCallback(
    (targetId: string) => {
      if (!dragSourceId || dragSourceId === targetId) {
        setDropHover(null);
        return;
      }
      const v = validateReparent(nodes, edges, dragSourceId, targetId);
      setDropHover({ targetId, valid: v.ok });
    },
    [dragSourceId, nodes, edges],
  );

  const onDropOnRow = useCallback(
    (dragId: string, targetId: string) => {
      const v = validateReparent(nodes, edges, dragId, targetId);
      if (!v.ok) {
        window.alert(v.error);
        return;
      }
      const r = reparentContainmentNode(nodes, edges, dragId, targetId);
      if (r.ok) onReparentGraph(r.nodes, r.edges);
    },
    [nodes, edges, onReparentGraph],
  );

  const openContextMenu = useCallback((nodeId: string, clientX: number, clientY: number) => {
    setCtxMenu({ x: clientX, y: clientY, nodeId });
  }, []);

  return (
    <aside className="topologyTree" aria-label="Topology hierarchy">
      <div className="flowPaneSideHeader">
        <p className="treePanelTitle">Topology tree</p>
        {onCollapse ? (
          <button
            type="button"
            className="flowPaneSideCollapseBtn"
            onClick={onCollapse}
            aria-label="Hide topology tree"
            title="Hide panel"
          >
            ◀
          </button>
        ) : null}
      </div>
      <p className="treePanelHelp">
        Containment from edges (source → child). Right-click a row for actions. Drag a row onto another to reparent
        (move).
      </p>
      {editMode ? (
        <div className="treePanelCrud">
          {rootChoices.length > 0 ? (
            <div className="treePanelCrudBlock">
              <p className="treePanelCrudTitle">Add root</p>
              <div className="treePanelCrudRow">
                <label className="treePanelCrudLabel" htmlFor="tree-add-root-type">
                  Type
                </label>
                <select
                  id="tree-add-root-type"
                  className="treePanelSelect"
                  value={rootPick}
                  onChange={(e) => setRootPick(e.target.value)}
                >
                  {rootChoices.map((o) => (
                    <option key={o.type} value={o.type}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="treePanelCrudBtn"
                  onClick={() => {
                    const it = paletteItem(rootPick);
                    if (it) onAddRoot(it);
                  }}
                >
                  Add
                </button>
              </div>
            </div>
          ) : null}
          {selectedNode && selectedId ? (
            <div className="treePanelCrudBlock">
              <p className="treePanelCrudTitle">Selected node</p>
              <label className="treePanelCrudLabelWide" htmlFor="tree-node-label">
                Label
              </label>
              <div className="treePanelCrudRow treePanelCrudRowStack">
                <input
                  id="tree-node-label"
                  className="treePanelInput"
                  value={labelDraft}
                  onChange={(e) => setLabelDraft(e.target.value)}
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="treePanelCrudBtn"
                  onClick={() => onUpdateNode(selectedId, labelDraft.trim() || nodeLabel(selectedNode))}
                >
                  Update
                </button>
              </div>
              {childChoices.length > 0 ? (
                <>
                  <p className="treePanelCrudSub">Add child (containment)</p>
                  <div className="treePanelCrudRow">
                    <label className="treePanelCrudLabel" htmlFor="tree-add-child-type">
                      Type
                    </label>
                    <select
                      id="tree-add-child-type"
                      className="treePanelSelect"
                      value={childPick}
                      onChange={(e) => setChildPick(e.target.value)}
                    >
                      {childChoices.map((o) => (
                        <option key={o.type} value={o.type}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="treePanelCrudBtn"
                      onClick={() => {
                        const it = paletteItem(childPick);
                        if (it) onAddChild(selectedId, it);
                      }}
                    >
                      Add child
                    </button>
                  </div>
                </>
              ) : null}
              <button type="button" className="treePanelDeleteBtn" onClick={() => onDeleteNode(selectedId)}>
                Delete node…
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
      {tree.length === 0 ? (
        <p className="treeEmpty">No nodes yet.</p>
      ) : (
        <ul className="treeRoot" role="tree">
          {tree.map((item) => (
            <TreeBranch
              key={item.id}
              item={item}
              depth={0}
              expanded={expanded}
              toggle={toggle}
              selectedId={selectedId}
              onSelect={onSelect}
              editMode={editMode}
              nodes={nodes}
              edges={edges}
              dragSourceId={dragSourceId}
              dropHover={dropHover}
              onDragRowStart={onDragRowStart}
              onDragRowEnd={onDragRowEnd}
              onDragRowHover={onDragRowHover}
              onDropOnRow={onDropOnRow}
              onRowContextMenu={openContextMenu}
            />
          ))}
        </ul>
      )}
      {ctxMenu && editMode
        ? createPortal(
            <div
              ref={ctxMenuRef}
              className="treeContextMenu"
              role="menu"
              style={{
                position: "fixed",
                left: Math.min(ctxMenu.x, typeof window !== "undefined" ? window.innerWidth - 220 : ctxMenu.x),
                top: Math.min(ctxMenu.y, typeof window !== "undefined" ? window.innerHeight - 280 : ctxMenu.y),
                zIndex: 10050,
              }}
            >
              <div className="treeContextMenuTitle">Node</div>
              <button
                type="button"
                className="treeContextMenuItem"
                role="menuitem"
                onClick={() => {
                  onSelect(ctxMenu.nodeId);
                  setCtxMenu(null);
                }}
              >
                Select on canvas
              </button>
              {ctxChildChoices.length > 0 ? (
                <div className="treeContextMenuBlock">
                  <label className="treeContextMenuLabel" htmlFor="ctx-add-child">
                    Add child
                  </label>
                  <div className="treeContextMenuRow">
                    <select
                      id="ctx-add-child"
                      className="treePanelSelect"
                      value={ctxChildPick}
                      onChange={(e) => setCtxChildPick(e.target.value)}
                    >
                      {ctxChildChoices.map((o) => (
                        <option key={o.type} value={o.type}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="treePanelCrudBtn"
                      onClick={() => {
                        const it = paletteItem(ctxChildPick);
                        if (it) onAddChild(ctxMenu.nodeId, it);
                        setCtxMenu(null);
                      }}
                    >
                      Add
                    </button>
                  </div>
                </div>
              ) : null}
              <button
                type="button"
                className="treeContextMenuItem"
                role="menuitem"
                onClick={() => {
                  const n = nodes.find((x) => x.id === ctxMenu.nodeId);
                  const cur = n ? nodeLabel(n) : "";
                  const next = window.prompt("Node label", cur);
                  if (next !== null) onUpdateNode(ctxMenu.nodeId, next.trim() || cur);
                  setCtxMenu(null);
                }}
              >
                Edit label…
              </button>
              <button
                type="button"
                className="treeContextMenuItem treeContextMenuDanger"
                role="menuitem"
                onClick={() => {
                  onDeleteNode(ctxMenu.nodeId);
                  setCtxMenu(null);
                }}
              >
                Delete subtree…
              </button>
              <p className="treeContextMenuHint">Drag this row onto another node to move (reparent).</p>
            </div>,
            document.body,
          )
        : null}
    </aside>
  );
}

function FlowCanvas({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  setEdges,
  setNodes,
  selectedIds,
  onSelectionChange,
  nodeTypes,
  edgeTypes,
  editMode,
}: {
  nodes: Node[];
  edges: Edge[];
  onNodesChange: ReturnType<typeof useNodesState>[2];
  onEdgesChange: ReturnType<typeof useEdgesState>[2];
  setEdges: ReturnType<typeof useEdgesState>[1];
  setNodes: ReturnType<typeof useNodesState>[1];
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
  nodeTypes: typeof vsphereNodeTypes;
  edgeTypes: typeof vsphereEdgeTypes;
  editMode: boolean;
}) {
  const { screenToFlowPosition, fitView, getNode } = useReactFlow();
  const [treeOpen, setTreeOpen] = usePersistedBoolean("vcf-topology.editor.treeOpen", true);
  const [paletteOpen, setPaletteOpen] = usePersistedBoolean("vcf-topology.editor.paletteOpen", true);

  const selectedId = selectedIds[0] ?? null;

  const handleSelectionChange = useCallback(
    (sel: { nodes: Node[] }) => {
      onSelectionChange(sel.nodes.map((n) => n.id));
    },
    [onSelectionChange],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!editMode) return;
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            data: { linkKind: "contains" },
          },
          eds,
        ),
      );
    },
    [editMode, setEdges],
  );

  const onDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      if (!editMode) return;
      const raw = e.dataTransfer.getData(DND_MIME);
      if (!raw) return;
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return;
      }
      const position = screenToFlowPosition({ x: e.clientX, y: e.clientY });

      if (
        parsed &&
        typeof parsed === "object" &&
        "kind" in parsed &&
        (parsed as { kind: string }).kind === "layerBand" &&
        "panelId" in parsed
      ) {
        const panelId = String((parsed as { panelId: string }).panelId);
        const def = findTopologyPanelDefById(panelId);
        if (!def) return;
        const idTaken = nodes.some((n) => n.id === def.id);
        const newId = idTaken ? `panel-${def.id}-${crypto.randomUUID().slice(0, 8)}` : def.id;
        const base = buildLayerBandNode(def, idTaken ? newId : undefined);
        const newNode: Node = {
          ...base,
          position: idTaken ? { x: 0, y: Math.max(0, position.y) } : { x: 0, y: def.y },
        };
        setNodes((nds) => nds.concat(newNode));
        return;
      }

      const item = parsed as { type: string; label: string };
      if (typeof item.type !== "string" || typeof item.label !== "string") return;
      const targetNode = findDropTarget(nodes, position, item.type);
      const { nodes: nextNodes, edges: nextEdges } = insertPaletteItem(nodes, edges, item, position, targetNode);
      setNodes(nextNodes);
      setEdges(nextEdges);
    },
    [editMode, nodes, edges, screenToFlowPosition, setEdges, setNodes],
  );

  const focusNode = useCallback(
    (id: string) => {
      const n = getNode(id);
      if (n) {
        fitView({ nodes: [{ id }], duration: 280, padding: 0.35 });
      }
    },
    [fitView, getNode],
  );

  const handleTreeSelect = useCallback(
    (id: string) => {
      setNodes((nds) => nds.map((n) => ({ ...n, selected: n.id === id })));
      onSelectionChange([id]);
      requestAnimationFrame(() => focusNode(id));
    },
    [focusNode, onSelectionChange, setNodes],
  );

  const paletteOptions = useMemo(() => flattenPaletteModel(PALETTE_MODEL), []);

  const handleTreeAddRoot = useCallback(
    (item: { type: string; label: string }) => {
      if (!editMode) return;
      if (ALLOWED_PARENT_TYPES[item.type]?.size !== 0) {
        window.alert("This type must be placed under a parent. Select a parent in the tree and use Add child.");
        return;
      }
      const position = { x: 160, y: 160 };
      const { nodes: nn, edges: ne } = insertPaletteItem(nodes, edges, item, position, null);
      setNodes(nn);
      setEdges(ne);
    },
    [editMode, nodes, edges, setNodes, setEdges],
  );

  const handleTreeAddChild = useCallback(
    (parentId: string, item: { type: string; label: string }) => {
      if (!editMode) return;
      const parent = nodes.find((n) => n.id === parentId);
      if (!parent) return;
      const pt = getApiType(parent);
      if (!pt || !ALLOWED_PARENT_TYPES[item.type]?.has(pt)) {
        window.alert(`Cannot add ${item.label} under this parent.`);
        return;
      }
      const position = flowPositionForChildOf(parent, nodes);
      const { nodes: nn, edges: ne } = insertPaletteItem(nodes, edges, item, position, parent);
      setNodes(nn);
      setEdges(ne);
    },
    [editMode, nodes, edges, setNodes, setEdges],
  );

  const handleTreeUpdateNode = useCallback(
    (id: string, label: string) => {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id !== id) return n;
          const prev = (n.data && typeof n.data === "object" ? n.data : {}) as Record<string, unknown>;
          return { ...n, data: { ...prev, label } };
        }),
      );
    },
    [setNodes],
  );

  const handleTreeDeleteNode = useCallback(
    (id: string) => {
      if (!editMode) return;
      if (
        !window.confirm(
          "Delete this node and all containment descendants? Nested nodes under an application group are removed too.",
        )
      )
        return;
      const { nodes: nn, edges: ne } = deleteTopologySubtree(nodes, edges, id);
      setNodes(nn);
      setEdges(ne);
      onSelectionChange([]);
    },
    [editMode, nodes, edges, setNodes, setEdges, onSelectionChange],
  );

  const handleTreeReparentGraph = useCallback(
    (nextNodes: Node[], nextEdges: Edge[]) => {
      setNodes(nextNodes);
      setEdges(nextEdges);
    },
    [setNodes, setEdges],
  );

  return (
    <div className="flowPane">
      <div className={`flowPaneSide flowPaneSideLeft ${treeOpen ? "" : "flowPaneSideCollapsed"}`}>
        {treeOpen ? (
          <TopologyTreePanel
            nodes={nodes}
            edges={edges}
            selectedId={selectedId}
            onSelect={handleTreeSelect}
            onCollapse={() => setTreeOpen(false)}
            editMode={editMode}
            paletteOptions={paletteOptions}
            onAddRoot={handleTreeAddRoot}
            onAddChild={handleTreeAddChild}
            onUpdateNode={handleTreeUpdateNode}
            onDeleteNode={handleTreeDeleteNode}
            onReparentGraph={handleTreeReparentGraph}
          />
        ) : (
          <button
            type="button"
            className="flowPaneRail flowPaneRailLeft"
            onClick={() => setTreeOpen(true)}
            title="Show topology tree"
            aria-label="Show topology tree"
          >
            Tree
          </button>
        )}
      </div>
      <div className="flowCanvasInner">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onDrop={onDrop}
          onDragOver={onDragOver}
          onSelectionChange={handleSelectionChange}
          onPaneClick={() => {
            setNodes((nds) => nds.map((n) => ({ ...n, selected: false })));
            onSelectionChange([]);
          }}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          deleteKeyCode={editMode ? ["Backspace", "Delete"] : []}
          nodesDraggable={editMode}
          nodesConnectable={editMode}
          elementsSelectable
          selectionOnDrag={editMode}
          multiSelectionKeyCode={["Meta", "Control"]}
          proOptions={{ hideAttribution: true }}
          zoomOnScroll={false}
          preventScrolling={false}
          zoomOnPinch={true}
          panOnScroll={false}
        >
          <Background gap={16} />
          <Controls />
          <MiniMap />
        </ReactFlow>
      </div>
      <div className={`flowPaneSide flowPaneSideRight ${paletteOpen ? "" : "flowPaneSideCollapsed"}`}>
        {paletteOpen ? (
          <Palette onCollapse={() => setPaletteOpen(false)} editMode={editMode} />
        ) : (
          <button
            type="button"
            className="flowPaneRail flowPaneRailRight"
            onClick={() => setPaletteOpen(true)}
            title="Show palette"
            aria-label="Show palette"
          >
            Palette
          </button>
        )}
      </div>
    </div>
  );
}

function Editor({
  initialPlanId,
  onBackToSummary,
}: {
  initialPlanId: string | null;
  onBackToSummary: () => void;
}) {
  const defaultGraph = useMemo(
    () => (initialPlanId ? { nodes: [] as Node[], edges: [] as Edge[] } : buildVsphereReferenceTopology()),
    [initialPlanId],
  );
  const [nodes, setNodes, onNodesChange] = useNodesState(defaultGraph.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(defaultGraph.edges);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [canvasScopeId, setCanvasScopeId] = useState<string | null>(null);
  const [editMode, setEditMode] = usePersistedBoolean("vcf-topology.editMode", true);
  const [planLoading, setPlanLoading] = useState(false);
  const [planLoadError, setPlanLoadError] = useState<string | null>(null);

  const mergedNodeTypes = useMemo(() => ({ ...vsphereNodeTypes }), []);

  const domainOptions = useMemo(
    () =>
      nodes
        .filter((n) => {
          const t = (n.data as { apiType?: string })?.apiType;
          return t === "management-domain" || t === "workload-domain";
        })
        .map((n) => ({ id: n.id, label: (n.data as { label?: string }).label ?? n.id })),
    [nodes],
  );

  const canGroup = useMemo(
    () => canGroupSelection(nodes, edges, selectedIds),
    [nodes, edges, selectedIds],
  );

  const handleGroupSelection = useCallback(() => {
    const r = groupSelectedVirtualMachines(nodes, edges, selectedIds);
    if ("error" in r) {
      window.alert(r.error);
      return;
    }
    setNodes(r.nodes);
    setEdges(r.edges);
    setSelectedIds([]);
  }, [nodes, edges, selectedIds, setNodes, setEdges]);

  const loadPreset = useCallback(
    (nextNodes: Node[], nextEdges: Edge[]) => {
      setNodes(nextNodes);
      setEdges(nextEdges);
      setSelectedIds([]);
      setCanvasScopeId(null);
    },
    [setNodes, setEdges],
  );

  useEffect(() => {
    if (!initialPlanId) {
      setPlanLoadError(null);
      setPlanLoading(false);
      return;
    }
    let cancelled = false;
    setPlanLoading(true);
    setPlanLoadError(null);
    fetchTopologyPlanDetail(initialPlanId)
      .then(async (detail) => {
        if (cancelled) return;
        const mapped = topologyPlanDetailToFlow(detail);
        // Older/generated plans may have null position_x/position_y; this collapses nodes at (0,0).
        // Detect this and run tidy layout before rendering so the plan is readable on first open.
        const missingPositionCount = detail.nodes.filter((n) => n.position_x == null || n.position_y == null).length;
        if (missingPositionCount > 0) {
          const laidOut = await layoutWithElk(mapped.nodes, mapped.edges);
          if (!cancelled) loadPreset(resolveNodeOverlaps(laidOut.nodes), laidOut.edges);
          return;
        }
        loadPreset(resolveNodeOverlaps(mapped.nodes), mapped.edges);
      })
      .catch((err: unknown) => {
        if (!cancelled) setPlanLoadError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (!cancelled) setPlanLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialPlanId, loadPreset]);

  const resetDefault = useCallback(() => {
    const { nodes: n, edges: e } = buildVsphereReferenceTopology();
    setNodes(n);
    setEdges(e);
    setSelectedIds([]);
    setCanvasScopeId(null);
  }, [setNodes, setEdges]);

  return (
    <div className="topologyWorkspace">
      {planLoading ? (
        <p className="topologyPlanLoadBanner" role="status">
          Loading topology from API…
        </p>
      ) : null}
      {planLoadError ? (
        <p className="topologyPlanLoadBanner topologyPlanLoadBannerError" role="alert">
          {planLoadError}
        </p>
      ) : null}
      <TopologyToolbar
        nodes={nodes}
        edges={edges}
        onLoadPreset={loadPreset}
        onResetDefault={resetDefault}
        selectedIds={selectedIds}
        onGroupSelection={handleGroupSelection}
        canGroup={canGroup}
        editMode={editMode}
        onEditModeChange={setEditMode}
        canvasScopeId={canvasScopeId}
        onCanvasScopeIdChange={setCanvasScopeId}
        domainOptions={domainOptions}
        initialPlanId={initialPlanId}
        onBackToSummary={onBackToSummary}
      />
      <EditModeContext.Provider value={editMode}>
        <FlowCanvas
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          setEdges={setEdges}
          setNodes={setNodes}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          nodeTypes={mergedNodeTypes}
          edgeTypes={vsphereEdgeTypes}
          editMode={editMode}
        />
      </EditModeContext.Provider>
    </div>
  );
}

export default function App() {
  const [activeMenu, setActiveMenu] = useState("topology");
  const [topologyScreen, setTopologyScreen] = useState<"summary" | "canvas" | "definition" | "visualization">("summary");
  const [topologyPlanId, setTopologyPlanId] = useState<string | null>(null);
  const [topologyNodes, setTopologyNodes] = useState<Node[]>([]);
  const [topologyEdges, setTopologyEdges] = useState<Edge[]>([]);

  const hint =
    activeMenu === "topology"
      ? topologyScreen === "summary"
        ? "Select a plan for the canvas, or open a blank canvas"
        : "Left tree = your graph · right palette = canonical model"
      : activeMenu === "topology-def"
        ? "Define your topology structure and components"
        : activeMenu === "dr"
          ? "Plans list on the left · tree · canvas · palette (like Topology)"
          : activeMenu === "upgrade" || activeMenu === "simulation"
            ? "Create upgrade plan · add steps · run deterministic simulation preview"
            : "Coming soon";

  return (
    <div className="appRoot">
      <header className="appBar">
        <div className="appBrand">
          <strong>VCF Topology Planner</strong>
        </div>
        <nav className="appMenu" aria-label="Workspace">
          {MENU.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`appMenuBtn ${activeMenu === item.id ? "appMenuBtnActive" : ""}`}
              onClick={() => {
                setActiveMenu(item.id);
                if (item.id === "topology") {
                  setTopologyScreen("summary");
                  setTopologyPlanId(null);
                } else if (item.id === "topology-def") {
                  setTopologyScreen("definition");
                }
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <span className="appHint">{hint}</span>
      </header>

      <div className="editorRow">
        {activeMenu === "topology" ? (
          topologyScreen === "summary" ? (
            <TopologyPlansSummary
              onOpenCanvas={(plan) => {
                setTopologyPlanId(plan?.id ?? null);
                setTopologyScreen("canvas");
              }}
            />
          ) : topologyScreen === "visualization" ? (
            <ReactFlowProvider key={topologyPlanId ?? "blank"}>
          <TopologyVisualizationPage
            initialPlanId={topologyPlanId || undefined}
            nodes={topologyNodes}
            edges={topologyEdges}
            onCancel={() => {
              setTopologyScreen("summary");
              setTopologyPlanId(null);
              setTopologyNodes([]);
              setTopologyEdges([]);
            }}
          />
            </ReactFlowProvider>
          ) : (
            <ReactFlowProvider key={topologyPlanId ?? "blank"}>
              <Editor
                initialPlanId={topologyPlanId}
                onBackToSummary={() => {
                  setTopologyScreen("summary");
                  setTopologyPlanId(null);
                }}
              />
            </ReactFlowProvider>
          )
        ) : activeMenu === "topology-def" ? (
          <TopologyDefinitionPage
            onNext={async (definition) => {
              // Generate a sample topology from the definition
              console.log("Definition passed:", definition);
              
              // Create simple nodes from definition
              const nodes: Node[] = [];
              
              // Add component nodes
              definition.components?.forEach((comp: any, idx: number) => {
                nodes.push({
                  id: `comp-${comp.id}`,
                  type: 'vsphereHost',
                  position: { x: idx * 250, y: 0 },
                  data: { 
                    label: comp.name,
                    apiType: comp.type,
                  },
                });
              });
              
              // Add workload domain nodes
              definition.workloadDomains?.forEach((domain: any, dIdx: number) => {
                nodes.push({
                  id: `domain-${domain.id}`,
                  type: 'vsphereCluster',
                  position: { x: dIdx * 250, y: 150 },
                  data: {
                    label: domain.name,
                    apiType: 'workload-domain',
                  },
                });
              });
              
              setTopologyNodes(nodes);
              setTopologyEdges([]);
              setActiveMenu("topology");
              setTopologyScreen("visualization");
            }}
            onSave={async (definition, name) => {
              try {
                await saveTopologyDefinition(name, definition);
                alert(`Topology definition "${name}" saved successfully!`);
              } catch (err) {
                throw err instanceof Error ? err : new Error(String(err));
              }
            }}
            onCancel={() => {
              setActiveMenu("topology");
              setTopologyScreen("summary");
            }}
          />
        ) : activeMenu === "topology-list" ? (
          <TopologyListPage
            onSelect={(plan) => {
              setTopologyPlanId(plan.id);
              setActiveMenu("topology");
              setTopologyScreen("visualization");
            }}
            onNew={() => {
              setActiveMenu("topology-def");
            }}
            onCancel={() => {
              setActiveMenu("topology");
              setTopologyScreen("summary");
            }}
          />
        ) : activeMenu === "dr" ? (
          <DrPlansWorkspace />
        ) : activeMenu === "upgrade" || activeMenu === "simulation" ? (
          <UpgradePlansWorkspace />
        ) : activeMenu === "jointjs" ? (
          <JointJsWorkspace />
        ) : (
          <div className="drPlaceholder">This workspace is not wired yet.</div>
        )}
      </div>
    </div>
  );
}
