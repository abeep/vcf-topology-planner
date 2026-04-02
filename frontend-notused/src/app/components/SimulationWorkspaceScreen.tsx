"use client";

import "../workspace.css";
import { OutageSimulationPanel } from "./OutageSimulationPanel";
import { TopologyCanvasPanel } from "./TopologyCanvasPanel";
import { useWorkspaceScope } from "./WorkspaceProvider";
import { WorkspaceScopePanel } from "./WorkspaceScopePanel";
import { WorkspaceShell } from "./WorkspaceShell";
import { useDrWorkspace } from "../hooks/useDrWorkspace";
import { useTopologyValidation } from "../hooks/useTopologyValidation";

export function SimulationWorkspaceScreen() {
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";
  const scope = useWorkspaceScope();
  const dr = useDrWorkspace(apiBaseUrl, scope.context, scope.selectedTopology, scope.sites);
  const validation = useTopologyValidation(apiBaseUrl, scope.selectedTopologyId);

  return (
    <WorkspaceShell
      current="simulation"
      eyebrow="Simulation Workspace"
      title="Run outage previews against the saved topology and DR plan state."
      lede="Use the scoped topology as the simulation source, attach DR context where needed, and inspect blockers, impacts, and recovery timelines."
    >
      <WorkspaceScopePanel />

      <TopologyCanvasPanel
        selectedTopology={scope.selectedTopology}
        canvasColumns={scope.canvasColumns}
        validating={validation.validating}
        validationError={validation.validationError}
        validationRun={validation.validationRun}
        onValidate={(planId) => {
          void validation.runTopologyValidation(planId);
        }}
      />

      <OutageSimulationPanel
        apiBaseUrl={apiBaseUrl}
        context={scope.context}
        selectedTopology={scope.selectedTopology}
        drPlans={dr.drPlans}
        selectedDrPlanId={dr.selectedDrPlanId}
        setSelectedDrPlanId={dr.setSelectedDrPlanId}
      />
    </WorkspaceShell>
  );
}
