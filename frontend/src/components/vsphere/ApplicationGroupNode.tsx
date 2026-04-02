import { memo, useCallback } from "react";
import { Handle, Position, useReactFlow, type Node, type NodeProps } from "reactflow";

import type { SimulationStepBadgeItem } from "../../vsphere/types";
import { NodeResizeFrame } from "./NodeResizeFrame";
import { SimulationStepBadges } from "./SimulationStepBadges";

function collectDescendantIds(nodes: Node[], rootId: string): Set<string> {
  const byParent = new Map<string, string[]>();
  for (const n of nodes) {
    if (!n.parentNode) continue;
    const arr = byParent.get(n.parentNode) ?? [];
    arr.push(n.id);
    byParent.set(n.parentNode, arr);
  }
  const out = new Set<string>();
  const stack = [...(byParent.get(rootId) ?? [])];
  while (stack.length) {
    const cid = stack.pop()!;
    if (out.has(cid)) continue;
    out.add(cid);
    const kids = byParent.get(cid);
    if (kids) stack.push(...kids);
  }
  return out;
}

function ApplicationGroupNodeInner({ id, data, selected }: NodeProps) {
  const { setNodes } = useReactFlow();
  const meta = data && typeof data === "object" && "metadata" in data ? (data as { metadata?: { collapsed?: boolean } }).metadata : undefined;
  const collapsed = Boolean(meta?.collapsed === true);
  const simBadges =
    data && typeof data === "object" && "simulationStepBadges" in data
      ? (data as { simulationStepBadges?: SimulationStepBadgeItem[] }).simulationStepBadges
      : undefined;

  const toggle = useCallback(() => {
    setNodes((nodes) => {
      const group = nodes.find((n) => n.id === id);
      const gd =
        group?.data && typeof group.data === "object" ? (group.data as { metadata?: Record<string, unknown> }) : {};
      const metaPrev = (gd.metadata ?? {}) as Record<string, unknown>;
      const wasCollapsed = metaPrev.collapsed === true;
      const nextCollapsed = !wasCollapsed;
      const descendantIds = collectDescendantIds(nodes, id);

      return nodes.map((n) => {
        if (n.id === id) {
          return {
            ...n,
            data: {
              ...n.data,
              metadata: { ...metaPrev, collapsed: nextCollapsed },
            },
          };
        }
        if (descendantIds.has(n.id)) {
          return { ...n, hidden: nextCollapsed };
        }
        return n;
      });
    });
  }, [id, setNodes]);

  return (
    <div
      className={`applicationGroupNode ${selected ? "applicationGroupNodeSelected" : ""}`}
      style={{
        width: "100%",
        height: "100%",
        minHeight: 80,
        boxSizing: "border-box",
      }}
    >
      <SimulationStepBadges badges={simBadges} />
      <NodeResizeFrame selected={selected} minWidth={220} minHeight={120} />
      <Handle type="target" position={Position.Top} className="vsphereHandle" />
      <div className="applicationGroupNodeHeader">
        <button
          type="button"
          className="applicationGroupToggle"
          onClick={(e) => {
            e.stopPropagation();
            toggle();
          }}
          aria-label={collapsed ? "Expand group" : "Collapse group"}
        >
          {collapsed ? "+" : "−"}
        </button>
        <span className="applicationGroupTitle">
          {data && typeof data === "object" && "label" in data && typeof (data as { label?: string }).label === "string"
            ? (data as { label: string }).label
            : "Application group"}
        </span>
      </div>
      <div className="applicationGroupNodeBody" aria-hidden={collapsed}>
        {!collapsed ? <span className="applicationGroupHint">Member VMs are nested inside this frame.</span> : null}
      </div>
      <Handle type="source" position={Position.Bottom} className="vsphereHandle" />
    </div>
  );
}

export const ApplicationGroupNode = memo(ApplicationGroupNodeInner);
