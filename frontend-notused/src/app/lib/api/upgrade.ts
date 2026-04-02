import { apiGet, apiPost } from "./client";

import type { OwnershipContext, UpgradePlan, UpgradePlanDetail, UpgradePlanForm } from "../../types";

export async function fetchUpgradePlans(
  apiBaseUrl: string,
  context: OwnershipContext,
  topologyPlanId: string,
): Promise<UpgradePlan[]> {
  const search = new URLSearchParams({
    customer_id: context.customerId,
    site_id: context.siteId,
    tenant_id: context.tenantId,
    topology_plan_id: topologyPlanId,
  });
  return apiGet<UpgradePlan[]>(`${apiBaseUrl}/upgrade-plans?${search.toString()}`);
}

export async function fetchUpgradePlanDetail(
  apiBaseUrl: string,
  upgradePlanId: string,
): Promise<UpgradePlanDetail> {
  return apiGet<UpgradePlanDetail>(`${apiBaseUrl}/upgrade-plans/${upgradePlanId}`);
}

export async function createUpgradePlan(
  apiBaseUrl: string,
  context: OwnershipContext,
  topologyPlanId: string,
  form: UpgradePlanForm,
): Promise<UpgradePlan> {
  return apiPost<UpgradePlan>(`${apiBaseUrl}/upgrade-plans`, {
    customer_id: context.customerId,
    site_id: context.siteId,
    tenant_id: context.tenantId,
    topology_plan_id: topologyPlanId,
    name: form.name.trim(),
    description: form.description.trim() || null,
    source_vcf_version: form.sourceVcfVersion.trim(),
    target_vcf_version: form.targetVcfVersion.trim(),
    maintenance_window: {
      start: form.maintenanceWindowStart,
      duration_hours: form.maintenanceWindowHours,
    },
    notes: form.notes.trim() || null,
    metadata: {
      source: "frontend-upgrade-editor",
    },
    created_by: "frontend-upgrade-editor",
  });
}
