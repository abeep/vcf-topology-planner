import { useMemo, type CSSProperties } from "react";

import type { UpgradeSimulationResponse } from "../lib/api/upgradeSimulation";

function segClass(status: string): string {
  switch (status) {
    case "completed":
      return "upgradeGraphSeg--completed";
    case "failed":
      return "upgradeGraphSeg--failed";
    case "blocked":
      return "upgradeGraphSeg--blocked";
    case "skipped":
      return "upgradeGraphSeg--skipped";
    case "ready":
      return "upgradeGraphSeg--ready";
    default:
      return "upgradeGraphSeg--neutral";
  }
}

function nodeTone(status: string): string {
  switch (status) {
    case "completed":
      return "upgradeGraphNode--completed";
    case "failed":
      return "upgradeGraphNode--failed";
    case "blocked":
      return "upgradeGraphNode--blocked";
    case "skipped":
      return "upgradeGraphNode--skipped";
    case "ready":
      return "upgradeGraphNode--ready";
    default:
      return "upgradeGraphNode--neutral";
  }
}

type Props = {
  result: UpgradeSimulationResponse;
  /** If set, draws a vertical marker at this minute mark (e.g. maintenance window end). */
  maintenanceWindowMinutes?: number | null;
};

export function UpgradeSimulationGraph({ result, maintenanceWindowMinutes }: Props) {
  const steps = result.step_results;
  const totalMinutes = useMemo(() => {
    const cp = result.summary.critical_path_duration_minutes;
    if (cp != null && cp > 0) return cp;
    const sum = steps.reduce((acc, s) => {
      const d =
        s.estimated_duration_minutes ??
        (s.started_offset_minutes != null && s.ended_offset_minutes != null
          ? s.ended_offset_minutes - s.started_offset_minutes
          : 15);
      return acc + d;
    }, 0);
    return sum > 0 ? sum : 1;
  }, [result.summary.critical_path_duration_minutes, steps]);

  const segments = useMemo(() => {
    return steps.map((s, i) => {
      const start = s.started_offset_minutes ?? 0;
      let dur =
        s.estimated_duration_minutes ??
        (s.started_offset_minutes != null && s.ended_offset_minutes != null
          ? s.ended_offset_minutes - s.started_offset_minutes
          : null);
      if (dur == null || dur <= 0) dur = Math.max(5, totalMinutes / Math.max(steps.length, 1));
      const leftPct = totalMinutes > 0 ? (start / totalMinutes) * 100 : (i / Math.max(steps.length, 1)) * 100;
      const widthPct = totalMinutes > 0 ? (dur / totalMinutes) * 100 : 100 / Math.max(steps.length, 1);
      return { s, i, leftPct, widthPct: Math.max(widthPct, 1.2) };
    });
  }, [steps, totalMinutes]);

  const mwMarkerPct =
    maintenanceWindowMinutes != null && maintenanceWindowMinutes > 0 && totalMinutes > 0
      ? Math.min(100, (maintenanceWindowMinutes / totalMinutes) * 100)
      : null;

  return (
    <div className="upgradeGraph" aria-label="Upgrade simulation timeline">
      <div className="upgradeGraphLegend">
        <span>
          <i className="upgradeGraphSwatch upgradeGraphSeg--completed" /> completed
        </span>
        <span>
          <i className="upgradeGraphSwatch upgradeGraphSeg--failed" /> failed
        </span>
        <span>
          <i className="upgradeGraphSwatch upgradeGraphSeg--blocked" /> blocked
        </span>
        <span>
          <i className="upgradeGraphSwatch upgradeGraphSeg--skipped" /> skipped
        </span>
      </div>

      <div className="upgradeGraphTimeline">
        <p className="upgradeGraphTimelineTitle">Timeline (estimated minutes)</p>
        <div className="upgradeGraphRuler">
          <span>0</span>
          <span>{Math.round(totalMinutes)} min total</span>
        </div>
        <div className="upgradeGraphTrack">
          {mwMarkerPct != null ? (
            <div
              className="upgradeGraphMwMarker"
              style={{ left: `${mwMarkerPct}%` }}
              title={`Maintenance window ~${maintenanceWindowMinutes} min`}
            />
          ) : null}
          {segments.map(({ s, i, leftPct, widthPct }) => (
            <div
              key={`${s.step_id}-${i}`}
              className={`upgradeGraphSeg ${segClass(s.predicted_status)}`}
              style={
                {
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  animationDelay: `${i * 0.07}s`,
                } as CSSProperties
              }
              title={`${s.step_name}\n${s.predicted_status}${s.blocking_reason ? `\n${s.blocking_reason}` : ""}`}
            >
              <span className="upgradeGraphSegInner">
                <strong>{s.sequence_order}</strong>
                <span className="upgradeGraphSegName">{s.step_name}</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="upgradeGraphPipeline">
        <p className="upgradeGraphPipelineTitle">Execution sequence</p>
        <ol className="upgradeGraphPipeList">
          {steps.map((s, i) => (
            <li key={`${s.step_id}-pipe-${i}`} className="upgradeGraphPipeItem">
              <div className={`upgradeGraphNode ${nodeTone(s.predicted_status)}`}>
                <span className="upgradeGraphNodeBadge">{s.sequence_order}</span>
                <div className="upgradeGraphNodeBody">
                  <span className="upgradeGraphNodeTitle">{s.step_name}</span>
                  <span className="upgradeGraphNodeMeta">
                    {s.predicted_status}
                    {s.rollback_required ? " · rollback" : ""}
                    {s.estimated_duration_minutes != null ? ` · ~${s.estimated_duration_minutes} min` : ""}
                  </span>
                </div>
              </div>
              {i < steps.length - 1 ? (
                <div
                  className={`upgradeGraphArrow ${
                    steps[i + 1]?.predicted_status === "blocked" || steps[i + 1]?.predicted_status === "failed"
                      ? "upgradeGraphArrow--risk"
                      : ""
                  }`}
                  aria-hidden
                />
              ) : null}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
