import { apiFetch } from "./client";

export type UpgradeSimulationScenarioType =
  | "standard-upgrade"
  | "missing-prerequisite"
  | "midway-failure"
  | "unsupported-version-jump"
  | "maintenance-window-overrun";

export type SimulationScope = {
  customer_id?: string | null;
  site_id?: string | null;
  tenant_id?: string | null;
  topology_plan_id?: string | null;
};

export type UpgradeSimulationRequest = {
  scope: SimulationScope;
  scenario_type: UpgradeSimulationScenarioType;
  upgrade_plan_id?: string | null;
  target_component_ids?: string[];
  rule_categories?: string[];
  assumptions?: Record<string, string | number | boolean>;
};

export type UpgradeSimulationStepResult = {
  step_id: string;
  sequence_order: number;
  step_name: string;
  predicted_status: string;
  estimated_duration_minutes: number | null;
  started_offset_minutes: number | null;
  ended_offset_minutes: number | null;
  blocking_reason: string | null;
  rollback_required: boolean;
};

export type UpgradeSimulationSummary = {
  total_step_count: number;
  completed_step_count: number;
  blocked_step_count: number;
  rollback_event_count: number;
  critical_path_duration_minutes: number | null;
  maintenance_window_overrun_minutes: number | null;
};

export type SimulationBlocker = {
  code: string;
  severity: string;
  summary: string;
  blocking_node_ids: string[];
  remediation: string | null;
};

export type SimulationImpact = {
  node_id: string;
  impact_type: string;
  severity: string;
  details: string;
  estimated_duration_minutes: number | null;
};

export type UpgradeSimulationResponse = {
  scope: SimulationScope;
  scenario_type: UpgradeSimulationScenarioType;
  rule_categories: string[];
  summary: UpgradeSimulationSummary;
  step_results: UpgradeSimulationStepResult[];
  impacts: SimulationImpact[];
  blockers: SimulationBlocker[];
  recommended_actions: string[];
};

export function postUpgradeSimulationPreview(payload: UpgradeSimulationRequest): Promise<UpgradeSimulationResponse> {
  return apiFetch<UpgradeSimulationResponse>("/upgrade-simulation-preview", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
