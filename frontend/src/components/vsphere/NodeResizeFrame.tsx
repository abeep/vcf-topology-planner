import { NodeResizer } from "reactflow";

import { useEditMode } from "../../topology/editModeContext";

export type NodeResizeFrameProps = {
  selected: boolean;
  minWidth?: number;
  minHeight?: number;
  lineClassName?: string;
  handleClassName?: string;
};

export function NodeResizeFrame({
  selected,
  minWidth = 80,
  minHeight = 40,
  lineClassName = "vsphereNodeResizeLine",
  handleClassName = "vsphereNodeResizeHandle",
}: NodeResizeFrameProps) {
  const editMode = useEditMode();
  return (
    <NodeResizer
      isVisible={selected && editMode}
      minWidth={minWidth}
      minHeight={minHeight}
      lineClassName={lineClassName}
      handleClassName={handleClassName}
    />
  );
}
