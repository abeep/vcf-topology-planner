"use client";

import { ChangeEvent, FormEvent } from "react";

import type { PersistedTopology, UpgradePlan, UpgradePlanDetail, UpgradePlanForm } from "../types";

export function UpgradePlanEditorPanel({
  selectedTopology,
  upgradePlans,
  selectedUpgradePlanId,
  selectedUpgradePlanDetail,
  upgradeLoading,
  upgradeSaving,
  upgradePlanError,
  upgradePlanSuccess,
  upgradePlanForm,
  onRefresh,
  onSelectUpgradePlanId,
  onSubmit,
  onFieldChange,
}: {
  selectedTopology: PersistedTopology | null;
  upgradePlans: UpgradePlan[];
  selectedUpgradePlanId: string;
  selectedUpgradePlanDetail: UpgradePlanDetail | null;
  upgradeLoading: boolean;
  upgradeSaving: boolean;
  upgradePlanError: string | null;
  upgradePlanSuccess: string | null;
  upgradePlanForm: UpgradePlanForm;
  onRefresh: () => void;
  onSelectUpgradePlanId: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onFieldChange: (key: keyof UpgradePlanForm) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
}) {
  return (
    <section className="panel canvasPanel">
      <div className="formHeader">
        <div>
          <h2>Upgrade Plan Editor</h2>
          <p>Load and create upgrade plans scoped to the selected topology plan.</p>
        </div>
        <div className={`status ${selectedTopology ? "ok" : "warn"}`}>
          {selectedTopology
            ? `${upgradePlans.length} upgrade plan${upgradePlans.length === 1 ? "" : "s"} in scope`
            : "Select topology first"}
        </div>
      </div>

      {selectedTopology ? (
        <div className="drGrid">
          <div className="callout">
            <div className="selectionHeader">
              <h3>Saved Upgrade Plans</h3>
              <button type="button" className="tertiaryButton" disabled={upgradeLoading} onClick={onRefresh}>
                {upgradeLoading ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            <div className="field compactField">
              <label htmlFor="savedUpgradePlan">Selected Upgrade Plan</label>
              <select
                id="savedUpgradePlan"
                value={selectedUpgradePlanId}
                onChange={(event) => {
                  onSelectUpgradePlanId(event.target.value);
                }}
                disabled={upgradePlans.length === 0}
              >
                <option value="">Select upgrade plan</option>
                {upgradePlans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} · v{plan.version} · {plan.status}
                  </option>
                ))}
              </select>
            </div>

            {upgradePlanError ? (
              <div className="callout warnBox">
                <h3>Upgrade Plan Error</h3>
                <p>{upgradePlanError}</p>
              </div>
            ) : null}

            {upgradePlanSuccess ? (
              <div className="callout okBox">
                <h3>Upgrade Plan Saved</h3>
                <p>{upgradePlanSuccess}</p>
              </div>
            ) : null}

            {selectedUpgradePlanDetail ? (
              <>
                <div className="drMeta">
                  <span>Status: {selectedUpgradePlanDetail.status}</span>
                  <span>
                    VCF: {selectedUpgradePlanDetail.source_vcf_version} → {selectedUpgradePlanDetail.target_vcf_version}
                  </span>
                  <span>Window: {String(selectedUpgradePlanDetail.maintenance_window.duration_hours ?? "-")} h</span>
                </div>

                <div className="callout">
                  <h3>Upgrade Components</h3>
                  {selectedUpgradePlanDetail.components.length > 0 ? (
                    <div className="issueList">
                      {selectedUpgradePlanDetail.components.map((component) => (
                        <article className="issueCard" key={component.id}>
                          <div className="issueHeader">
                            <span className="issueSeverity">{component.component_type}</span>
                            <strong>
                              {component.sequence_order}. {component.component_name}
                            </strong>
                          </div>
                          <p>
                            {component.current_version} → {component.target_version}
                          </p>
                          <p>
                            Node: {component.topology_node_external_id ?? "None"} · Group: {component.upgrade_group ?? "-"}
                          </p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>No upgrade components found for this plan.</p>
                  )}
                </div>

                <div className="callout">
                  <h3>Execution Steps</h3>
                  {selectedUpgradePlanDetail.steps.length > 0 ? (
                    <div className="issueList">
                      {selectedUpgradePlanDetail.steps.map((step) => (
                        <article className="issueCard" key={step.id}>
                          <div className="issueHeader">
                            <span className="issueSeverity">{step.step_type}</span>
                            <strong>
                              {step.sequence_order}. {step.step_name}
                            </strong>
                          </div>
                          <p>{step.instructions}</p>
                          <p>Targets: {step.target_node_ids.join(", ") || "None"}</p>
                          <p>Prerequisites: {step.prerequisite_step_ids.join(", ") || "None"}</p>
                          <p>
                            Duration: {step.estimated_duration_minutes ?? "-"} min · Approval:{" "}
                            {step.manual_approval_required ? "required" : "not required"}
                          </p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>No upgrade steps found for this plan.</p>
                  )}
                </div>
              </>
            ) : (
              <p>Select an upgrade plan to inspect its components and steps.</p>
            )}
          </div>

          <form className="callout" onSubmit={onSubmit}>
            <h3>Create Upgrade Plan</h3>

            <div className="field">
              <label htmlFor="upgradePlanName">Plan Name</label>
              <input id="upgradePlanName" type="text" value={upgradePlanForm.name} onChange={onFieldChange("name")} />
            </div>

            <div className="field">
              <label htmlFor="upgradePlanDescription">Description</label>
              <textarea
                id="upgradePlanDescription"
                rows={3}
                value={upgradePlanForm.description}
                onChange={onFieldChange("description")}
              />
            </div>

            <div className="selectionGrid">
              <div className="field compactField">
                <label htmlFor="sourceVcfVersion">Source VCF Version</label>
                <input
                  id="sourceVcfVersion"
                  type="text"
                  value={upgradePlanForm.sourceVcfVersion}
                  onChange={onFieldChange("sourceVcfVersion")}
                />
              </div>

              <div className="field compactField">
                <label htmlFor="targetVcfVersion">Target VCF Version</label>
                <input
                  id="targetVcfVersion"
                  type="text"
                  value={upgradePlanForm.targetVcfVersion}
                  onChange={onFieldChange("targetVcfVersion")}
                />
              </div>
            </div>

            <div className="selectionGrid">
              <div className="field compactField">
                <label htmlFor="maintenanceWindowStart">Window Start</label>
                <input
                  id="maintenanceWindowStart"
                  type="text"
                  value={upgradePlanForm.maintenanceWindowStart}
                  onChange={onFieldChange("maintenanceWindowStart")}
                />
              </div>

              <div className="field compactField">
                <label htmlFor="maintenanceWindowHours">Window Hours</label>
                <input
                  id="maintenanceWindowHours"
                  type="number"
                  min={1}
                  value={upgradePlanForm.maintenanceWindowHours}
                  onChange={onFieldChange("maintenanceWindowHours")}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="upgradeNotes">Notes</label>
              <textarea id="upgradeNotes" rows={3} value={upgradePlanForm.notes} onChange={onFieldChange("notes")} />
            </div>

            <div className="actions">
              <button type="submit" disabled={upgradeSaving}>
                {upgradeSaving ? "Creating Upgrade Plan..." : "Create Upgrade Plan"}
              </button>
              <p>
                Uses `GET /api/v1/upgrade-plans` for scoped loading and `POST /api/v1/upgrade-plans` for plan creation.
              </p>
            </div>
          </form>
        </div>
      ) : (
        <div className="callout">
          <h3>Upgrade Editor Empty</h3>
          <p>Select a persisted topology first. Upgrade plans are always scoped to a saved topology plan.</p>
        </div>
      )}
    </section>
  );
}
