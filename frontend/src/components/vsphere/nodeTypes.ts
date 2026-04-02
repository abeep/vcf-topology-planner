import type { EdgeTypes, NodeTypes } from "reactflow";

import { ApplicationGroupNode } from "./ApplicationGroupNode";
import { LayerBandNode } from "./LayerBandNode";
import { ResizableDefaultNode } from "./ResizableDefaultNode";
import { VsphereCardNode } from "./VsphereCardNode";
import { VsphereCategoryEdge } from "./VsphereCategoryEdge";
import { VsphereClusterNode } from "./VsphereClusterNode";

export const vsphereNodeTypes: NodeTypes = {
  layerBand: LayerBandNode,
  vsphereCard: VsphereCardNode,
  vsphereCluster: VsphereClusterNode,
  applicationGroup: ApplicationGroupNode,
  default: ResizableDefaultNode,
};

export const vsphereEdgeTypes: EdgeTypes = {
  vsphereCategory: VsphereCategoryEdge,
};
