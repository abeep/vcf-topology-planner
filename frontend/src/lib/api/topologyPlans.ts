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
