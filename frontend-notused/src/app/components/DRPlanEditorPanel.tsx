"use client";

import { ChangeEvent, FormEvent } from "react";

import type { DRPlan, DRPlanDetail, DRPlanForm, PersistedTopology, Site } from "../types";

export function DRPlanEditorPanel({
  selectedTopology,
  drPlans,
  selectedDrPlanId,
  selectedDrPlanDetail,
  drLoading,
  drSaving,
  drPlanError,
  drPlanSuccess,
  drPlanForm,
  availableSites,
  onRefresh,
  onSelectDrPlanId,
  onSubmit,
  onFieldChange,
}: {
  selectedTopology: PersistedTopology | null;
  drPlans: DRPlan[];
  selectedDrPlanId: string;
  selectedDrPlanDetail: DRPlanDetail | null;
  drLoading: boolean;
  drSaving: boolean;
  drPlanError: string | null;
  drPlanSuccess: string | null;
  drPlanForm: DRPlanForm;
  availableSites: Site[];
  onRefresh: () => void;
  onSelectDrPlanId: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onFieldChange: (key: keyof DRPlanForm) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
}) {
  return (
    <section className="panel canvasPanel">
      <div className="formHeader">
        <div>
          <h2>DR Plan Editor</h2>
          <p>Load and create DR plans scoped to the selected topology plan.</p>
        </div>
        <div className={`status ${selectedTopology ? "ok" : "warn"}`}>
          {selectedTopology ? `${drPlans.length} DR plan${drPlans.length === 1 ? "" : "s"} in scope` : "Select topology first"}
        </div>
      </div>

      {selectedTopology ? (
        <div className="drGrid">
          <div className="callout">
            <div className="selectionHeader">
              <h3>Saved DR Plans</h3>
              <button type="button" className="tertiaryButton" disabled={drLoading} onClick={onRefresh}>
                {drLoading ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            <div className="field compactField">
              <label htmlFor="savedDrPlan">Selected DR Plan</label>
              <select
                id="savedDrPlan"
                value={selectedDrPlanId}
                onChange={(event) => {
                  onSelectDrPlanId(event.target.value);
                }}
                disabled={drPlans.length === 0}
              >
                <option value="">Select DR plan</option>
                {drPlans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} · v{plan.version} · {plan.status}
                  </option>
                ))}
              </select>
            </div>

            {drPlanError ? (
              <div className="callout warnBox">
                <h3>DR Plan Error</h3>
                <p>{drPlanError}</p>
              </div>
            ) : null}

            {drPlanSuccess ? (
              <div className="callout okBox">
                <h3>DR Plan Saved</h3>
                <p>{drPlanSuccess}</p>
              </div>
            ) : null}

            {selectedDrPlanDetail ? (
              <>
                <div className="drMeta">
                  <span>Status: {selectedDrPlanDetail.status}</span>
                  <span>RPO: {selectedDrPlanDetail.rpo_target_minutes ?? "-"} min</span>
                  <span>RTO: {selectedDrPlanDetail.rto_target_minutes ?? "-"} min</span>
                  <span>Failback: {selectedDrPlanDetail.failback_mode ?? "-"}</span>
                </div>

                <div className="callout">
                  <h3>Protection Groups</h3>
                  {selectedDrPlanDetail.groups.length > 0 ? (
                    <div className="issueList">
                      {selectedDrPlanDetail.groups.map((group) => (
                        <article className="issueCard" key={group.id}>
                          <div className="issueHeader">
                            <span className="issueSeverity">{group.group_type}</span>
                            <strong>
                              {group.sequence_order}. {group.name}
                            </strong>
                          </div>
                          <p>{group.protected_node_ids.length} protected node(s)</p>
                          <p>{group.protected_node_ids.join(", ") || "No protected nodes"}</p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>No DR groups found for this plan.</p>
                  )}
                </div>

                <div className="callout">
                  <h3>Recovery Steps</h3>
                  {selectedDrPlanDetail.steps.length > 0 ? (
                    <div className="issueList">
                      {selectedDrPlanDetail.steps.map((step) => (
                        <article className="issueCard" key={step.id}>
                          <div className="issueHeader">
                            <span className="issueSeverity">{step.step_type}</span>
                            <strong>
                              {step.sequence_order}. {step.stage_name}
                            </strong>
                          </div>
                          <p>{step.action}</p>
                          <p>Targets: {step.target_node_ids.join(", ") || "None"}</p>
                          <p>
                            Duration: {step.estimated_duration_minutes ?? "-"} min · Approval:{" "}
                            {step.manual_approval_required ? "required" : "not required"}
                          </p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>No DR steps found for this plan.</p>
                  )}
                </div>
              </>
            ) : (
              <p>Select a DR plan to inspect its groups and steps.</p>
            )}
          </div>

          <form className="callout" onSubmit={onSubmit}>
            <h3>Create DR Plan</h3>

            <div className="field">
              <label htmlFor="drPlanName">Plan Name</label>
              <input id="drPlanName" type="text" value={drPlanForm.name} onChange={onFieldChange("name")} />
            </div>

            <div className="field">
              <label htmlFor="drPlanDescription">Description</label>
              <textarea
                id="drPlanDescription"
                rows={3}
                value={drPlanForm.description}
                onChange={onFieldChange("description")}
              />
            </div>

            <div className="selectionGrid">
              <div className="field compactField">
                <label htmlFor="drSourceSite">Source Site</label>
                <select id="drSourceSite" value={drPlanForm.sourceSiteId} onChange={onFieldChange("sourceSiteId")}>
                  <option value="">Select source site</option>
                  {availableSites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field compactField">
                <label htmlFor="drTargetSite">Target Site</label>
                <select id="drTargetSite" value={drPlanForm.targetSiteId} onChange={onFieldChange("targetSiteId")}>
                  <option value="">Select target site</option>
                  {availableSites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="selectionGrid">
              <div className="field compactField">
                <label htmlFor="drRpo">RPO Target (minutes)</label>
                <input
                  id="drRpo"
                  type="number"
                  min={1}
                  value={drPlanForm.rpoTargetMinutes}
                  onChange={onFieldChange("rpoTargetMinutes")}
                />
              </div>

              <div className="field compactField">
                <label htmlFor="drRto">RTO Target (minutes)</label>
                <input
                  id="drRto"
                  type="number"
                  min={1}
                  value={drPlanForm.rtoTargetMinutes}
                  onChange={onFieldChange("rtoTargetMinutes")}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="drFailbackMode">Failback Mode</label>
              <select id="drFailbackMode" value={drPlanForm.failbackMode} onChange={onFieldChange("failbackMode")}>
                <option value="planned">Planned</option>
                <option value="manual">Manual</option>
                <option value="automatic">Automatic</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="drNotes">Notes</label>
              <textarea id="drNotes" rows={3} value={drPlanForm.notes} onChange={onFieldChange("notes")} />
            </div>

            <div className="actions">
              <button type="submit" disabled={drSaving}>
                {drSaving ? "Creating DR Plan..." : "Create DR Plan"}
              </button>
              <p>Uses `GET /api/v1/dr-plans` for scoped loading and `POST /api/v1/dr-plans` for plan creation.</p>
            </div>
          </form>
        </div>
      ) : (
        <div className="callout">
          <h3>DR Editor Empty</h3>
          <p>Select a persisted topology first. DR plans are always scoped to a saved topology plan.</p>
        </div>
      )}
    </section>
  );
}
