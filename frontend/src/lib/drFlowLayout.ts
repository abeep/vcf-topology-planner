import type { Edge, Node } from "reactflow";

import type { DRPlanDetail } from "./api/drPlans";

/** Build React Flow nodes/edges from persisted DR plan (groups as columns, steps chained). */
export function buildDrPlanFlowGraph(detail: DRPlanDetail): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const colW = 300;
  const stepY = 88;

  const groupsSorted = [...detail.groups].sort((a, b) => a.sequence_order - b.sequence_order);
  let col = 0;

  for (const g of groupsSorted) {
    const gid = `g-${g.id}`;
    const x = col * colW;
    nodes.push({
      id: gid,
      position: { x, y: 0 },
      data: {
        label: `${g.name} (${g.group_type})`,
        kind: "group" as const,
      },
      style: { fontWeight: 600 },
    });

    const steps = detail.steps
      .filter((s) => s.dr_plan_group_id === g.id)
      .sort((a, b) => a.sequence_order - b.sequence_order);

    let prev = gid;
    let y = stepY;
    for (const st of steps) {
      const sid = `s-${st.id}`;
      nodes.push({
        id: sid,
        position: { x: x + 12, y },
        data: {
          label: `${st.stage_name} · ${st.step_type}`,
          kind: "step" as const,
        },
      });
      edges.push({
        id: `e-${prev}-${sid}`,
        source: prev,
        target: sid,
        animated: true,
      });
      prev = sid;
      y += stepY;
    }
    col += 1;
  }

  const ungrouped = detail.steps
    .filter((s) => !s.dr_plan_group_id)
    .sort((a, b) => a.sequence_order - b.sequence_order);
  if (ungrouped.length > 0) {
    const x = col * colW;
    let prev: string | null = null;
    let y = 0;
    for (const st of ungrouped) {
      const sid = `s-${st.id}`;
      nodes.push({
        id: sid,
        position: { x, y },
        data: {
          label: `${st.stage_name} · ${st.step_type} (ungrouped)`,
          kind: "step" as const,
        },
      });
      if (prev) {
        edges.push({
          id: `e-${prev}-${sid}`,
          source: prev,
          target: sid,
          animated: true,
        });
      }
      prev = sid;
      y += stepY;
    }
  }

  return { nodes, edges };
}
