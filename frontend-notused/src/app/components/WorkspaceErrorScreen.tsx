"use client";

import "../workspace.css";
import { WorkspaceShell } from "./WorkspaceShell";
import type { WorkspaceSection } from "./WorkspaceNav";

const errorCopy: Record<WorkspaceSection, { eyebrow: string; title: string; lede: string }> = {
  topology: {
    eyebrow: "Topology Workspace",
    title: "The topology workspace hit an unexpected error.",
    lede: "The route loaded, but part of the topology planning workflow failed during rendering or data initialization.",
  },
  dr: {
    eyebrow: "DR Workspace",
    title: "The disaster recovery workspace hit an unexpected error.",
    lede: "The route loaded, but the DR planning workflow failed during rendering or data initialization.",
  },
  upgrade: {
    eyebrow: "Upgrade Workspace",
    title: "The upgrade workspace hit an unexpected error.",
    lede: "The route loaded, but the upgrade planning workflow failed during rendering or data initialization.",
  },
  simulation: {
    eyebrow: "Simulation Workspace",
    title: "The simulation workspace hit an unexpected error.",
    lede: "The route loaded, but the simulation workflow failed during rendering or data initialization.",
  },
};

export function WorkspaceErrorScreen({
  section,
  error,
  reset,
}: {
  section: WorkspaceSection;
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const copy = errorCopy[section];

  return (
    <WorkspaceShell current={section} eyebrow={copy.eyebrow} title={copy.title} lede={copy.lede}>
      <section className="panel canvasPanel">
        <div className="errorCard">
          <div className="errorBadge">Route Error</div>
          <h2>{error.message || "Unexpected workspace error"}</h2>
          <p>
            Use retry to re-render this section. If the error persists, the failing path is isolated to this route and the
            other workspace sections should still be reachable from the navigation above.
          </p>
          {error.digest ? <p>Digest: {error.digest}</p> : null}
          <div className="errorActions">
            <button
              type="button"
              onClick={() => {
                reset();
              }}
            >
              Retry Section
            </button>
          </div>
        </div>
      </section>
    </WorkspaceShell>
  );
}
