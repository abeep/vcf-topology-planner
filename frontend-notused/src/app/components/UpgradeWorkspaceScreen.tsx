"use client";

import "../workspace.css";
import { TopologyCanvasPanel } from "./TopologyCanvasPanel";
import { UpgradePlanEditorPanel } from "./UpgradePlanEditorPanel";
import { useWorkspaceScope } from "./WorkspaceProvider";
import { WorkspaceScopePanel } from "./WorkspaceScopePanel";
import { WorkspaceShell } from "./WorkspaceShell";
import { useTopologyValidation } from "../hooks/useTopologyValidation";
import { useUpgradeWorkspace } from "../hooks/useUpgradeWorkspace";

export function UpgradeWorkspaceScreen() {
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";
  const scope = useWorkspaceScope();
  const upgrade = useUpgradeWorkspace(apiBaseUrl, scope.context, scope.selectedTopology);
  const validation = useTopologyValidation(apiBaseUrl, scope.selectedTopologyId);

  return (
    <WorkspaceShell
      current="upgrade"
      eyebrow="Upgrade Workspace"
      title="Plan version-by-version VCF stack upgrades."
      lede="Use the selected topology as the source of truth for upgrade components, maintenance windows, and execution sequencing."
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

      <UpgradePlanEditorPanel
        selectedTopology={scope.selectedTopology}
        upgradePlans={upgrade.upgradePlans}
        selectedUpgradePlanId={upgrade.selectedUpgradePlanId}
        selectedUpgradePlanDetail={upgrade.selectedUpgradePlanDetail}
        upgradeLoading={upgrade.upgradeLoading}
        upgradeSaving={upgrade.upgradeSaving}
        upgradePlanError={upgrade.upgradePlanError}
        upgradePlanSuccess={upgrade.upgradePlanSuccess}
        upgradePlanForm={upgrade.upgradePlanForm}
        onRefresh={() => {
          if (scope.selectedTopology) {
            void upgrade.loadUpgradePlans(scope.selectedTopology.id);
          }
        }}
        onSelectUpgradePlanId={upgrade.setSelectedUpgradePlanId}
        onSubmit={(event) => {
          event.preventDefault();
          void upgrade.createUpgradePlan();
        }}
        onFieldChange={upgrade.updateUpgradePlanField}
      />
    </WorkspaceShell>
  );
}
