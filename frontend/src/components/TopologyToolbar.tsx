import { useCallback, useEffect, useRef, useState } from "react";
import { useReactFlow } from "reactflow";

import { importTopologyFromCanvas } from "../lib/api/topologyGraph";
import { collectDescendantIds } from "../topology/canvasScope";
import { layoutWithElk } from "../topology/layout/elkLayout";
import { buildVsphereReferenceTopology } from "../vsphere/referenceLayout";
import { exportDiagramJson, buildTopologyImportPayload } from "../vsphere/serialize";

type Props = {
  nodes: Parameters<typeof exportDiagramJson>[0];
  edges: Parameters<typeof exportDiagramJson>[1];
  onLoadPreset: (nodes: Parameters<typeof exportDiagramJson>[0], edges: Parameters<typeof exportDiagramJson>[1]) => void;
  onResetDefault: () => void;
  selectedIds: string[];
  onGroupSelection: () => void;
  canGroup: boolean;
  editMode: boolean;
  onEditModeChange: (next: boolean) => void;
  canvasScopeId: string | null;
  onCanvasScopeIdChange: (id: string | null) => void;
  domainOptions: { id: string; label: string }[];
  /** When opening a plan from the summary list, pre-fill the save target UUID. */
  initialPlanId?: string | null;
  /** Return to the in-app topology plan list. */
  onBackToSummary?: () => void;
};

function downloadJson(obj: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function TopologyToolbar({
  nodes,
  edges,
  onLoadPreset,
  onResetDefault,
  selectedIds,
  onGroupSelection,
  canGroup,
  editMode,
  onEditModeChange,
  canvasScopeId,
  onCanvasScopeIdChange,
  domainOptions,
  initialPlanId,
  onBackToSummary,
}: Props) {
  const { fitView } = useReactFlow();
  const [planId, setPlanId] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const edgesRef = useRef(edges);
  edgesRef.current = edges;

  useEffect(() => {
    if (initialPlanId) setPlanId(initialPlanId);
  }, [initialPlanId]);

  useEffect(() => {
    if (!canvasScopeId) return;
    const ids = collectDescendantIds(canvasScopeId, edgesRef.current);
    requestAnimationFrame(() => {
      fitView({ nodes: [...ids].map((id) => ({ id })), padding: 0.2, duration: 280 });
    });
  }, [canvasScopeId, fitView]);

  const loadVsphere = useCallback(() => {
    const { nodes: n, edges: e } = buildVsphereReferenceTopology();
    onLoadPreset(n, e);
    setStatus(null);
    onCanvasScopeIdChange(null);
    requestAnimationFrame(() => {
      fitView({ padding: 0.12, duration: 320 });
    });
  }, [fitView, onLoadPreset, onCanvasScopeIdChange]);

  const autoLayout = useCallback(async () => {
    setBusy(true);
    setStatus(null);
    try {
      const out = await layoutWithElk(nodes, edges);
      onLoadPreset(out.nodes, out.edges);
      setStatus("Auto-layout applied: topology panel rows + nodes arranged by layer.");
      requestAnimationFrame(() => fitView({ padding: 0.12, duration: 320 }));
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Auto-layout failed.");
    } finally {
      setBusy(false);
    }
  }, [edges, fitView, nodes, onLoadPreset]);

  const exportJson = useCallback(() => {
    downloadJson(exportDiagramJson(nodes, edges), `topology-export-${Date.now()}.json`);
    setStatus("Exported diagram JSON.");
  }, [nodes, edges]);

  const saveToPlan = useCallback(async () => {
    const id = planId.trim();
    if (!id) {
      setStatus("Enter a topology plan UUID.");
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const { nodeCreates, extraEdges } = buildTopologyImportPayload(nodes, edges);
      const { validation } = await importTopologyFromCanvas(id, nodeCreates, extraEdges);
      const errs = validation.issues.filter((i) => i.severity === "error").length;
      const warns = validation.issues.filter((i) => i.severity === "warning").length;
      setStatus(`Saved to plan. Validation: ${errs} error(s), ${warns} warning(s). Run id: ${validation.id}`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }, [nodes, edges, planId]);

  return (
    <div className="topologyToolbar">
      <div className="topologyToolbarActions">
        {onBackToSummary ? (
          <button type="button" className="topologyToolbarBtn topologyToolbarBtnGhost" onClick={onBackToSummary}>
            ← Plan list
          </button>
        ) : null}
        <label className="topologyToolbarPlan">
          <span className="topologyToolbarPlanLabel">Canvas scope</span>
          <select
            className="topologyToolbarInput"
            value={canvasScopeId ?? ""}
            onChange={(ev) => onCanvasScopeIdChange(ev.target.value === "" ? null : ev.target.value)}
            aria-label="Focus canvas on domain"
          >
            <option value="">All nodes</option>
            {domainOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="topologyToolbarPlan">
          <span className="topologyToolbarPlanLabel">Mode</span>
          <select
            className="topologyToolbarInput"
            value={editMode ? "edit" : "view"}
            onChange={(ev) => onEditModeChange(ev.target.value === "edit")}
            aria-label="Edit or view mode"
          >
            <option value="edit">Edit</option>
            <option value="view">View</option>
          </select>
        </label>
        <button type="button" className="topologyToolbarBtn" onClick={onGroupSelection} disabled={!canGroup || !editMode}>
          Group selection
        </button>
        <button type="button" className="topologyToolbarBtn" onClick={loadVsphere}>
          Load vSphere reference diagram
        </button>
        <button type="button" className="topologyToolbarBtn" onClick={autoLayout} disabled={busy}>
          {busy ? "Auto-layout…" : "Auto-layout (Tidy)"}
        </button>
        <button type="button" className="topologyToolbarBtn topologyToolbarBtnGhost" onClick={onResetDefault}>
          Reset to default canvas
        </button>
        <button type="button" className="topologyToolbarBtn topologyToolbarBtnGhost" onClick={exportJson}>
          Export JSON
        </button>
        <label className="topologyToolbarPlan">
          <span className="topologyToolbarPlanLabel">Plan ID</span>
          <input
            className="topologyToolbarInput"
            value={planId}
            onChange={(ev) => setPlanId(ev.target.value)}
            placeholder="topology plan UUID"
            aria-label="Topology plan id"
          />
        </label>
        <button type="button" className="topologyToolbarBtn" onClick={saveToPlan} disabled={busy || !editMode}>
          {busy ? "Saving…" : "Save to plan"}
        </button>
      </div>
      {selectedIds.length > 0 ? (
        <p className="topologyToolbarStatus">
          {selectedIds.length} node{selectedIds.length === 1 ? "" : "s"} selected
        </p>
      ) : null}
      {status ? <p className="topologyToolbarStatus">{status}</p> : null}
    </div>
  );
}
