import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";

import { apiBaseUrl } from "../config";
import {
  createUpgradePlan,
  createUpgradePlanComponent,
  createUpgradePlanStep,
  fetchUpgradePlanDetail,
  fetchUpgradePlans,
  type UpgradePlanDetail,
  type UpgradePlanRead,
} from "../lib/api/upgradePlans";
import {
  postUpgradeSimulationPreview,
  type UpgradeSimulationResponse,
  type UpgradeSimulationScenarioType,
} from "../lib/api/upgradeSimulation";
import { fetchCustomers, fetchSites, fetchTenants, type CustomerRead, type SiteRead, type TenantRead } from "../lib/api/ownership";
import { fetchTopologyPlans, type TopologyPlanRead } from "../lib/api/topologyPlans";
import { fetchTopologyPlanDetail } from "../lib/api/topologyGraph";
import { UPGRADE_STEP_PALETTE } from "./upgradeSimulationPalette";
import { UpgradeSimulationCanvas } from "./UpgradeSimulationCanvas";
import { UpgradeSimulationGraph } from "./UpgradeSimulationGraph";

function maintenanceWindowMinutesFromPlan(loaded: UpgradePlanDetail | null): number | null {
  if (!loaded) return null;
  const raw = loaded.maintenance_window?.duration_hours;
  if (typeof raw === "number" && raw > 0) return raw * 60;
  if (typeof raw === "string") {
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n * 60 : null;
  }
  return null;
}

const SCENARIOS: { value: UpgradeSimulationScenarioType; label: string }[] = [
  { value: "standard-upgrade", label: "Standard upgrade (happy path)" },
  { value: "missing-prerequisite", label: "Missing prerequisite (blocked)" },
  { value: "midway-failure", label: "Midway failure (rollback)" },
  { value: "unsupported-version-jump", label: "Unsupported VCF version jump" },
  { value: "maintenance-window-overrun", label: "Maintenance window overrun" },
];

function externalIdsForTopologySteps(detail: Awaited<ReturnType<typeof fetchTopologyPlanDetail>>): string[][] {
  const byType = (t: string) => detail.nodes.filter((n) => n.type === t).map((n) => n.external_id);
  const dc = byType("datacenter");
  const clusters = byType("cluster");
  const vcenters = byType("vcenter");
  const hosts = byType("host");
  const vms = byType("virtual-machine");
  const mds = byType("management-domain");
  const wds = byType("workload-domain");
  const fallback = detail.nodes.map((n) => n.external_id);

  const pick = (i: number, arr: string[]) => (arr.length ? [arr[Math.min(i, arr.length - 1)]] : []);
  /** Five target groups so each replay step can color different canvas nodes when topology is rich enough. */
  return [
    dc.length ? [dc[0]] : pick(0, fallback),
    clusters.length ? [clusters[0]] : pick(1, fallback),
    vcenters.length ? [vcenters[0]] : pick(2, fallback),
    [...new Set([...hosts.slice(0, 1), ...vms.slice(0, 1)])].filter(Boolean).length
      ? [...new Set([...hosts.slice(0, 1), ...vms.slice(0, 1)])].filter(Boolean)
      : pick(3, fallback),
    mds.length || wds.length ? [mds[0] ?? wds[0]].filter(Boolean) as string[] : pick(4, fallback),
  ];
}

