import { type DragEvent, useCallback, useEffect, useMemo, useState } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  addEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
} from "reactflow";
import "reactflow/dist/style.css";

import {
  createDrPlanGroup,
  createDrPlanStep,
  type DRPlanDetail,
} from "../lib/api/drPlans";
import { buildDrPlanFlowGraph } from "../lib/drFlowLayout";
import { usePersistedBoolean } from "../hooks/usePersistedBoolean";

const DR_DND = "application/dr-palette";

export type DrTreeItem = { id: string; label: string; children: DrTreeItem[] };

function buildDrTree(detail: DRPlanDetail): DrTreeItem {
  const groupsSorted = [...detail.groups].sort((a, b) => a.sequence_order - b.sequence_order);
  const groupNodes: DrTreeItem[] = groupsSorted.map((g) => {
    const stepChildren: DrTreeItem[] = detail.steps
      .filter((s) => s.dr_plan_group_id === g.id)
      .sort((a, b) => a.sequence_order - b.sequence_order)
      .map((s) => ({
        id: `s-${s.id}`,
        label: s.stage_name,
        children: [],
      }));
    return {
      id: `g-${g.id}`,
      label: g.name,
      children: stepChildren,
    };
  });

  const ungrouped = detail.steps
    .filter((s) => !s.dr_plan_group_id)
    .sort((a, b) => a.sequence_order - b.sequence_order)
    .map((s) => ({
      id: `s-${s.id}`,
      label: `${s.stage_name} (ungrouped)`,
      children: [] as DrTreeItem[],
    }));

  if (ungrouped.length > 0) {
    groupNodes.push({
      id: `ungrouped-${detail.id}`,
      label: "Ungrouped steps",
      children: ungrouped,
    });
  }

  return {
    id: `plan-${detail.id}`,
    label: detail.name,
    children: groupNodes,
  };
}

type PaletteNode = {
  id: string;
  label: string;
  payload?: { kind: "group"; groupType: string; label: string } | { kind: "step"; stepType: string; action: string; label: string };
  children?: PaletteNode[];
};

/** Canonical DR palette — mirrors topology palette pattern (nested, draggable). */
const DR_PALETTE_MODEL: PaletteNode[] = [
  {
    id: "dr-plan",
    label: "DR plan structure",
    children: [
      {
        id: "pg-infra",
        label: "Infrastructure group",
        payload: { kind: "group", groupType: "infrastructure", label: "Infrastructure group" },
      },
      {
        id: "pg-prot",
        label: "Protection group",
        payload: { kind: "group", groupType: "protection", label: "Protection group" },
      },
      {
        id: "pg-work",
        label: "Workload group",
        payload: { kind: "group", groupType: "workload", label: "Workload group" },
      },
      {
        id: "steps",
        label: "Steps",
        children: [
          {
            id: "st-pre",
            label: "Precheck",
            payload: {
              kind: "step",
              stepType: "precheck",
              action: "Validate prerequisites before failover.",
              label: "Precheck",
            },
          },
          {
            id: "st-fail",
            label: "Failover",
            payload: {
              kind: "step",
              stepType: "failover",
              action: "Execute failover to recovery site.",
              label: "Failover",
            },
          },
          {
            id: "st-post",
            label: "Post-validation",
            payload: {
              kind: "step",
              stepType: "validation",
              action: "Validate recovered workloads.",
              label: "Post-validation",
            },
          },
        ],
      },
    ],
  },
];

