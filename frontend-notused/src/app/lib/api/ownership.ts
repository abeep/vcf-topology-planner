import { apiGet } from "./client";

import type { Customer, OwnershipContext, PersistedTopology, Site, Tenant } from "../../types";

export async function fetchOwnershipContext(apiBaseUrl: string): Promise<{
  customers: Customer[];
  sites: Site[];
  tenants: Tenant[];
}> {
  const [customers, sites, tenants] = await Promise.all([
    apiGet<Customer[]>(`${apiBaseUrl}/customers`),
    apiGet<Site[]>(`${apiBaseUrl}/sites`),
    apiGet<Tenant[]>(`${apiBaseUrl}/tenants`),
  ]);

  return { customers, sites, tenants };
}

export async function fetchScopedTopologies(
  apiBaseUrl: string,
  context: OwnershipContext,
): Promise<PersistedTopology[]> {
  const search = new URLSearchParams({
    customer_id: context.customerId,
    site_id: context.siteId,
    tenant_id: context.tenantId,
  });
  return apiGet<PersistedTopology[]>(`${apiBaseUrl}/topology-plans/graph?${search.toString()}`);
}