async function seedSampleSteps(planId: string, topologyPlanId: string): Promise<void> {
  const detail = await fetchTopologyPlanDetail(topologyPlanId);
  
  // Detect all component types from topology nodes
  const componentTypes = new Set<string>();
  const nodesByType = new Map<string, typeof detail.nodes[0]>();
  
  for (const node of detail.nodes) {
    if (['vcenter', 'nsx-manager', 'sddc-manager', 'host', 'esxi-host', 'vcf-operations', 'license-server', 'nsx-edge'].includes(node.type)) {
      componentTypes.add(node.type);
      if (!nodesByType.has(node.type)) {
        nodesByType.set(node.type, node);
      }
    }
  }

  // Create upgrade plan components for each detected type
  const components: Record<string, string> = {};
  const componentMetadata = {
    'vcenter': { name: 'vCenter Server', version: '8.0.0' },
    'nsx-manager': { name: 'NSX Manager', version: '4.1.0' },
    'sddc-manager': { name: 'SDDC Manager', version: '5.1.0' },
    'host': { name: 'ESXi Host', version: '8.0.0' },
    'esxi-host': { name: 'ESXi Host', version: '8.0.0' },
    'vcf-operations': { name: 'VCF Operations Manager', version: '5.1.0' },
    'license-server': { name: 'License Server', version: '2.0.0' },
    'nsx-edge': { name: 'NSX Edge', version: '4.1.0' },
  };

  for (const type of componentTypes) {
    const node = nodesByType.get(type);
    const meta = componentMetadata[type as keyof typeof componentMetadata];
    if (!node || !meta) continue;

    const comp = await createUpgradePlanComponent(planId, {
      component_type: type,
      component_name: meta.name,
      current_version: meta.version,
      target_version: meta.version, // Would be incremented in real scenario
      sequence_order: Array.from(componentTypes).indexOf(type) + 1,
      topology_node_external_id: node.external_id,
    });
    components[type] = comp.id;
  }

  // Generate comprehensive steps for all components
  let sequenceOrder = 1;
  const steps: Omit<Parameters<typeof createUpgradePlanStep>[1], "metadata">[] = [];
  const targets = externalIdsForTopologySteps(detail);

  // Pre-checks
  steps.push({
    external_id: "step-precheck",
    step_name: "Pre-checks",
    step_type: "precheck",
    sequence_order: sequenceOrder++,
    instructions: "Run comprehensive health checks for all components.",
    target_node_ids: targets[0] ?? [],
    prerequisite_step_ids: [],
    manual_approval_required: false,
    estimated_duration_minutes: 15,
  });

  // Backup steps for each component
  if (components.vcenter) {
    steps.push({
      external_id: "step-backup-vcenter",
      step_name: "Backup vCenter",
      step_type: "backup",
      sequence_order: sequenceOrder++,
      instructions: "Snapshot and backup vCenter configuration and database.",
      component_id: components.vcenter,
      target_node_ids: targets[1] ?? [],
      prerequisite_step_ids: ["step-precheck"],
      manual_approval_required: false,
      estimated_duration_minutes: 30,
    });
  }

  if (components['nsx-manager']) {
    steps.push({
      external_id: "step-backup-nsx",
      step_name: "Backup NSX Manager",
      step_type: "backup",
      sequence_order: sequenceOrder++,
      instructions: "Backup NSX Manager configuration and database.",
      component_id: components['nsx-manager'],
      target_node_ids: [],
      prerequisite_step_ids: ["step-precheck"],
      manual_approval_required: false,
      estimated_duration_minutes: 20,
    });
  }

  if (components['sddc-manager']) {
    steps.push({
      external_id: "step-backup-sddc",
      step_name: "Backup SDDC Manager",
      step_type: "backup",
      sequence_order: sequenceOrder++,
      instructions: "Backup SDDC Manager configuration and database.",
      component_id: components['sddc-manager'],
      target_node_ids: [],
      prerequisite_step_ids: ["step-precheck"],
      manual_approval_required: false,
      estimated_duration_minutes: 20,
    });
  }

  // Upgrade steps for each component
  if (components.vcenter) {
    steps.push({
      external_id: "step-upgrade-vcenter",
      step_name: "Upgrade vCenter",
      step_type: "upgrade",
      sequence_order: sequenceOrder++,
      instructions: "Apply the vCenter upgrade bundle.",
      component_id: components.vcenter,
      target_node_ids: targets[2] ?? [],
      prerequisite_step_ids: ["step-backup-vcenter"],
      manual_approval_required: false,
      estimated_duration_minutes: 45,
      rollback_instructions: "Restore from backup snapshot.",
    });
  }

  if (components['nsx-manager']) {
    steps.push({
      external_id: "step-upgrade-nsx",
      step_name: "Upgrade NSX Manager",
      step_type: "upgrade",
      sequence_order: sequenceOrder++,
      instructions: "Apply the NSX Manager upgrade bundle.",
      component_id: components['nsx-manager'],
      target_node_ids: [],
      prerequisite_step_ids: ["step-backup-nsx"],
      manual_approval_required: false,
      estimated_duration_minutes: 40,
      rollback_instructions: "Restore from backup snapshot.",
    });
  }

  if (components['sddc-manager']) {
    steps.push({
      external_id: "step-upgrade-sddc",
      step_name: "Upgrade SDDC Manager",
      step_type: "upgrade",
      sequence_order: sequenceOrder++,
      instructions: "Apply the SDDC Manager upgrade bundle.",
      component_id: components['sddc-manager'],
      target_node_ids: [],
      prerequisite_step_ids: ["step-backup-sddc"],
      manual_approval_required: false,
      estimated_duration_minutes: 40,
      rollback_instructions: "Restore from backup snapshot.",
    });
  }

  if (components['host'] || components['esxi-host']) {
    const hostCompId = components['host'] || components['esxi-host'];
    steps.push({
      external_id: "step-upgrade-hosts",
      step_name: "Upgrade ESXi Hosts",
      step_type: "upgrade",
      sequence_order: sequenceOrder++,
      instructions: "Apply ESXi host upgrades sequentially.",
      component_id: hostCompId,
      target_node_ids: [],
      prerequisite_step_ids: ["step-upgrade-vcenter"],
      manual_approval_required: true,
      estimated_duration_minutes: 60,
      rollback_instructions: "Re-apply previous version if needed.",
    });
  }

  if (components['vcf-operations']) {
    steps.push({
      external_id: "step-upgrade-vcf-ops",
      step_name: "Upgrade VCF Operations",
      step_type: "upgrade",
      sequence_order: sequenceOrder++,
      instructions: "Apply VCF Operations Manager upgrade.",
      component_id: components['vcf-operations'],
      target_node_ids: [],
      prerequisite_step_ids: ["step-precheck"],
      manual_approval_required: false,
      estimated_duration_minutes: 30,
      rollback_instructions: "Restore from backup snapshot.",
    });
  }

  if (components['license-server']) {
    steps.push({
      external_id: "step-upgrade-license",
      step_name: "Upgrade License Server",
      step_type: "upgrade",
      sequence_order: sequenceOrder++,
      instructions: "Apply License Server upgrade.",
      component_id: components['license-server'],
      target_node_ids: [],
      prerequisite_step_ids: ["step-precheck"],
      manual_approval_required: false,
      estimated_duration_minutes: 15,
      rollback_instructions: "Restore from backup snapshot.",
    });
  }

  if (components['nsx-edge']) {
    steps.push({
      external_id: "step-upgrade-nsx-edge",
      step_name: "Upgrade NSX Edge",
      step_type: "upgrade",
      sequence_order: sequenceOrder++,
      instructions: "Apply NSX Edge upgrade.",
      component_id: components['nsx-edge'],
      target_node_ids: [],
      prerequisite_step_ids: ["step-upgrade-nsx"],
      manual_approval_required: false,
      estimated_duration_minutes: 25,
      rollback_instructions: "Restore from backup snapshot.",
    });
  }

  // Validation
  steps.push({
    external_id: "step-validate",
    step_name: "Validate",
    step_type: "validate",
    sequence_order: sequenceOrder++,
    instructions: "Verify all APIs, services, and integrations are working.",
    target_node_ids: targets[3] ?? [],
    prerequisite_step_ids: steps.filter(s => s.step_type === 'upgrade').map(s => s.external_id),
    manual_approval_required: false,
    estimated_duration_minutes: 20,
  });

  // Post-checks
  steps.push({
    external_id: "step-postcheck",
    step_name: "Post-checks",
    step_type: "postcheck",
    sequence_order: sequenceOrder++,
    instructions: "Confirm management plane and workload health for all components.",
    target_node_ids: targets[4] ?? [],
    prerequisite_step_ids: ["step-validate"],
    manual_approval_required: false,
    estimated_duration_minutes: 15,
  });

  // Create all steps
  for (const s of steps) {
    await createUpgradePlanStep(planId, s);
  }
}

