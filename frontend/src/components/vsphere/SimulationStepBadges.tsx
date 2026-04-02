import { memo } from "react";

import type { SimulationStepBadgeItem } from "../../vsphere/types";

function SimulationStepBadgesInner({ badges }: { badges: SimulationStepBadgeItem[] | undefined }) {
  if (!badges?.length) return null;
  return (
    <div className="simStepBadges" aria-hidden>
      {badges.map((b) => (
        <span
          key={b.order}
          className="simStepBadge"
          style={{ backgroundColor: b.color, borderColor: b.color }}
          title={`Upgrade step ${b.order}`}
        >
          {b.order}
        </span>
      ))}
    </div>
  );
}

export const SimulationStepBadges = memo(SimulationStepBadgesInner);
