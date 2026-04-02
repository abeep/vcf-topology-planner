"use client";

import { OwnershipContextPanel } from "./OwnershipContextPanel";
import { useWorkspaceScope } from "./WorkspaceProvider";

export function WorkspaceScopePanel() {
  const scope = useWorkspaceScope();

  return (
    <OwnershipContextPanel
      ownershipLoading={scope.ownershipLoading}
      ownershipError={scope.ownershipError}
      topologyLoading={scope.topologyLoading}
      topologyLoadError={scope.topologyLoadError}
      customers={scope.customers}
      availableSites={scope.availableSites}
      availableTenants={scope.availableTenants}
      context={scope.context}
      persistedTopologies={scope.persistedTopologies}
      topologyFamilies={scope.topologyFamilies}
      selectedTopology={scope.selectedTopology}
      selectedTopologyId={scope.selectedTopologyId}
      selectedTopologyFamily={scope.selectedTopologyFamily}
      onContextChange={scope.updateContext}
      onRefreshTopologies={() => {
        void scope.loadScopedTopologies(scope.context);
      }}
      onSelectTopologyId={scope.setSelectedTopologyId}
      onSelectTopologyFamily={(value) => {
        const family = scope.topologyFamilies.find((item) => item.name === value);
        scope.setSelectedTopologyId(family?.plans[0]?.id ?? "");
      }}
    />
  );
}
