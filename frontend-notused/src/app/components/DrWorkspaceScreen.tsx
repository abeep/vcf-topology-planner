"use client";

import "../workspace.css";
import { DRPlanEditorPanel } from "./DRPlanEditorPanel";
import { TopologyCanvasPanel } from "./TopologyCanvasPanel";
import { useWorkspaceScope } from "./WorkspaceProvider";
import { WorkspaceScopePanel } from "./WorkspaceScopePanel";
import { WorkspaceShell } from "./WorkspaceShell";
import { useDrWorkspace } from "../hooks/useDrWorkspace";
import { useTopologyValidation } from "../hooks/useTopologyValidation";

export function DrWorkspaceScreen() {
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";
  const scope = useWorkspaceScope();
  const dr = useDrWorkspace(apiBaseUrl, scope.context, scope.selectedTopology, scope.sites);
  const validation = useTopologyValidation(apiBaseUrl, scope.selectedTopologyId);

  return (
    <WorkspaceShell
      current="dr"
      eyebrow="DR Workspace"
      title="Author recovery plans against persisted topology graphs."
      lede="Select a scoped topology, inspect its graph, and manage disaster recovery groups and steps for that plan."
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

      <DRPlanEditorPanel
        selectedTopology={scope.selectedTopology}
        drPlans={dr.drPlans}
        selectedDrPlanId={dr.selectedDrPlanId}
        selectedDrPlanDetail={dr.selectedDrPlanDetail}
        drLoading={dr.drLoading}
        drSaving={dr.drSaving}
        drPlanError={dr.drPlanError}
        drPlanSuccess={dr.drPlanSuccess}
        drPlanForm={dr.drPlanForm}
        availableSites={scope.availableSites}
        onRefresh={() => {
          if (scope.selectedTopology) {
            void dr.loadDrPlans(scope.selectedTopology.id);
          }
        }}
        onSelectDrPlanId={dr.setSelectedDrPlanId}
        onSubmit={(event) => {
          event.preventDefault();
          void dr.createDrPlan();
        }}
        onFieldChange={dr.updateDrPlanField}
      />
    </WorkspaceShell>
  );
}
