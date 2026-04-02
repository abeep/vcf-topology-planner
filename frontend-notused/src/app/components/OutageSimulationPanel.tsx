"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { apiPost } from "../lib/api";
import type {
  DRPlan,
  OwnershipContext,
  PersistedTopology,
  SimulationResponse,
  SimulationRuleCategory,
  SimulationScenarioType,
} from "../types";

type OutageSimulationForm = {
  scenarioType: SimulationScenarioType;
  targetNodeId: string;
  includeDependency: boolean;
  includeDrMapping: boolean;
  includeCapacityPolicy: boolean;
  includeOwnershipPolicy: boolean;
};

const initialForm: OutageSimulationForm = {
  scenarioType: "datacenter-outage",
  targetNodeId: "",
  includeDependency: true,
  includeDrMapping: true,
  includeCapacityPolicy: true,
  includeOwnershipPolicy: true,
};

export function OutageSimulationPanel({
  apiBaseUrl,
  context,
  selectedTopology,
  drPlans,
  selectedDrPlanId,
  setSelectedDrPlanId,
}: {
  apiBaseUrl: string;
  context: OwnershipContext;
  selectedTopology: PersistedTopology | null;
  drPlans: DRPlan[];
  selectedDrPlanId: string;
  setSelectedDrPlanId: (value: string) => void;
}) {
  const [form, setForm] = useState<OutageSimulationForm>(initialForm);
  const [simulationLoading, setSimulationLoading] = useState(false);
  const [simulationError, setSimulationError] = useState<string | null>(null);
  const [simulationResult, setSimulationResult] = useState<SimulationResponse | null>(null);

  useEffect(() => {
    if (!selectedTopology) {
      setForm(initialForm);
      setSimulationResult(null);
      setSimulationError(null);
      return;
    }

    setForm((current) => ({
      ...current,
      targetNodeId:
        current.targetNodeId ||
        selectedTopology.nodes.find((node) => node.type === "datacenter")?.external_id ||
        selectedTopology.nodes[0]?.external_id ||
        "",
    }));
    setSimulationResult(null);
    setSimulationError(null);
  }, [selectedTopology]);

  function updateField(
    key: keyof OutageSimulationForm,
  ) {
    return (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const target = event.target;
      const value =
        target instanceof HTMLInputElement && target.type === "checkbox"
          ? target.checked
          : target.value;
      setForm((current) => ({
        ...current,
        [key]: value,
      }));
    };
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTopology) {
      setSimulationError("Select a topology before running an outage simulation.");
      return;
    }

    const ruleCategories: SimulationRuleCategory[] = ["failure-propagation"];
    if (form.includeDependency) {
      ruleCategories.push("dependency");
    }
    if (form.includeDrMapping) {
      ruleCategories.push("dr-mapping");
    }
    if (form.includeCapacityPolicy) {
      ruleCategories.push("capacity-policy");
    }
    if (form.includeOwnershipPolicy) {
      ruleCategories.push("ownership-policy");
    }

    setSimulationLoading(true);
    setSimulationError(null);

    try {
      const data = await apiPost<SimulationResponse>(`${apiBaseUrl}/simulation-preview`, {
          scope: {
            customer_id: context.customerId,
            site_id: context.siteId,
            tenant_id: context.tenantId,
            topology_plan_id: selectedTopology.id,
          },
          scenario_type: form.scenarioType,
          target_node_ids: form.targetNodeId ? [form.targetNodeId] : [],
          dr_plan_id: selectedDrPlanId || null,
          rule_categories: ruleCategories,
          assumptions: {},
      });
      setSimulationResult(data);
    } catch (error) {
      setSimulationResult(null);
      setSimulationError(error instanceof Error ? error.message : "Unable to run outage simulation.");
    } finally {
      setSimulationLoading(false);
    }
  }

  return (
    <section className="panel canvasPanel">
      <div className="formHeader">
        <div>
          <h2>Outage Simulation</h2>
          <p>Run the persisted outage rule evaluator for the selected topology and optional DR plan.</p>
        </div>
        <div className={`status ${selectedTopology ? "ok" : "warn"}`}>
          {selectedTopology ? (simulationResult ? `${simulationResult.summary.impacted_object_count} impacted` : "Ready") : "Select topology first"}
        </div>
      </div>

      {selectedTopology ? (
        <div className="drGrid">
          <form className="callout" onSubmit={onSubmit}>
            <h3>Simulation Inputs</h3>

            <div className="selectionGrid">
              <div className="field compactField">
                <label htmlFor="simulationScenario">Scenario</label>
                <select id="simulationScenario" value={form.scenarioType} onChange={updateField("scenarioType")}>
                  <option value="datacenter-outage">Datacenter Outage</option>
                  <option value="site-outage">Site Outage</option>
                  <option value="cluster-outage">Cluster Outage</option>
                  <option value="host-outage">Host Outage</option>
                  <option value="vcenter-outage">vCenter Outage</option>
                  <option value="sddc-manager-outage">SDDC Manager Outage</option>
                  <option value="nsx-manager-outage">NSX Manager Outage</option>
                  <option value="nsx-edge-outage">NSX Edge Outage</option>
                  <option value="planned-maintenance-mode">Planned Maintenance Mode</option>
                </select>
              </div>

              <div className="field compactField">
                <label htmlFor="simulationTarget">Target Node</label>
                <select id="simulationTarget" value={form.targetNodeId} onChange={updateField("targetNodeId")}>
                  <option value="">Auto-select target</option>
                  {selectedTopology.nodes.map((node) => (
                    <option key={node.id} value={node.external_id}>
                      {node.name} · {node.type}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field compactField">
              <label htmlFor="simulationDrPlan">Recovery Plan</label>
              <select
                id="simulationDrPlan"
                value={selectedDrPlanId}
                onChange={(event) => {
                  setSelectedDrPlanId(event.target.value);
                }}
              >
                <option value="">No DR plan</option>
                {drPlans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="simulationChecks">
              <label className="checkRow">
                <input type="checkbox" checked={form.includeDependency} onChange={updateField("includeDependency")} />
                <span>Dependency propagation</span>
              </label>
              <label className="checkRow">
                <input type="checkbox" checked={form.includeDrMapping} onChange={updateField("includeDrMapping")} />
                <span>DR mapping evaluation</span>
              </label>
              <label className="checkRow">
                <input type="checkbox" checked={form.includeCapacityPolicy} onChange={updateField("includeCapacityPolicy")} />
                <span>Capacity policy checks</span>
              </label>
              <label className="checkRow">
                <input type="checkbox" checked={form.includeOwnershipPolicy} onChange={updateField("includeOwnershipPolicy")} />
                <span>Ownership scope checks</span>
              </label>
            </div>

            <div className="actions">
              <button type="submit" disabled={simulationLoading}>
                {simulationLoading ? "Running Simulation..." : "Run Outage Simulation"}
              </button>
              <p>Uses `POST /api/v1/simulation-preview` with the selected topology and DR plan context.</p>
            </div>
          </form>

          <div className="callout">
            <h3>Simulation Results</h3>
            {simulationError ? (
              <div className="callout warnBox">
                <h3>Simulation Error</h3>
                <p>{simulationError}</p>
              </div>
            ) : simulationResult ? (
              <>
                <div className="validationSummary">
                  <div className="validationStat">
                    <strong>{simulationResult.summary.impacted_object_count}</strong>
                    <span>Impacted</span>
                  </div>
                  <div className="validationStat">
                    <strong>{simulationResult.summary.recovered_object_count}</strong>
                    <span>Recovered</span>
                  </div>
                  <div className="validationStat">
                    <strong>{simulationResult.summary.blocked_object_count}</strong>
                    <span>Blocked</span>
                  </div>
                </div>

                <div className="drMeta">
                  <span>RTO: {simulationResult.summary.estimated_rto_compliance}</span>
                  <span>RPO: {simulationResult.summary.estimated_rpo_compliance}</span>
                  <span>Critical Path: {simulationResult.summary.critical_path_duration_minutes ?? "-"} min</span>
                </div>

                <div className="callout">
                  <h3>Blockers</h3>
                  {simulationResult.blockers.length > 0 ? (
                    <div className="issueList">
                      {simulationResult.blockers.map((blocker) => (
                        <article className={`issueCard issue-${blocker.severity}`} key={`${blocker.code}-${blocker.summary}`}>
                          <div className="issueHeader">
                            <span className="issueSeverity">{blocker.severity}</span>
                            <strong>{blocker.code}</strong>
                          </div>
                          <p>{blocker.summary}</p>
                          {blocker.blocking_node_ids.length > 0 ? <p>Nodes: {blocker.blocking_node_ids.join(", ")}</p> : null}
                          {blocker.remediation ? <p>Remediation: {blocker.remediation}</p> : null}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>No blockers were reported for this simulation.</p>
                  )}
                </div>

                <div className="callout">
                  <h3>Timeline</h3>
                  <div className="issueList">
                    {simulationResult.timeline.map((step) => (
                      <article className="issueCard" key={`${step.sequence_order}-${step.stage_name}`}>
                        <div className="issueHeader">
                          <span className="issueSeverity">{step.status}</span>
                          <strong>
                            {step.sequence_order}. {step.stage_name}
                          </strong>
                        </div>
                        <p>{step.action}</p>
                        <p>Nodes: {step.node_ids.join(", ") || "None"}</p>
                        <p>Duration: {step.duration_minutes ?? "-"} min</p>
                      </article>
                    ))}
                  </div>
                </div>

                <div className="callout">
                  <h3>Impacts</h3>
                  <div className="issueList">
                    {simulationResult.impacts.map((impact) => (
                      <article className={`issueCard issue-${impact.severity}`} key={`${impact.node_id}-${impact.impact_type}`}>
                        <div className="issueHeader">
                          <span className="issueSeverity">{impact.impact_type}</span>
                          <strong>{impact.node_id}</strong>
                        </div>
                        <p>{impact.details}</p>
                        <p>Duration: {impact.estimated_duration_minutes ?? "-"} min</p>
                      </article>
                    ))}
                  </div>
                </div>

                <div className="callout">
                  <h3>Recommended Actions</h3>
                  <ul>
                    {simulationResult.recommended_actions.map((action) => (
                      <li key={action}>{action}</li>
                    ))}
                  </ul>
                </div>
              </>
            ) : (
              <p>Run a simulation to inspect blockers, impacts, and the recovery timeline.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="callout">
          <h3>Simulation Empty</h3>
          <p>Select a persisted topology first. Simulations are always scoped to a saved topology plan.</p>
        </div>
      )}
    </section>
  );
}
