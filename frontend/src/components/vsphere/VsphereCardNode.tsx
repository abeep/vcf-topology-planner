import { Handle, Position } from "reactflow";
import { memo } from "react";
import type { NodeProps } from "reactflow";

import type { VsphereNodeData } from "../../vsphere/types";
import { NodeResizeFrame } from "./NodeResizeFrame";
import { SimulationStepBadges } from "./SimulationStepBadges";

function VsphereCardNodeInner({ data, selected }: NodeProps<VsphereNodeData>) {
  const v = data?.variant ?? "default";
  const mod =
    v === "vm"
      ? "vsphereCardVm"
      : v === "host"
        ? "vsphereCardHost"
        : v === "network"
          ? "vsphereCardNet"
          : v === "datastore"
            ? "vsphereCardDs"
            : v === "vc"
              ? "vsphereCardVc"
              : v === "vcf"
                ? "vsphereCardVcf"
                : v === "license"
                  ? "vsphereCardLic"
                  : v === "physical"
                    ? "vsphereCardPhysical"
                    : "";

  return (
    <div
      className={`vsphereCard ${mod} ${selected ? "vsphereCardSelected" : ""}`}
      style={{ width: "100%", height: "100%", boxSizing: "border-box" }}
    >
      <SimulationStepBadges badges={data?.simulationStepBadges} />
      <NodeResizeFrame selected={selected} minWidth={140} minHeight={56} />
      <Handle type="target" position={Position.Top} id="t" className="vsphereHandle" />
      <div className="vsphereCardTitle">{data?.label}</div>
      {data?.subtitle ? <div className="vsphereCardSub">{data.subtitle}</div> : null}
      <Handle type="source" position={Position.Bottom} id="b" className="vsphereHandle" />
    </div>
  );
}

export const VsphereCardNode = memo(VsphereCardNodeInner);
