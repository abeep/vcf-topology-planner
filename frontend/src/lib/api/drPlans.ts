import { apiFetch } from "./client";

export type DRPlanRead = {
  id: string;
  customer_id: string;
  site_id: string;
  tenant_id: string;
  topology_plan_id: string;
  template_definition_id: string | null;
  name: string;
  description: string | null;
  version: number;
  status: string;
  source_site_id: string | null;
  target_site_id: string | null;
  rpo_target_minutes: number | null;
  rto_target_minutes: number | null;
  failback_mode: string | null;
  notes: string | null;
  tags: string[];
  metadata: Record<string, unknown>;
  created_by: string | null;
};

export type DRPlanGroupRead = {
  id: string;
  external_id: string;
  name: string;
  sequence_order: number;
  group_type: string;
  protected_node_ids: string[];
  metadata: Record<string, unknown>;
};

export type DRPlanStepRead = {
  id: string;
  dr_plan_group_id: string | null;
  external_id: string;
  stage_name: string;
  sequence_order: number;
  step_type: string;
  action: string;
  target_node_ids: string[];
  manual_approval_required: boolean;
  estimated_duration_minutes: number | null;
  metadata: Record<string, unknown>;
};

export type DRPlanDetail = DRPlanRead & {
  groups: DRPlanGroupRead[];
  steps: DRPlanStepRead[];
};

export type DRPlanCreatePayload = {
  customer_id: string;
  site_id: string;
  tenant_id: string;
  topology_plan_id: string;
  name: string;
  description?: string | null;
  version?: number;
  status?: string;
};

export function fetchDrPlans(params: {
  customer_id?: string;
  site_id?: string;
  tenant_id?: string;
  topology_plan_id?: string;
}): Promise<DRPlanRead[]> {
  const q = new URLSearchParams();
  if (params.customer_id) q.set("customer_id", params.customer_id);
  if (params.site_id) q.set("site_id", params.site_id);
  if (params.tenant_id) q.set("tenant_id", params.tenant_id);
  if (params.topology_plan_id) q.set("topology_plan_id", params.topology_plan_id);
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<DRPlanRead[]>(`/dr-plans${suffix}`);
}

export function fetchDrPlanDetail(id: string): Promise<DRPlanDetail> {
  return apiFetch<DRPlanDetail>(`/dr-plans/${encodeURIComponent(id)}`);
}

export function createDrPlan(payload: DRPlanCreatePayload): Promise<DRPlanRead> {
  return apiFetch<DRPlanRead>("/dr-plans", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteDrPlan(id: string): Promise<void> {
  return apiFetch<void>(`/dr-plans/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export type DRPlanGroupCreatePayload = {
  external_id: string;
  name: string;
  sequence_order: number;
  group_type: string;
  protected_node_ids?: string[];
  metadata?: Record<string, unknown>;
};

export type DRPlanStepCreatePayload = {
  dr_plan_group_id?: string | null;
  external_id: string;
  stage_name: string;
  sequence_order: number;
  step_type: string;
  action: string;
  target_node_ids?: string[];
  manual_approval_required?: boolean;
  estimated_duration_minutes?: number | null;
  metadata?: Record<string, unknown>;
};

export function createDrPlanGroup(drPlanId: string, payload: DRPlanGroupCreatePayload): Promise<DRPlanGroupRead> {
  return apiFetch<DRPlanGroupRead>(`/dr-plans/${encodeURIComponent(drPlanId)}/groups`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createDrPlanStep(drPlanId: string, payload: DRPlanStepCreatePayload): Promise<DRPlanStepRead> {
  return apiFetch<DRPlanStepRead>(`/dr-plans/${encodeURIComponent(drPlanId)}/steps`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
