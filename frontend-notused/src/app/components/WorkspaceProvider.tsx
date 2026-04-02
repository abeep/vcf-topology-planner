"use client";

import { createContext, useContext, type ReactNode } from "react";

import { useOwnershipTopologyWorkspace } from "../hooks/useOwnershipTopologyWorkspace";

type WorkspaceScopeValue = ReturnType<typeof useOwnershipTopologyWorkspace>;

const WorkspaceScopeContext = createContext<WorkspaceScopeValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";
  const ownership = useOwnershipTopologyWorkspace(apiBaseUrl);

  return <WorkspaceScopeContext.Provider value={ownership}>{children}</WorkspaceScopeContext.Provider>;
}

export function useWorkspaceScope() {
  const context = useContext(WorkspaceScopeContext);

  if (!context) {
    throw new Error("useWorkspaceScope must be used within WorkspaceProvider.");
  }

  return context;
}
