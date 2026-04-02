"use client";

import type { ReactNode } from "react";

import { WorkspaceNav, type WorkspaceSection } from "./WorkspaceNav";

export function WorkspaceShell({
  current,
  eyebrow,
  title,
  lede,
  children,
}: {
  current: WorkspaceSection;
  eyebrow: string;
  title: string;
  lede: string;
  children: ReactNode;
}) {
  return (
    <main className="shell">
      <header className="appHeader">
        <div className="brandBlock">
          <p className="brandKicker">VCF Topology Planner</p>
          <strong className="brandTitle">Planning Workspace</strong>
        </div>
        <WorkspaceNav current={current} />
      </header>

      <section className="hero">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="lede">{lede}</p>
      </section>

      {children}
    </main>
  );
}
