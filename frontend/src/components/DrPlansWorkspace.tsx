import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";

import { apiBaseUrl } from "../config";
import {
  createDrPlan,
  deleteDrPlan,
  fetchDrPlanDetail,
  fetchDrPlans,
  type DRPlanDetail,
  type DRPlanRead,
} from "../lib/api/drPlans";
import { fetchCustomers, fetchSites, fetchTenants, type CustomerRead, type SiteRead, type TenantRead } from "../lib/api/ownership";
import { fetchTopologyPlans, type TopologyPlanRead } from "../lib/api/topologyPlans";
import { DrPlanFlowEditor } from "./DrPlanFlowEditor";
import { ReactFlowProvider } from "reactflow";

/** DR plan list/create/detail — requires API at `VITE_API_BASE_URL` (default http://localhost:8000/api/v1). */
export function DrPlansWorkspace() {
  const [customers, setCustomers] = useState<CustomerRead[]>([]);
  const [sites, setSites] = useState<SiteRead[]>([]);
  const [tenants, setTenants] = useState<TenantRead[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [siteId, setSiteId] = useState("");
  const [tenantId, setTenantId] = useState("");

  const [topologyPlans, setTopologyPlans] = useState<TopologyPlanRead[]>([]);
  const [plans, setPlans] = useState<DRPlanRead[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<DRPlanDetail | null>(null);

  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newTopologyPlanId, setNewTopologyPlanId] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scopeReady = Boolean(customerId && siteId && tenantId);

  const sitesForCustomer = useMemo(
    () => sites.filter((s) => s.customer_id === customerId),
    [sites, customerId],
  );
  const tenantsForScope = useMemo(
    () => tenants.filter((t) => t.customer_id === customerId && t.site_id === siteId),
    [tenants, customerId, siteId],
  );

  const loadOwnership = useCallback(async () => {
    setError(null);
    try {
      const [c, si, te] = await Promise.all([fetchCustomers(), fetchSites(), fetchTenants()]);
      setCustomers(c);
      setSites(si);
      setTenants(te);
      setCustomerId((prev) => prev || (c[0]?.id ?? ""));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load ownership");
    }
  }, []);

  useEffect(() => {
    void loadOwnership();
  }, [loadOwnership]);

  useEffect(() => {
    if (customerId && sitesForCustomer.length && !sitesForCustomer.some((s) => s.id === siteId)) {
      setSiteId(sitesForCustomer[0]?.id ?? "");
    }
  }, [customerId, sitesForCustomer, siteId]);

  useEffect(() => {
    if (siteId && tenantsForScope.length && !tenantsForScope.some((t) => t.id === tenantId)) {
      setTenantId(tenantsForScope[0]?.id ?? "");
    }
  }, [siteId, tenantsForScope, tenantId]);

  const refreshTopologyAndDr = useCallback(async () => {
    if (!customerId || !siteId || !tenantId) return;
    setError(null);
    setLoading(true);
    try {
      const [tp, dr] = await Promise.all([
        fetchTopologyPlans({ customer_id: customerId, site_id: siteId, tenant_id: tenantId }),
        fetchDrPlans({ customer_id: customerId, site_id: siteId, tenant_id: tenantId }),
      ]);
      setTopologyPlans(tp);
      setPlans(dr);
      setSelectedPlanId((prev) => {
        if (prev && dr.some((p) => p.id === prev)) return prev;
        return null;
      });
      setLoaded((cur) => {
        if (cur && dr.some((p) => p.id === cur.id)) return cur;
        return null;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load plans");
    } finally {
      setLoading(false);
    }
  }, [customerId, siteId, tenantId]);

  useEffect(() => {
    if (topologyPlans.length === 0) {
      setNewTopologyPlanId("");
      return;
    }
    setNewTopologyPlanId((prev) => {
      if (prev && topologyPlans.some((p) => p.id === prev)) return prev;
      return topologyPlans[0].id;
    });
  }, [topologyPlans]);

  useEffect(() => {
    void refreshTopologyAndDr();
  }, [refreshTopologyAndDr]);

  const loadEditor = useCallback(async (id: string) => {
    setError(null);
    setLoading(true);
    try {
      const detail = await fetchDrPlanDetail(id);
      setLoaded(detail);
      setSelectedPlanId(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load DR plan");
      setLoaded(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!scopeReady || !newTopologyPlanId.trim() || !newName.trim()) {
      setError("Select scope, topology, and enter a name.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const created = await createDrPlan({
        customer_id: customerId,
        site_id: siteId,
        tenant_id: tenantId,
        topology_plan_id: newTopologyPlanId,
        name: newName.trim(),
        description: newDescription.trim() || null,
      });
      setNewName("");
      setNewDescription("");
      await refreshTopologyAndDr();
      await loadEditor(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this DR plan? This cannot be undone.")) return;
    setError(null);
    setLoading(true);
    try {
      await deleteDrPlan(id);
      if (selectedPlanId === id) {
        setSelectedPlanId(null);
        setLoaded(null);
      }
      await refreshTopologyAndDr();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="drWorkspace">
      <div className="drToolbar">
        <p className="drToolbarTitle">DR plans</p>
        <p className="drToolbarMeta">
          API: <code>{apiBaseUrl}</code>
        </p>
        <div className="drScope">
          <label>
            Customer
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="drSelect">
              <option value="">—</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Site
            <select value={siteId} onChange={(e) => setSiteId(e.target.value)} className="drSelect">
              <option value="">—</option>
              {sitesForCustomer.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tenant
            <select value={tenantId} onChange={(e) => setTenantId(e.target.value)} className="drSelect">
              <option value="">—</option>
              {tenantsForScope.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="drBtnSecondary" onClick={() => void refreshTopologyAndDr()} disabled={loading}>
            Refresh
          </button>
        </div>
      </div>

      {error ? (
        <div className="drError" role="alert">
          {error}
        </div>
      ) : null}

      <div className="drMain">
        <section className="drPanel drPanelList">
          <h2 className="drPanelHeading">Create</h2>
          <form className="drForm" onSubmit={handleCreate}>
            <label>
              Name
              <input
                className="drInput"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Site failover runbook"
                required
              />
            </label>
            <label>
              Description
              <input
                className="drInput"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Optional"
              />
            </label>
            <label>
              Topology plan
              <select
                className="drSelect"
                value={newTopologyPlanId}
                onChange={(e) => setNewTopologyPlanId(e.target.value)}
                required
                disabled={!topologyPlans.length}
              >
                <option value="">— select —</option>
                {topologyPlans.map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {tp.name} (v{tp.version})
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="drBtnPrimary" disabled={loading || !scopeReady || !topologyPlans.length}>
              Create DR plan
            </button>
          </form>

          <h2 className="drPanelHeading">Saved plans</h2>
          {!plans.length ? (
            <p className="drMuted">No DR plans in this scope.</p>
          ) : (
            <ul className="drPlanList">
              {plans.map((p) => (
                <li key={p.id} className={`drPlanRow ${selectedPlanId === p.id ? "drPlanRowActive" : ""}`}>
                  <button type="button" className="drPlanLoad" onClick={() => void loadEditor(p.id)}>
                    <span className="drPlanName">{p.name}</span>
                    <span className="drPlanMeta">
                      v{p.version} · {p.status}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="drBtnDanger"
                    title="Delete"
                    onClick={() => void handleDelete(p.id)}
                    disabled={loading}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="drPanel drPanelEditor drPanelFlow" aria-label="DR plan editor">
          {!loaded ? (
            <div className="drEditorEmpty">
              <p className="drMuted">Select a plan from the list or create one. Editor matches topology: tree · canvas · palette.</p>
            </div>
          ) : (
            <>
              <header className="drFlowHeader">
                <h2 className="drFlowTitle">{loaded.name}</h2>
                <p className="drFlowMeta">
                  {loaded.description || "No description"} · Topology <code>{loaded.topology_plan_id.slice(0, 8)}…</code> · v
                  {loaded.version} · {loaded.status}
                </p>
              </header>
              <ReactFlowProvider key={loaded.id}>
                <DrPlanFlowEditor
                  detail={loaded}
                  drPlanId={loaded.id}
                  onPlanError={(msg) => setError(msg)}
                  onPlanUpdated={async () => {
                    if (selectedPlanId) await loadEditor(selectedPlanId);
                    await refreshTopologyAndDr();
                  }}
                />
              </ReactFlowProvider>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
