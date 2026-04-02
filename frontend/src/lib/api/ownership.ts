import { apiFetch } from "./client";

export type CustomerRead = { id: string; name: string; status: string };
export type SiteRead = { id: string; customer_id: string; name: string; code: string };
export type TenantRead = { id: string; customer_id: string; site_id: string; name: string };

export function fetchCustomers(): Promise<CustomerRead[]> {
  return apiFetch<CustomerRead[]>("/customers");
}

export function fetchSites(): Promise<SiteRead[]> {
  return apiFetch<SiteRead[]>("/sites");
}

export function fetchTenants(): Promise<TenantRead[]> {
  return apiFetch<TenantRead[]>("/tenants");
}
