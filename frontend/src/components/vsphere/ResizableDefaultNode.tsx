import { memo } from "react";
import { Handle, Position, type NodeProps } from "reactflow";

import type { SimulationStepBadgeItem } from "../../vsphere/types";
import { NodeResizeFrame } from "./NodeResizeFrame";
import { SimulationStepBadges } from "./SimulationStepBadges";

function ResizableDefaultNodeInner({ data, selected }: NodeProps) {
  const label =
    data && typeof data === "object" && "label" in data && typeof (data as { label: unknown }).label === "string"
      ? (data as { label: string }).label
      : "\u00a0";
  const simBadges =
    data && typeof data === "object" && "simulationStepBadges" in data
      ? (data as { simulationStepBadges?: SimulationStepBadgeItem[] }).simulationStepBadges
      : undefined;

  return (
    <div className="topologyDefaultNode">
      <SimulationStepBadges badges={simBadges} />
      <NodeResizeFrame selected={selected} minWidth={100} minHeight={48} />
      <Handle type="target" position={Position.Top} className="vsphereHandle" />
      <div className="topologyDefaultNodeLabel">{label}</div>
      <Handle type="source" position={Position.Bottom} className="vsphereHandle" />
    </div>
  );
}

export const ResizableDefaultNode = memo(ResizableDefaultNodeInner);
