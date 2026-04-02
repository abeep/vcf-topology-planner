import { memo } from "react";
import type { NodeProps } from "reactflow";

import type { VsphereNodeData } from "../../vsphere/types";
import { useEditMode } from "../../topology/editModeContext";
import { NodeResizeFrame } from "./NodeResizeFrame";
import { SimulationStepBadges } from "./SimulationStepBadges";

function LayerBandNodeInner({ data, selected }: NodeProps<VsphereNodeData>) {
  const editMode = useEditMode();
  const h =
    typeof data?.metadata === "object" &&
    data.metadata !== null &&
    "bandHeight" in data.metadata &&
    typeof (data.metadata as { bandHeight?: number }).bandHeight === "number"
      ? (data.metadata as { bandHeight: number }).bandHeight
      : 160;
  return (
    <div
      className="vsphereLayerBand"
      style={{
        width: "100%",
        minHeight: h,
        height: "100%",
        pointerEvents: editMode ? "auto" : "none",
      }}
    >
      <SimulationStepBadges badges={data?.simulationStepBadges} />
      <NodeResizeFrame selected={selected} minWidth={240} minHeight={80} />
      <span className="vsphereLayerBandLabel">{data?.label ?? ""}</span>
    </div>
  );
}

export const LayerBandNode = memo(LayerBandNodeInner);
