"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";

import { fetchOwnershipContext, fetchScopedTopologies } from "../lib/api/ownership";
import type { Customer, OwnershipContext, PersistedTopology, Site, Tenant } from "../types";

export function useOwnershipTopologyWorkspace(apiBaseUrl: string) {
  const [ownershipError, setOwnershipError] = useState<string | null>(null);
  const [topologyLoadError, setTopologyLoadError] = useState<string | null>(null);
  const [ownershipLoading, setOwnershipLoading] = useState(true);
  const [topologyLoading, setTopologyLoading] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [persistedTopologies, setPersistedTopologies] = useState<PersistedTopology[]>([]);
  const [selectedTopologyId, setSelectedTopologyId] = useState<string>("");
  const [context, setContext] = useState<OwnershipContext>({
    customerId: "",
    siteId: "",
    tenantId: "",
  });

  const availableSites = useMemo(
    () => sites.filter((site) => site.customer_id === context.customerId),
    [context.customerId, sites],
  );
  const availableTenants = useMemo(
    () => tenants.filter((tenant) => tenant.customer_id === context.customerId && tenant.site_id === context.siteId),
    [context.customerId, context.siteId, tenants],
  );
  const selectedTopology = useMemo(
    () => persistedTopologies.find((plan) => plan.id === selectedTopologyId) ?? null,
    [persistedTopologies, selectedTopologyId],
  );
  const topologyFamilies = useMemo(() => {
    const grouped = persistedTopologies.reduce<Record<string, PersistedTopology[]>>((accumulator, plan) => {
      accumulator[plan.name] = [...(accumulator[plan.name] ?? []), plan];
      return accumulator;
    }, {});

    return Object.entries(grouped)
      .map(([name, plans]) => ({
        name,
        plans: [...plans].sort((left, right) => right.version - left.version),
      }))
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [persistedTopologies]);
  const selectedTopologyFamily = useMemo(() => {
    if (!selectedTopology) {
      return null;
    }
    return topologyFamilies.find((family) => family.name === selectedTopology.name) ?? null;
  }, [selectedTopology, topologyFamilies]);
  const canvasColumns = useMemo(() => {
    if (!selectedTopology) {
      return [];
    }

    const childrenByParent = selectedTopology.nodes.reduce<Record<string, PersistedTopology["nodes"]>>(
      (accumulator, node) => {
        const edge = selectedTopology.edges.find(
          (candidate) => candidate.type === "contains" && candidate.target_external_id === node.external_id,
        );
        const parentKey = edge?.source_external_id ?? "root";
        accumulator[parentKey] = [...(accumulator[parentKey] ?? []), node];
        return accumulator;
      },
      {},
    );

    const roots = [...(childrenByParent.root ?? [])].sort((left, right) => left.name.localeCompare(right.name));
    const columns: PersistedTopology["nodes"][] = [];
    let currentLevel = roots;

    while (currentLevel.length > 0) {
      columns.push(currentLevel);
      const nextLevel = currentLevel.flatMap((node) =>
        [...(childrenByParent[node.external_id] ?? [])].sort((left, right) => left.name.localeCompare(right.name)),
      );
      currentLevel = nextLevel;
    }

    return columns;
  }, [selectedTopology]);

  async function loadOwnership() {
    setOwnershipLoading(true);
    setOwnershipError(null);

    try {
      const { customers: customerData, sites: siteData, tenants: tenantData } = await fetchOwnershipContext(apiBaseUrl);

      setCustomers(customerData);
      setSites(siteData);
      setTenants(tenantData);

      const defaultCustomer = customerData[0];
      const defaultSite = siteData.find((site) => site.customer_id === defaultCustomer?.id);
      const defaultTenant = tenantData.find(
        (tenant) => tenant.customer_id === defaultCustomer?.id && tenant.site_id === defaultSite?.id,
      );

      setContext({
        customerId: defaultCustomer?.id ?? "",
        siteId: defaultSite?.id ?? "",
        tenantId: defaultTenant?.id ?? "",
      });
    } catch (error) {
      setOwnershipError(error instanceof Error ? error.message : "Unable to load ownership context.");
    } finally {
      setOwnershipLoading(false);
    }
  }

  async function loadScopedTopologies(nextContext: OwnershipContext) {
    if (!nextContext.customerId || !nextContext.siteId || !nextContext.tenantId) {
      setPersistedTopologies([]);
      return;
    }

    setTopologyLoading(true);
    setTopologyLoadError(null);

    try {
      const data = await fetchScopedTopologies(apiBaseUrl, nextContext);
      setPersistedTopologies(data);
    } catch (error) {
      setPersistedTopologies([]);
      setTopologyLoadError(error instanceof Error ? error.message : "Unable to load scoped topologies.");
    } finally {
      setTopologyLoading(false);
    }
  }

  function updateContext(key: keyof OwnershipContext) {
    return (event: ChangeEvent<HTMLSelectElement>) => {
      const value = event.target.value;
      setContext((current) => {
        if (key === "customerId") {
          const nextSite = sites.find((site) => site.customer_id === value);
          const nextTenant = tenants.find(
            (tenant) => tenant.customer_id === value && tenant.site_id === nextSite?.id,
          );
          return {
            customerId: value,
            siteId: nextSite?.id ?? "",
            tenantId: nextTenant?.id ?? "",
          };
        }

        if (key === "siteId") {
          const nextTenant = tenants.find(
            (tenant) => tenant.customer_id === current.customerId && tenant.site_id === value,
          );
          return {
            ...current,
            siteId: value,
            tenantId: nextTenant?.id ?? "",
          };
        }

        return {
          ...current,
          tenantId: value,
        };
      });
    };
  }

  useEffect(() => {
    void loadOwnership();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!context.customerId) {
      return;
    }
    void loadScopedTopologies(context);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context.customerId, context.siteId, context.tenantId]);

  useEffect(() => {
    if (persistedTopologies.length === 0) {
      setSelectedTopologyId("");
      return;
    }

    if (!persistedTopologies.some((plan) => plan.id === selectedTopologyId)) {
      setSelectedTopologyId(persistedTopologies[0].id);
    }
  }, [persistedTopologies, selectedTopologyId]);

  return {
    ownershipError,
    topologyLoadError,
    ownershipLoading,
    topologyLoading,
    customers,
    sites,
    tenants,
    persistedTopologies,
    selectedTopologyId,
    context,
    availableSites,
    availableTenants,
    selectedTopology,
    topologyFamilies,
    selectedTopologyFamily,
    canvasColumns,
    loadScopedTopologies,
    updateContext,
    setSelectedTopologyId,
  };
}
