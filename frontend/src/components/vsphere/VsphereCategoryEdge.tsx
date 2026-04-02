import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type EdgeProps } from "reactflow";
import { memo } from "react";

import type { VsphereEdgeData } from "../../vsphere/types";

function VsphereCategoryEdgeInner({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerEnd,
  data,
}: EdgeProps<VsphereEdgeData>) {
  const kind = data?.linkKind ?? "contains";
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: kind === "contains" ? 8 : 16,
    offset: kind === "contains" ? 20 : 32,
  });
  const short =
    kind === "dataPath"
      ? "Data"
      : kind === "storagePath"
        ? "Storage"
        : kind === "mgmtPath"
          ? "Mgmt"
          : null;

  return (
    <>
      <BaseEdge id={id} path={path} markerEnd={markerEnd} style={style} />
      {short ? (
        <EdgeLabelRenderer>
          <div
            className="vsphereEdgeLabel"
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            }}
          >
            {short}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}

export const VsphereCategoryEdge = memo(VsphereCategoryEdgeInner);
