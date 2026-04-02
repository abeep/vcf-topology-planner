"use client";

import { useState } from "react";

import "../workspace.css";
import { useWorkspaceScope } from "./WorkspaceProvider";
import { TemplateBuilderPanel } from "./TemplateBuilderPanel";
import { TopologyCanvasPanel } from "./TopologyCanvasPanel";
import { WorkspaceScopePanel } from "./WorkspaceScopePanel";
import { WorkspaceShell } from "./WorkspaceShell";
import { useTemplateBuilderWorkspace } from "../hooks/useTemplateBuilderWorkspace";
import { useTopologyValidation } from "../hooks/useTopologyValidation";

export function TopologyWorkspaceScreen() {
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";
  const scope = useWorkspaceScope();
  const [selectedNodeExternalId, setSelectedNodeExternalId] = useState("");
  const templateBuilder = useTemplateBuilderWorkspace(apiBaseUrl, scope.context, async () => {
    await scope.loadScopedTopologies(scope.context);
  });
  const validation = useTopologyValidation(apiBaseUrl, scope.selectedTopologyId);

  return (
    <WorkspaceShell
      current="topology"
      eyebrow="Topology Workspace"
      title="Generate and inspect persisted VCF topology plans."
      lede="Define count-based templates, persist them into the selected ownership scope, and render the resulting datacenter graph on the topology canvas."
    >
      <WorkspaceScopePanel />

      <TemplateBuilderPanel
        form={templateBuilder.form}
        saveForm={templateBuilder.saveForm}
        preview={templateBuilder.preview}
        errors={templateBuilder.errors}
        loading={templateBuilder.loading}
        saving={templateBuilder.saving}
        serverError={templateBuilder.serverError}
        saveError={templateBuilder.saveError}
        saveSuccess={templateBuilder.saveSuccess}
        context={scope.context}
        templatePayload={templateBuilder.templatePayload}
        onSubmit={(event) => {
          event.preventDefault();
          void templateBuilder.generatePreview();
        }}
        onCreatePersistedTopology={() => {
          void templateBuilder.createPersistedTopology();
        }}
        onNumberChange={templateBuilder.updateNumber}
        onSelectChange={templateBuilder.updateSelect}
        onSaveFieldChange={templateBuilder.updateSaveField}
      />

      <TopologyCanvasPanel
        selectedTopology={scope.selectedTopology}
        canvasColumns={scope.canvasColumns}
        selectedNodeExternalId={selectedNodeExternalId}
        validating={validation.validating}
        validationError={validation.validationError}
        validationRun={validation.validationRun}
        onSelectNode={setSelectedNodeExternalId}
        onValidate={(planId) => {
          void validation.runTopologyValidation(planId);
        }}
      />
    </WorkspaceShell>
  );
}
