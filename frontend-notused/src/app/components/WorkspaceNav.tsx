"use client";

import Link from "next/link";

export type WorkspaceSection = "topology" | "dr" | "upgrade" | "simulation";

const sections: Array<{ id: WorkspaceSection; label: string; href: string }> = [
  { id: "topology", label: "Topology", href: "/topology" },
  { id: "dr", label: "DR Plans", href: "/dr" },
  { id: "upgrade", label: "Upgrade", href: "/upgrade" },
  { id: "simulation", label: "Simulation", href: "/simulation" },
];

export function WorkspaceNav({ current }: { current: WorkspaceSection }) {
  return (
    <nav className="workspaceNav" aria-label="Workspace navigation">
      {sections.map((section) => (
        <Link
          key={section.id}
          href={section.href}
          className={`workspaceNavLink ${section.id === current ? "workspaceNavLinkActive" : ""}`}
        >
          {section.label}
        </Link>
      ))}
    </nav>
  );
}
