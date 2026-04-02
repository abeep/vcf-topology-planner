"use client";

import "../workspace.css";
import { WorkspaceShell } from "./WorkspaceShell";
import type { WorkspaceSection } from "./WorkspaceNav";

const loadingCopy: Record<WorkspaceSection, { eyebrow: string; title: string; lede: string }> = {
  topology: {
    eyebrow: "Topology Workspace",
    title: "Preparing topology planning workspace.",
    lede: "Loading ownership scope, persisted topologies, and template state.",
  },
  dr: {
    eyebrow: "DR Workspace",
    title: "Preparing disaster recovery workspace.",
    lede: "Loading ownership scope, topology context, and DR plan state.",
  },
  upgrade: {
    eyebrow: "Upgrade Workspace",
    title: "Preparing upgrade planning workspace.",
    lede: "Loading ownership scope, topology context, and upgrade plan state.",
  },
  simulation: {
    eyebrow: "Simulation Workspace",
    title: "Preparing simulation workspace.",
    lede: "Loading ownership scope, topology context, and simulation inputs.",
  },
};

export function WorkspaceLoadingScreen({ section }: { section: WorkspaceSection }) {
  const copy = loadingCopy[section];

  return (
    <WorkspaceShell current={section} eyebrow={copy.eyebrow} title={copy.title} lede={copy.lede}>
      <section className="panel contextPanel">
        <div className="loadingStack">
          <div className="loadingBar loadingBarWide" />
          <div className="loadingGrid">
            <div className="loadingBlock" />
            <div className="loadingBlock" />
            <div className="loadingBlock" />
          </div>
          <div className="loadingPanel" />
        </div>
      </section>

      <section className="panel canvasPanel">
        <div className="loadingStack">
          <div className="loadingBar loadingBarMedium" />
          <div className="loadingCanvas">
            <div className="loadingLane" />
            <div className="loadingLane" />
            <div className="loadingLane" />
          </div>
        </div>
      </section>
    </WorkspaceShell>
  );
}