function DrPaletteBranch({
  node,
  depth,
  onDragStart,
}: {
  node: PaletteNode;
  depth: number;
  onDragStart: (e: DragEvent, payload: NonNullable<PaletteNode["payload"]>) => void;
}) {
  const kids = node.children ?? [];
  const draggable = node.payload;

  return (
    <div className="paletteBranch" style={{ paddingLeft: depth === 0 ? 0 : 12 }}>
      {draggable ? (
        <button
          type="button"
          className="paletteChip paletteChipTree"
          draggable
          onDragStart={(e) => onDragStart(e, draggable)}
        >
          {node.label}
        </button>
      ) : (
        <p className="drPaletteHeading">{node.label}</p>
      )}
      {kids.length > 0 ? (
        <div className="paletteBranchChildren" role="group">
          {kids.map((ch) => (
            <DrPaletteBranch key={ch.id} node={ch} depth={depth + 1} onDragStart={onDragStart} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function DrPalette({
  onDragStart,
  onCollapse,
}: {
  onDragStart: (e: DragEvent, payload: NonNullable<PaletteNode["payload"]>) => void;
  onCollapse?: () => void;
}) {
  return (
    <aside className="palette paletteRight" aria-label="DR palette">
      <div className="flowPaneSideHeader flowPaneSideHeaderPalette">
        <p className="paletteTitle">Palette</p>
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
      <p className="paletteHelp">Drag onto the canvas to add a group or step (saved to the API).</p>
      <p className="paletteModelNote">
        Groups define protection scope; steps are ordered stages (precheck, failover, validation).
      </p>
      <div className="paletteModelTree">
        {DR_PALETTE_MODEL.map((n) => (
          <DrPaletteBranch key={n.id} node={n} depth={0} onDragStart={onDragStart} />
        ))}
      </div>
    </aside>
  );
}

function DrTreeBranch({
  item,
  depth,
  expanded,
  toggle,
  selectedId,
  onSelect,
}: {
  item: DrTreeItem;
  depth: number;
  expanded: Set<string>;
  toggle: (id: string) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const hasKids = item.children.length > 0;
  const isOpen = expanded.has(item.id);
  const isSelected = selectedId === item.id;

  return (
    <li className="treeItem" role="treeitem" aria-expanded={hasKids ? isOpen : undefined}>
      <div
        className={`treeRow ${isSelected ? "treeRowSelected" : ""}`}
        style={{ paddingLeft: 8 + depth * 14 }}
      >
        {hasKids ? (
          <button type="button" className="treeToggle" aria-label={isOpen ? "Collapse" : "Expand"} onClick={() => toggle(item.id)}>
            {isOpen ? "▾" : "▸"}
          </button>
        ) : (
          <span className="treeToggleSpacer" />
        )}
        <button type="button" className="treeLabel" onClick={() => onSelect(item.id)}>
          {item.label}
        </button>
      </div>
      {hasKids && isOpen ? (
        <ul className="treeChildren" role="group">
          {item.children.map((ch) => (
            <DrTreeBranch
              key={ch.id}
              item={ch}
              depth={depth + 1}
              expanded={expanded}
              toggle={toggle}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function DrPlanTreePanel({
  detail,
  selectedId,
  onSelect,
  onCollapse,
}: {
  detail: DRPlanDetail;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCollapse?: () => void;
}) {
  const root = useMemo(() => buildDrTree(detail), [detail]);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set([root.id]));

  useEffect(() => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.add(root.id);
      root.children.forEach((c) => next.add(c.id));
      return next;
    });
  }, [root]);

  const toggle = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  return (
    <aside className="topologyTree" aria-label="DR plan tree">
      <div className="flowPaneSideHeader">
        <p className="treePanelTitle">DR plan tree</p>
        {onCollapse ? (
          <button
            type="button"
            className="flowPaneSideCollapseBtn"
            onClick={onCollapse}
            aria-label="Hide DR plan tree"
            title="Hide panel"
          >
            ◀
          </button>
        ) : null}
      </div>
      <p className="treePanelHelp">Groups and steps for this plan (same as canvas).</p>
      <ul className="treeRoot" role="tree">
        <DrTreeBranch
          item={root}
          depth={0}
          expanded={expanded}
          toggle={toggle}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      </ul>
    </aside>
  );
}

export function DrPlanFlowEditor({
  detail,
  drPlanId,
  onPlanUpdated,
  onPlanError,
}: {
  detail: DRPlanDetail;
  drPlanId: string;
  onPlanUpdated: () => Promise<void>;
  onPlanError?: (message: string) => void;
}) {
  const built = useMemo(() => buildDrPlanFlowGraph(detail), [detail]);
  const [nodes, setNodes, onNodesChange] = useNodesState(built.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(built.edges);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    setNodes(built.nodes);
    setEdges(built.edges);
  }, [built, setNodes, setEdges]);

  const { fitView, getNode } = useReactFlow();

  const onConnect = useCallback(
    (connection: Connection) => setEdges((eds) => addEdge(connection, eds)),
    [setEdges],
  );

  const focusNode = useCallback(
    (id: string) => {
      const n = getNode(id);
      if (n) fitView({ nodes: [{ id }], duration: 280, padding: 0.35 });
    },
    [fitView, getNode],
  );

  const handleTreeSelect = useCallback(
    (id: string) => {
      setSelectedId(id);
      if (id.startsWith("plan-") || id.startsWith("ungrouped-")) {
        fitView({ padding: 0.2, duration: 280 });
        return;
      }
      requestAnimationFrame(() => focusNode(id));
    },
    [fitView, focusNode],
  );

  const onDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  }, []);

  const onPaletteDragStart = useCallback((e: DragEvent, payload: NonNullable<PaletteNode["payload"]>) => {
    e.dataTransfer.setData(DR_DND, JSON.stringify(payload));
    e.dataTransfer.effectAllowed = "copy";
  }, []);

  const onDrop = useCallback(
    async (e: DragEvent) => {
      e.preventDefault();
      const raw = e.dataTransfer.getData(DR_DND);
      if (!raw) return;
      let payload: { kind: string; groupType?: string; label?: string; stepType?: string; action?: string };
      try {
        payload = JSON.parse(raw) as typeof payload;
      } catch {
        return;
      }

      try {
        if (payload.kind === "group" && payload.groupType && payload.label) {
          const maxSeq = Math.max(0, ...detail.groups.map((g) => g.sequence_order));
          const ext = `grp-${crypto.randomUUID().slice(0, 8)}`;
          await createDrPlanGroup(drPlanId, {
            external_id: ext,
            name: payload.label,
            sequence_order: maxSeq + 1,
            group_type: payload.groupType,
            protected_node_ids: [],
            metadata: {},
          });
        } else if (payload.kind === "step" && payload.stepType && payload.action && payload.label) {
          const maxSeq = Math.max(0, ...detail.steps.map((s) => s.sequence_order));
          const firstGroup = [...detail.groups].sort((a, b) => a.sequence_order - b.sequence_order)[0];
          const ext = `step-${crypto.randomUUID().slice(0, 8)}`;
          await createDrPlanStep(drPlanId, {
            dr_plan_group_id: firstGroup?.id ?? null,
            external_id: ext,
            stage_name: payload.label,
            sequence_order: maxSeq + 1,
            step_type: payload.stepType,
            action: payload.action,
            target_node_ids: [],
            manual_approval_required: false,
            metadata: {},
          });
        }
        await onPlanUpdated();
      } catch (err) {
        onPlanError?.(err instanceof Error ? err.message : "Failed to save palette item");
      }
    },
    [detail.groups, detail.steps, drPlanId, onPlanUpdated, onPlanError],
  );

  const displayNodes = useMemo(
    () => nodes.map((n) => ({ ...n, selected: n.id === selectedId })),
    [nodes, selectedId],
  );

  const [treeOpen, setTreeOpen] = usePersistedBoolean("vcf-dr.editor.treeOpen", true);
  const [paletteOpen, setPaletteOpen] = usePersistedBoolean("vcf-dr.editor.paletteOpen", true);

  return (
    <div className="flowPane">
      <div className={`flowPaneSide flowPaneSideLeft ${treeOpen ? "" : "flowPaneSideCollapsed"}`}>
        {treeOpen ? (
          <DrPlanTreePanel
            detail={detail}
            selectedId={selectedId}
            onSelect={handleTreeSelect}
            onCollapse={() => setTreeOpen(false)}
          />
        ) : (
          <button
            type="button"
            className="flowPaneRail flowPaneRailLeft"
            onClick={() => setTreeOpen(true)}
            title="Show DR plan tree"
            aria-label="Show DR plan tree"
          >
            Tree
          </button>
        )}
      </div>
      <div className="flowCanvasInner">
        <ReactFlow
          nodes={displayNodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onDrop={onDrop}
          onDragOver={onDragOver}
          onNodeClick={(_, node) => setSelectedId(node.id)}
          onPaneClick={() => setSelectedId(null)}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          deleteKeyCode={[]}
          nodesDraggable
          elementsSelectable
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
          <DrPalette onDragStart={onPaletteDragStart} onCollapse={() => setPaletteOpen(false)} />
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
