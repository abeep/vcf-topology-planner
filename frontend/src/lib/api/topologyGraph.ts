import { apiFetch } from "./client";

import type { TopologyPlanRead } from "./topologyPlans";
import type { TopologyEdgeCreatePayload, TopologyNodeCreatePayload } from "../../vsphere/serialize";

/** Mirrors backend `TopologyNodeRead`. */
export type TopologyNodeRead = {
  id: string;
  external_id: string;
  type: string;
  name: string;
  site_ref: string | null;
  tenant_ref: string | null;
  parent_external_id: string | null;
  properties: Record<string, unknown>;
  metadata: Record<string, unknown>;
  position_x: number | null;
  position_y: number | null;
};

/** Mirrors backend `TopologyEdgeRead`. */
export type TopologyEdgeRead = {
  id: string;
  external_id: string;
  type: string;
  source_external_id: string;
  target_external_id: string;
  properties: Record<string, unknown>;
  metadata: Record<string, unknown>;
};

export type TopologyPlanDetail = TopologyPlanRead & {
  nodes: TopologyNodeRead[];
  edges: TopologyEdgeRead[];
};

export async function fetchTopologyPlanDetail(planId: string): Promise<TopologyPlanDetail> {
  return apiFetch<TopologyPlanDetail>(`/topology-plans/${planId}`);
}

export type ValidationRunDetail = {
  id: string;
  status: string;
  summary: Record<string, unknown>;
  issues: Array<{
    severity: string;
    code: string;
    message: string;
    node_external_id?: string | null;
    edge_external_id?: string | null;
    remediation?: string | null;
  }>;
};

export async function createTopologyNode(planId: string, payload: TopologyNodeCreatePayload) {
  return apiFetch<unknown>(`/topology-plans/${planId}/nodes`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function createTopologyEdge(planId: string, payload: TopologyEdgeCreatePayload) {
  return apiFetch<unknown>(`/topology-plans/${planId}/edges`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function validateTopologyPlan(planId: string): Promise<ValidationRunDetail> {
  return apiFetch<ValidationRunDetail>(`/topology-plans/${planId}/validate`, {
    method: "POST",
  });
}

export async function importTopologyFromCanvas(
  planId: string,
  nodeCreates: TopologyNodeCreatePayload[],
  extraEdges: TopologyEdgeCreatePayload[],
): Promise<{ validation: ValidationRunDetail }> {
  for (const n of nodeCreates) {
    await createTopologyNode(planId, n);
  }
  for (const e of extraEdges) {
    await createTopologyEdge(planId, e);
  }
  const validation = await validateTopologyPlan(planId);
  return { validation };
}
