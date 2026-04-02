import { Handle, Position } from "reactflow";
import { memo } from "react";
import type { NodeProps } from "reactflow";

import type { VsphereNodeData } from "../../vsphere/types";
import { NodeResizeFrame } from "./NodeResizeFrame";
import { SimulationStepBadges } from "./SimulationStepBadges";

function VsphereClusterNodeInner({ data, selected }: NodeProps<VsphereNodeData>) {
  return (
    <div
      className={`vsphereClusterNode ${selected ? "vsphereClusterNodeSelected" : ""}`}
      style={{ width: "100%", height: "100%", boxSizing: "border-box" }}
    >
      <SimulationStepBadges badges={data?.simulationStepBadges} />
      <NodeResizeFrame selected={selected} minWidth={200} minHeight={72} />
      <Handle type="target" position={Position.Top} id="t" className="vsphereHandle" />
      <div className="vsphereClusterTitle">{data?.label}</div>
      {data?.subtitle ? <div className="vsphereClusterSub">{data.subtitle}</div> : null}
      <div className="vsphereClusterBadges">
        <span className="vsphereBadge vsphereBadgeHa">HA</span>
        <span className="vsphereBadge vsphereBadgeDrs">DRS</span>
      </div>
      <Handle type="source" position={Position.Bottom} id="b" className="vsphereHandle" />
    </div>
  );
}

export const VsphereClusterNode = memo(VsphereClusterNodeInner);