/** Create upgrade plans, seed steps, run deterministic upgrade simulation (backend `/upgrade-simulation-preview`). */
export function UpgradePlansWorkspace() {
  const [customers, setCustomers] = useState<CustomerRead[]>([]);
  const [sites, setSites] = useState<SiteRead[]>([]);
  const [tenants, setTenants] = useState<TenantRead[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [siteId, setSiteId] = useState("");
  const [tenantId, setTenantId] = useState("");

  const [topologyPlans, setTopologyPlans] = useState<TopologyPlanRead[]>([]);
  const [plans, setPlans] = useState<UpgradePlanRead[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<UpgradePlanDetail | null>(null);

  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newTopologyPlanId, setNewTopologyPlanId] = useState("");
  const [sourceVcf, setSourceVcf] = useState("5.1.0");
  const [targetVcf, setTargetVcf] = useState("5.2.0");
  const [mwHours, setMwHours] = useState("4");

  const [scenario, setScenario] = useState<UpgradeSimulationScenarioType>("standard-upgrade");
  const [failStepExternalId, setFailStepExternalId] = useState("step-upgrade-vcenter");
  const [simResult, setSimResult] = useState<UpgradeSimulationResponse | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  /** `null` = overview on canvas (impact outlines only); index = active simulated step (distinct color + dim others). */
  const [canvasPlaybackIndex, setCanvasPlaybackIndex] = useState<number | null>(null);
  const [replayPlaying, setReplayPlaying] = useState(false);
  /** Time each step stays on screen during auto replay. */
  const [replayMs, setReplayMs] = useState(1800);
  /** Extra idle time after each step before auto-advance (pause between steps). */
  const [replayPauseMs, setReplayPauseMs] = useState(600);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sidePanelCollapsed, setSidePanelCollapsed] = useState(false);
  const [scopePanelCollapsed, setScopePanelCollapsed] = useState(false);
  const [floatingControlsOpen, setFloatingControlsOpen] = useState(false);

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

  const refreshPlans = useCallback(async () => {
    if (!customerId || !siteId || !tenantId) return;
    setError(null);
    setLoading(true);
    try {
      const [tp, up] = await Promise.all([
        fetchTopologyPlans({ customer_id: customerId, site_id: siteId, tenant_id: tenantId }),
        fetchUpgradePlans({ customer_id: customerId, site_id: siteId, tenant_id: tenantId }),
      ]);
      setTopologyPlans(tp);
      setPlans(up);
      setSelectedPlanId((prev) => {
        if (prev && up.some((p) => p.id === prev)) return prev;
        return null;
      });
      setLoaded((cur) => {
        if (cur && up.some((p) => p.id === cur.id)) return cur;
        return null;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load upgrade plans");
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
    void refreshPlans();
  }, [refreshPlans]);

  useEffect(() => {
    setSimResult(null);
    setCanvasPlaybackIndex(null);
    setReplayPlaying(false);
  }, [loaded?.id]);

  useEffect(() => {
    if (!replayPlaying || !simResult?.step_results.length) return;
    const n = simResult.step_results.length;
    const dwell = Math.max(400, replayMs);
    const pauseAfter = Math.max(0, replayPauseMs);
    const delay = dwell + pauseAfter;

    const id = window.setTimeout(() => {
      setCanvasPlaybackIndex((prev) => {
        const cur = prev ?? 0;
        if (cur + 1 >= n) {
          setReplayPlaying(false);
          return n - 1;
        }
        return cur + 1;
      });
    }, delay);
    return () => window.clearTimeout(id);
  }, [replayPlaying, simResult, replayMs, replayPauseMs, canvasPlaybackIndex]);

  const replayStepCount = simResult?.step_results.length ?? 0;

  const stepReplayForward = useCallback(() => {
    setReplayPlaying(false);
    setCanvasPlaybackIndex((prev) => {
      if (replayStepCount <= 0) return prev;
      if (prev === null) return 0;
      if (prev >= replayStepCount - 1) return prev;
      return prev + 1;
    });
  }, [replayStepCount]);

  const stepReplayBack = useCallback(() => {
    setReplayPlaying(false);
    setCanvasPlaybackIndex((prev) => {
      if (replayStepCount <= 0) return prev;
      if (prev === null) return replayStepCount - 1;
      if (prev <= 0) return null;
      return prev - 1;
    });
  }, [replayStepCount]);

  const loadDetail = useCallback(async (id: string) => {
    setError(null);
    setLoading(true);
    try {
      const detail = await fetchUpgradePlanDetail(id);
      setLoaded(detail);
      setSelectedPlanId(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load upgrade plan");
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
    const mw = Number(mwHours);
    const maintenance_window =
      Number.isFinite(mw) && mw > 0 ? { duration_hours: mw } : {};
    setError(null);
    setLoading(true);
    try {
      const created = await createUpgradePlan({
        customer_id: customerId,
        site_id: siteId,
        tenant_id: tenantId,
        topology_plan_id: newTopologyPlanId,
        name: newName.trim(),
        description: newDescription.trim() || null,
        source_vcf_version: sourceVcf.trim() || "5.1.0",
        target_vcf_version: targetVcf.trim() || "5.2.0",
        maintenance_window,
      });
      setNewName("");
      setNewDescription("");
      await refreshPlans();
      await loadDetail(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSeedSteps = async () => {
    if (!loaded) return;
    if (loaded.steps.length > 0) {
      setError("This plan already has steps. Create a new plan to generate another sample sequence.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await seedSampleSteps(loaded.id, loaded.topology_plan_id);
      await loadDetail(loaded.id);
      await refreshPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to seed steps");
    } finally {
      setLoading(false);
    }
  };

  const runSimulation = async () => {
    if (!loaded) {
      setError("Select an upgrade plan first.");
      return;
    }
    if (!loaded.steps.length) {
      setError("Add steps first (use “Generate upgrade steps”).");
      return;
    }
    setError(null);
    setSimLoading(true);
    setSimResult(null);
    try {
      const assumptions: Record<string, string | number | boolean> = {};
      if (scenario === "midway-failure") {
        assumptions.fail_step_external_id = failStepExternalId.trim() || "step-upgrade-vcenter";
      }
      if (scenario === "maintenance-window-overrun") {
        assumptions.maintenance_window_hours = Number(mwHours) > 0 ? Number(mwHours) : 1;
      }
      const res = await postUpgradeSimulationPreview({
        scope: {
          customer_id: loaded.customer_id,
          site_id: loaded.site_id,
          tenant_id: loaded.tenant_id,
          topology_plan_id: loaded.topology_plan_id,
        },
        scenario_type: scenario,
        upgrade_plan_id: loaded.id,
        rule_categories: ["upgrade-execution", "dependency", "capacity-policy", "ownership-policy"],
        assumptions,
      });
      setSimResult(res);
      setCanvasPlaybackIndex(null);
      setReplayPlaying(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setSimLoading(false);
    }
  };

  return (
    <div className="drWorkspace">
      <div className="drToolbar">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: 1 }}>
            <button
              type="button"
              className="drBtnSecondary"
              onClick={() => setScopePanelCollapsed(!scopePanelCollapsed)}
              title={scopePanelCollapsed ? "Show scope selector" : "Hide scope selector"}
              style={{ padding: "6px 10px", fontSize: "0.8rem", minWidth: "auto" }}
            >
              {scopePanelCollapsed ? "⚙️" : "⚙️ Scope"}
            </button>
            {!scopePanelCollapsed && (
              <div style={{ display: "flex", gap: "12px", alignItems: "flex-end", flex: 1 }}>
                <label style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "0.75rem", color: "#3f3f46" }}>
                  <span style={{ fontWeight: 500 }}>👤 Customer</span>
                  <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="drSelect" style={{ fontSize: "0.85rem", padding: "4px 6px" }}>
                    <option value="">Select customer</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "0.75rem", color: "#3f3f46" }}>
                  <span style={{ fontWeight: 500 }}>📍 Site</span>
                  <select value={siteId} onChange={(e) => setSiteId(e.target.value)} className="drSelect" style={{ fontSize: "0.85rem", padding: "4px 6px" }}>
                    <option value="">Select site</option>
                    {sitesForCustomer.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "0.75rem", color: "#3f3f46" }}>
                  <span style={{ fontWeight: 500 }}>🏢 Tenant</span>
                  <select value={tenantId} onChange={(e) => setTenantId(e.target.value)} className="drSelect" style={{ fontSize: "0.85rem", padding: "4px 6px" }}>
                    <option value="">Select tenant</option>
                    {tenantsForScope.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <p className="drToolbarTitle" style={{ margin: 0, marginRight: "8px" }}>Upgrade plans</p>
            <button
              type="button"
              className="drBtnSecondary"
              onClick={() => void refreshPlans()}
              disabled={loading}
              title="Refresh plans for current scope"
              style={{ padding: "6px 10px", fontSize: "0.8rem", whiteSpace: "nowrap" }}
            >
              {loading ? "Refreshing…" : "🔄"}
            </button>
          </div>
        </div>
        {!scopePanelCollapsed && (
          <p className="drToolbarMeta" style={{ marginTop: "8px" }}>
            API: <code>{apiBaseUrl}</code>
          </p>
        )}
      </div>

      {error ? (
        <div className="drError" role="alert">
          {error}
        </div>
      ) : null}

      <div className="drMain">
        <section className="drPanel drPanelList" style={{ flex: sidePanelCollapsed ? "0 0 auto" : "1 1 auto", maxWidth: sidePanelCollapsed ? "32px" : undefined, overflow: sidePanelCollapsed ? "hidden" : "auto", transition: "all 0.3s ease-in-out" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <h2 className="drPanelHeading" style={{ margin: 0, minWidth: sidePanelCollapsed ? "0" : "auto" }}>
              {!sidePanelCollapsed && "Create plan"}
            </h2>
            <button
              type="button"
              className="drBtnSecondary"
              onClick={() => setSidePanelCollapsed(!sidePanelCollapsed)}
              title={sidePanelCollapsed ? "Expand" : "Collapse"}
              style={{ padding: "4px 8px", fontSize: "0.75rem", whiteSpace: "nowrap", flexShrink: 0 }}
            >
              {sidePanelCollapsed ? "▶" : "◀"}
            </button>
          </div>
          {!sidePanelCollapsed && (
            <>
          <form className="drForm" onSubmit={handleCreate}>
            <label>
              Name
              <input
                className="drInput"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. VCF 5.1 → 5.2 management plane"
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
            <label>
              Source VCF version
              <input className="drInput" value={sourceVcf} onChange={(e) => setSourceVcf(e.target.value)} placeholder="5.1.0" />
            </label>
            <label>
              Target VCF version
              <input className="drInput" value={targetVcf} onChange={(e) => setTargetVcf(e.target.value)} placeholder="5.2.0" />
            </label>
            <label>
              Maintenance window (hours)
              <input
                className="drInput"
                type="number"
                min={1}
                value={mwHours}
                onChange={(e) => setMwHours(e.target.value)}
                title="Used for maintenance-window overrun simulation and timeline checks"
              />
            </label>
            <button type="submit" className="drBtnPrimary" disabled={loading || !scopeReady || !topologyPlans.length}>
              Create upgrade plan
            </button>
          </form>

          <h2 className="drPanelHeading">Saved plans</h2>
          {!plans.length ? (
            <p className="drMuted">No upgrade plans in this scope.</p>
          ) : (
            <ul className="drPlanList">
              {plans.map((p) => (
                <li key={p.id} className={`drPlanRow ${selectedPlanId === p.id ? "drPlanRowActive" : ""}`}>
                  <button type="button" className="drPlanLoad" onClick={() => void loadDetail(p.id)}>
                    <span className="drPlanName">{p.name}</span>
                    <span className="drPlanMeta">
                      {p.source_vcf_version} → {p.target_vcf_version} · v{p.version} · {p.status}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
            </>
          )}
        </section>

        <section className="drPanel drPanelEditor" aria-label="Upgrade plan detail">
          {!loaded ? (
            <div className="drEditorEmpty">
              <p className="drMuted">Select a plan or create one. Add steps, then run a simulation.</p>
            </div>
          ) : (
            <div className="upgradeDetail">
              <header className="drDetailHeader" style={{ paddingBottom: "4px", marginBottom: "6px" }}>
                <h3 style={{ margin: "0 0 2px 0", fontSize: "1.1rem" }}>{loaded.name}</h3>
                <p className="drDetailSub" style={{ margin: "0", fontSize: "0.8rem", lineHeight: "1.4" }}>
                  {loaded.description || "No description"} · VCF {loaded.source_vcf_version} → {loaded.target_vcf_version} ·
                  Topology <code>{loaded.topology_plan_id.slice(0, 8)}…</code> · v{loaded.version} · {loaded.status}
                </p>
              </header>

              {/* SIMULATION SECTION - RIGHT BELOW HEADER */}
              <div className="upgradeSim" style={{ marginBottom: "8px", padding: "6px 10px", backgroundColor: "#f0f9ff", borderRadius: "4px", border: "1px solid #bfdbfe" }}>
                <div className="upgradeSimRow" style={{ gap: "10px", margin: 0 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "0.7rem", fontWeight: 600, color: "#52525b" }}>Scenario</span>
                    <select className="drSelect" value={scenario} onChange={(e) => setScenario(e.target.value as UpgradeSimulationScenarioType)} style={{ fontSize: "0.8rem", padding: "4px 6px" }}>
                      {SCENARIOS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  {scenario === "midway-failure" ? (
                    <label style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                      <span style={{ fontSize: "0.7rem", fontWeight: 600, color: "#52525b" }}>Fail at step</span>
                      <input
                        className="drInput"
                        value={failStepExternalId}
                        onChange={(e) => setFailStepExternalId(e.target.value)}
                        placeholder="step-id"
                        style={{ fontSize: "0.8rem", padding: "4px 6px" }}
                      />
                    </label>
                  ) : null}
                  {scenario === "maintenance-window-overrun" ? (
                    <label style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                      <span style={{ fontSize: "0.7rem", fontWeight: 600, color: "#52525b" }}>Window (hrs)</span>
                      <input
                        className="drInput"
                        type="number"
                        min={1}
                        value={mwHours}
                        onChange={(e) => setMwHours(e.target.value)}
                        style={{ fontSize: "0.8rem", padding: "4px 6px" }}
                      />
                    </label>
                  ) : null}
                  <button type="button" className="drBtnPrimary" onClick={() => void runSimulation()} disabled={simLoading || loading} style={{ alignSelf: "flex-end", padding: "5px 10px", fontSize: "0.8rem" }}>
                    {simLoading ? "Running…" : "▶ Run"}
                  </button>
                  {simResult && (
                    <button
                      type="button"
                      className="drBtnSecondary"
                      onClick={() => setFloatingControlsOpen(!floatingControlsOpen)}
                      title="Open floating replay controls"
                      style={{ alignSelf: "flex-end", padding: "5px 8px", fontSize: "0.75rem" }}
                    >
                      {floatingControlsOpen ? "✕ Close" : "🎮 Controls"}
                    </button>
                  )}
                </div>
              </div>

              <div className="upgradeCanvasSection">
                <h4 className="upgradeSubhead">Topology canvas</h4>
                <p className="drMuted upgradeCanvasIntro">
                  After you run a simulation, each step is assigned a color (step 1 = first swatch). Use{" "}
                  <strong>Replay</strong> to walk the canvas from step 1 through the last step (with a configurable pause
                  after each step); use <strong>Forward</strong> / <strong>Back</strong> for single-step navigation. The
                  active step’s target nodes use that step’s color, other nodes are dimmed.{" "}
                  <strong>Overview</strong> shows impact severity on all nodes at once.
                </p>
                
                {/* CANVAS AREA */}
                <UpgradeSimulationCanvas
                  topologyPlanId={loaded.topology_plan_id}
                  upgradeComponents={loaded.components}
                  upgradeSteps={loaded.steps}
                  simResult={simResult}
                  playbackIndex={canvasPlaybackIndex}
                />

                {/* LEGENDS AND REPLAY CONTROLS BELOW CANVAS */}
                {simResult ? (
                  <div className="upgradeCanvasPlaybackTop">
                    <div className="upgradeStepLegend" aria-label="Step colors">
                      {simResult.step_results.map((r, i) => (
                        <span
                          key={`${r.step_id}-leg-${i}`}
                          className={`upgradeStepLegendItem ${canvasPlaybackIndex === i ? "upgradeStepLegendItemActive" : ""}`}
                        >
                          <i
                            className="upgradeStepLegendSwatch"
                            style={{ background: UPGRADE_STEP_PALETTE[i % UPGRADE_STEP_PALETTE.length] }}
                          />
                          <span className="upgradeStepLegendText">
                            {r.sequence_order}. {r.step_name}
                          </span>
                        </span>
                      ))}
                    </div>
                    <div className="upgradeReplayBar">
                      <button
                        type="button"
                        className="drBtnPrimary"
                        disabled={replayPlaying}
                        onClick={() => {
                          setReplayPlaying(true);
                          setCanvasPlaybackIndex(0);
                        }}
                      >
                        Play replay
                      </button>
                      <button
                        type="button"
                        className="drBtnSecondary"
                        disabled={!replayPlaying}
                        onClick={() => setReplayPlaying(false)}
                      >
                        Pause
                      </button>
                      <button
                        type="button"
                        className="drBtnSecondary"
                        onClick={() => {
                          setReplayPlaying(false);
                          setCanvasPlaybackIndex(null);
                        }}
                      >
                        Overview
                      </button>
                      <div className="upgradeReplayStepNav" role="group" aria-label="Step by step">
                        <button
                          type="button"
                          className="drBtnSecondary upgradeReplayStepBtn"
                          disabled={replayStepCount === 0}
                          onClick={stepReplayBack}
                          title="Previous step (from overview: jump to last step; from step 1: overview)"
                        >
                          ← Back
                        </button>
                        <button
                          type="button"
                          className="drBtnSecondary upgradeReplayStepBtn"
                          disabled={
                            replayStepCount === 0 ||
                            (canvasPlaybackIndex !== null && canvasPlaybackIndex >= replayStepCount - 1)
                          }
                          onClick={stepReplayForward}
                          title="Next step (from overview: jump to first step)"
                        >
                          Forward →
                        </button>
                      </div>
                      <label className="upgradeReplayInterval">
                        Show each step (ms)
                        <input
                          type="number"
                          className="drInput"
                          min={400}
                          max={20000}
                          step={100}
                          value={replayMs}
                          onChange={(e) => setReplayMs(Number(e.target.value) || 1800)}
                          disabled={replayPlaying}
                        />
                      </label>
                      <label className="upgradeReplayInterval">
                        Pause after each step (ms)
                        <input
                          type="number"
                          className="drInput"
                          min={0}
                          max={60000}
                          step={100}
                          value={replayPauseMs}
                          onChange={(e) => setReplayPauseMs(Math.max(0, Number(e.target.value) || 0))}
                          disabled={replayPlaying}
                        />
                      </label>
                    </div>
                    <label className="upgradeCanvasPlaybackLabel">
                      Manual step (same colors as legend)
                      <select
                        className="drSelect"
                        value={canvasPlaybackIndex === null ? "" : String(canvasPlaybackIndex)}
                        onChange={(e) => {
                          const v = e.target.value;
                          setReplayPlaying(false);
                          setCanvasPlaybackIndex(v === "" ? null : Number(v));
                        }}
                      >
                        <option value="">Overview (impact highlights only)</option>
                        {simResult.step_results.map((r, i) => (
                          <option key={`${r.step_id}-${i}`} value={i}>
                            {r.sequence_order}. {r.step_name} ({r.predicted_status})
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                ) : null}
              </div>

              <div className="drDetailGrid">
                <div>
                  <h4 className="upgradeSubhead">Components</h4>
                  {!loaded.components.length ? (
                    <p className="drMuted">None yet. Generate upgrade steps to detect all components from the topology.</p>
                  ) : (
                    <table className="upgradeTable">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Type</th>
                          <th>Versions</th>
                          <th>Seq</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loaded.components.map((c) => (
                          <tr key={c.id}>
                            <td>{c.component_name}</td>
                            <td>{c.component_type}</td>
                            <td>
                              {c.current_version} → {c.target_version}
                            </td>
                            <td>{c.sequence_order}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
                <div>
                  <h4 className="upgradeSubhead">Steps</h4>
                  {!loaded.steps.length ? (
                    <p className="drMuted">No steps — simulation requires at least one step.</p>
                  ) : (
                    <table className="upgradeTable">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Step</th>
                          <th>Type</th>
                          <th>Est. min</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loaded.steps.map((s) => (
                          <tr key={s.id}>
                            <td>{s.sequence_order}</td>
                            <td>{s.step_name}</td>
                            <td>{s.step_type}</td>
                            <td>{s.estimated_duration_minutes ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              <div className="upgradeActions">
                <button
                  type="button"
                  className="drBtnSecondary"
                  onClick={() => void handleSeedSteps()}
                  disabled={loading || loaded.steps.length > 0}
                  title={loaded.steps.length > 0 ? "Steps already exist for this plan" : "Generate steps for all components in topology"}
                >
                  Generate upgrade steps
                </button>
              </div>

              <div className="upgradeSim">
                <h4 className="upgradeSubhead">Simulation Results</h4>

                {simResult ? (
                  <div className="upgradeSimOut">
                    <p className="upgradeSimSummary">
                      <strong>Scenario:</strong> {simResult.scenario_type} · <strong>Completed:</strong>{" "}
                      {simResult.summary.completed_step_count}/{simResult.summary.total_step_count} ·{" "}
                      <strong>Critical path:</strong>{" "}
                      {simResult.summary.critical_path_duration_minutes != null
                        ? `${simResult.summary.critical_path_duration_minutes} min`
                        : "—"}
                      {simResult.summary.maintenance_window_overrun_minutes != null ? (
                        <>
                          {" "}
                          · <strong>Window overrun:</strong> {simResult.summary.maintenance_window_overrun_minutes} min
                        </>
                      ) : null}
                    </p>
                    <UpgradeSimulationGraph
                      result={simResult}
                      maintenanceWindowMinutes={maintenanceWindowMinutesFromPlan(loaded)}
                    />
                    <details className="upgradeSimDetails">
                      <summary>Step table (details)</summary>
                      <table className="upgradeTable upgradeTableDense">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Step</th>
                          <th>Status</th>
                          <th>Offset (min)</th>
                          <th>Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {simResult.step_results.map((r) => (
                          <tr key={`${r.step_id}-${r.sequence_order}`}>
                            <td>{r.sequence_order}</td>
                            <td>{r.step_name}</td>
                            <td>
                              <span className={`upgradeStatus upgradeStatus-${r.predicted_status}`}>{r.predicted_status}</span>
                              {r.rollback_required ? " · rollback" : ""}
                            </td>
                            <td>
                              {r.started_offset_minutes ?? "—"} – {r.ended_offset_minutes ?? "—"}
                            </td>
                            <td>{r.blocking_reason ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    </details>
                    {simResult.blockers.length > 0 ? (
                      <>
                        <h5 className="upgradeSimH5">Blockers</h5>
                        <ul className="drMiniList">
                          {simResult.blockers.map((b, i) => (
                            <li key={`${b.code}-${i}`}>
                              <strong>{b.code}</strong> ({b.severity}): {b.summary}
                              {b.remediation ? <span className="drMuted"> — {b.remediation}</span> : null}
                            </li>
                          ))}
                        </ul>
                      </>
                    ) : null}
                    {simResult.recommended_actions.length > 0 ? (
                      <>
                        <h5 className="upgradeSimH5">Recommended actions</h5>
                        <ul className="drMiniList">
                          {simResult.recommended_actions.map((a, i) => (
                            <li key={i}>{a}</li>
                          ))}
                        </ul>
                      </>
                    ) : null}
                  </div>
                ) : (
                  <p className="drMuted" style={{ padding: "12px", backgroundColor: "#f9fafb", borderRadius: "6px" }}>
                    No simulation results yet. Configure scenario above and click "Run simulation" to see results here.
                  </p>
                )}
              </div>

              {/* FLOATING REPLAY CONTROLS */}
              {floatingControlsOpen && simResult && (
                <div className="floatingControlsPanel">
                  <div className="floatingControlsHeader">
                    <h4 style={{ margin: 0, fontSize: "0.85rem", fontWeight: 600 }}>🎮 Replay Controls</h4>
                    <button
                      type="button"
                      className="drBtnSecondary"
                      onClick={() => setFloatingControlsOpen(false)}
                      style={{ padding: "2px 6px", fontSize: "0.7rem", minWidth: "auto" }}
                    >
                      ✕
                    </button>
                  </div>
                  <div className="floatingControlsContent">
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "8px" }}>
                      <button
                        type="button"
                        className="drBtnPrimary"
                        disabled={replayPlaying}
                        onClick={() => {
                          setReplayPlaying(true);
                          setCanvasPlaybackIndex(0);
                        }}
                        style={{ padding: "4px 8px", fontSize: "0.75rem", flex: "1 1 auto" }}
                      >
                        ⏯️ Play
                      </button>
                      <button
                        type="button"
                        className="drBtnSecondary"
                        disabled={!replayPlaying}
                        onClick={() => setReplayPlaying(false)}
                        style={{ padding: "4px 8px", fontSize: "0.75rem", flex: "1 1 auto" }}
                      >
                        ⏸️ Pause
                      </button>
                      <button
                        type="button"
                        className="drBtnSecondary"
                        onClick={() => {
                          setReplayPlaying(false);
                          setCanvasPlaybackIndex(null);
                        }}
                        style={{ padding: "4px 8px", fontSize: "0.75rem", flex: "1 1 auto" }}
                      >
                        👁️ Overview
                      </button>
                    </div>
                    <div style={{ display: "flex", gap: "4px", marginBottom: "8px" }}>
                      <button
                        type="button"
                        className="drBtnSecondary"
                        disabled={replayStepCount === 0}
                        onClick={stepReplayBack}
                        style={{ padding: "4px 8px", fontSize: "0.75rem", flex: 1 }}
                      >
                        ← Back
                      </button>
                      <button
                        type="button"
                        className="drBtnSecondary"
                        disabled={
                          replayStepCount === 0 ||
                          (canvasPlaybackIndex !== null && canvasPlaybackIndex >= replayStepCount - 1)
                        }
                        onClick={stepReplayForward}
                        style={{ padding: "4px 8px", fontSize: "0.75rem", flex: 1 }}
                      >
                        Forward →
                      </button>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.75rem" }}>
                      <label style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span style={{ fontWeight: 500, color: "#52525b" }}>Step duration (ms)</span>
                        <input
                          type="number"
                          className="drInput"
                          min={400}
                          max={20000}
                          step={100}
                          value={replayMs}
                          onChange={(e) => setReplayMs(Number(e.target.value) || 1800)}
                          disabled={replayPlaying}
                          style={{ padding: "4px 6px", fontSize: "0.75rem" }}
                        />
                      </label>
                      <label style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span style={{ fontWeight: 500, color: "#52525b" }}>Pause after (ms)</span>
                        <input
                          type="number"
                          className="drInput"
                          min={0}
                          max={60000}
                          step={100}
                          value={replayPauseMs}
                          onChange={(e) => setReplayPauseMs(Math.max(0, Number(e.target.value) || 0))}
                          disabled={replayPlaying}
                          style={{ padding: "4px 6px", fontSize: "0.75rem" }}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
