import { apiFetch } from "./client";

export type UpgradePlanRead = {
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
  source_vcf_version: string;
  target_vcf_version: string;
  maintenance_window: Record<string, unknown>;
  notes: string | null;
  metadata: Record<string, unknown>;
  created_by: string | null;
};

export type UpgradePlanComponentRead = {
  id: string;
  topology_node_external_id: string | null;
  component_type: string;
  component_name: string;
  current_version: string;
  target_version: string;
  upgrade_group: string | null;
  sequence_order: number;
  status: string;
  metadata: Record<string, unknown>;
};

export type UpgradePlanStepRead = {
  id: string;
  component_id: string | null;
  external_id: string;
  step_name: string;
  step_type: string;
  sequence_order: number;
  instructions: string;
  target_node_ids: string[];
  prerequisite_step_ids: string[];
  manual_approval_required: boolean;
  estimated_duration_minutes: number | null;
  rollback_instructions: string | null;
  metadata: Record<string, unknown>;
};

export type UpgradePlanDetail = UpgradePlanRead & {
  components: UpgradePlanComponentRead[];
  steps: UpgradePlanStepRead[];
};

export type UpgradePlanCreatePayload = {
  customer_id: string;
  site_id: string;
  tenant_id: string;
  topology_plan_id: string;
  name: string;
  description?: string | null;
  source_vcf_version: string;
  target_vcf_version: string;
  maintenance_window?: Record<string, unknown>;
  notes?: string | null;
  status?: string;
};

export type UpgradePlanComponentCreatePayload = {
  topology_node_external_id?: string | null;
  component_type: string;
  component_name: string;
  current_version: string;
  target_version: string;
  upgrade_group?: string | null;
  sequence_order: number;
  status?: string;
  metadata?: Record<string, unknown>;
};

export type UpgradePlanStepCreatePayload = {
  component_id?: string | null;
  external_id: string;
  step_name: string;
  step_type: string;
  sequence_order: number;
  instructions: string;
  target_node_ids?: string[];
  prerequisite_step_ids?: string[];
  manual_approval_required?: boolean;
  estimated_duration_minutes?: number | null;
  rollback_instructions?: string | null;
  metadata?: Record<string, unknown>;
};

export function fetchUpgradePlans(params: {
  customer_id?: string;
  site_id?: string;
  tenant_id?: string;
  topology_plan_id?: string;
}): Promise<UpgradePlanRead[]> {
  const q = new URLSearchParams();
  if (params.customer_id) q.set("customer_id", params.customer_id);
  if (params.site_id) q.set("site_id", params.site_id);
  if (params.tenant_id) q.set("tenant_id", params.tenant_id);
  if (params.topology_plan_id) q.set("topology_plan_id", params.topology_plan_id);
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<UpgradePlanRead[]>(`/upgrade-plans${suffix}`);
}

export function fetchUpgradePlanDetail(id: string): Promise<UpgradePlanDetail> {
  return apiFetch<UpgradePlanDetail>(`/upgrade-plans/${encodeURIComponent(id)}`);
}

export function createUpgradePlan(payload: UpgradePlanCreatePayload): Promise<UpgradePlanRead> {
  return apiFetch<UpgradePlanRead>("/upgrade-plans", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createUpgradePlanComponent(
  upgradePlanId: string,
  payload: UpgradePlanComponentCreatePayload,
): Promise<UpgradePlanComponentRead> {
  return apiFetch<UpgradePlanComponentRead>(`/upgrade-plans/${encodeURIComponent(upgradePlanId)}/components`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createUpgradePlanStep(
  upgradePlanId: string,
  payload: UpgradePlanStepCreatePayload,
): Promise<UpgradePlanStepRead> {
  return apiFetch<UpgradePlanStepRead>(`/upgrade-plans/${encodeURIComponent(upgradePlanId)}/steps`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
