import { apiFetch } from "./client";

export type TopologyPlanRead = {
  id: string;
  customer_id: string;
  site_id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  version: number;
  status: string;
  source_type: string;
};

export function fetchTopologyPlans(params: {
  customer_id?: string;
  site_id?: string;
  tenant_id?: string;
}): Promise<TopologyPlanRead[]> {
  const q = new URLSearchParams();
  if (params.customer_id) q.set("customer_id", params.customer_id);
  if (params.site_id) q.set("site_id", params.site_id);
  if (params.tenant_id) q.set("tenant_id", params.tenant_id);
  const suffix = q.toString() ? `?${q.toString()}` : "";
  return apiFetch<TopologyPlanRead[]>(`/topology-plans${suffix}`);
}

export async function saveTopologyDefinition(
  name: string,
  definition: any,
  customerId?: string,
  siteId?: string,
  tenantId?: string,
): Promise<TopologyPlanRead> {
  const payload = {
    customer_id: customerId || "10000000-0000-0000-0000-000000000001",
    site_id: siteId || "10000000-0000-0000-0000-000000000011",
    tenant_id: tenantId || "10000000-0000-0000-0000-000000000031",
    name,
    description: `VCF ${definition.vcfVersion} - ${Object.keys(definition.components || {}).length} components`,
    status: "draft",
    source_type: "definition",
    metadata: {
      definition: definition,
      savedAt: new Date().toISOString(),
    },
  };

  return apiFetch<TopologyPlanRead>("/topology-plans", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
