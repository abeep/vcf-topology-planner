import { apiGet, apiPost } from "./client";

import type { DRPlan, DRPlanDetail, DRPlanForm, OwnershipContext } from "../../types";

export async function fetchDrPlans(
  apiBaseUrl: string,
  context: OwnershipContext,
  topologyPlanId: string,
): Promise<DRPlan[]> {
  const search = new URLSearchParams({
    customer_id: context.customerId,
    site_id: context.siteId,
    tenant_id: context.tenantId,
    topology_plan_id: topologyPlanId,
  });
  return apiGet<DRPlan[]>(`${apiBaseUrl}/dr-plans?${search.toString()}`);
}

export async function fetchDrPlanDetail(apiBaseUrl: string, drPlanId: string): Promise<DRPlanDetail> {
  return apiGet<DRPlanDetail>(`${apiBaseUrl}/dr-plans/${drPlanId}`);
}

export async function createDrPlan(
  apiBaseUrl: string,
  context: OwnershipContext,
  topologyPlanId: string,
  form: DRPlanForm,
): Promise<DRPlan> {
  return apiPost<DRPlan>(`${apiBaseUrl}/dr-plans`, {
    customer_id: context.customerId,
    site_id: context.siteId,
    tenant_id: context.tenantId,
    topology_plan_id: topologyPlanId,
    name: form.name.trim(),
    description: form.description.trim() || null,
    source_site_id: form.sourceSiteId,
    target_site_id: form.targetSiteId,
    rpo_target_minutes: form.rpoTargetMinutes,
    rto_target_minutes: form.rtoTargetMinutes,
    failback_mode: form.failbackMode || null,
    notes: form.notes.trim() || null,
    tags: ["created-from-ui"],
    metadata: {
      source: "frontend-dr-editor",
    },
    created_by: "frontend-dr-editor",
  });
}
