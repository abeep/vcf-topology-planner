import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { dia, highlighters, shapes } from "@joint/core";

import { createPaletteElement, JOINT_PALETTE_ITEMS, type JointPaletteKind } from "./jointPalette";
import "./jointPalette.css";
import { buildVsphereReferenceTopology } from "../vsphere/referenceLayout";

type JointPaper = dia.Paper;

/** Distinct highlighter ids so HeaderedRectangle can outline header + body. */
const JOINT_SEL_ID = "joint-proto-selection";
const JOINT_SEL_HDR = "joint-proto-selection-hdr";

const JOINT_SEL_STROKE: highlighters.GenericHighlighterArguments<"stroke"> = {
  padding: 5,
  attrs: {
    stroke: "#a5b4fc",
    "stroke-width": 2.5,
  },
};

function clearJointSelection(paper: dia.Paper) {
  highlighters.stroke.removeAll(paper, JOINT_SEL_ID);
  highlighters.stroke.removeAll(paper, JOINT_SEL_HDR);
}

function applyJointElementSelection(paper: dia.Paper, elementView: dia.ElementView) {
  clearJointSelection(paper);
  const type = elementView.model.get("type");
  if (type === "standard.HeaderedRectangle") {
    highlighters.stroke.add(elementView, "header", JOINT_SEL_ID, JOINT_SEL_STROKE);
    highlighters.stroke.add(elementView, "body", JOINT_SEL_HDR, JOINT_SEL_STROKE);
  } else {
    highlighters.stroke.add(elementView, "body", JOINT_SEL_ID, JOINT_SEL_STROKE);
  }
}

function applyJointLinkSelection(paper: dia.Paper, linkView: dia.LinkView) {
  clearJointSelection(paper);
  highlighters.stroke.add(linkView, "line", JOINT_SEL_ID, {
    ...JOINT_SEL_STROKE,
    attrs: {
      ...JOINT_SEL_STROKE.attrs,
      "stroke-width": 3,
    },
  });
}

function centerGraphInViewport(paper: dia.Paper, graph: dia.Graph, host: HTMLDivElement) {
  const bbox = graph.getBBox();
  if (!bbox) return;
  const scale = paper.scale().sx ?? 1;
  const viewportW = host.clientWidth;
  const viewportH = host.clientHeight;
  const tx = (viewportW - bbox.width * scale) / 2 - bbox.x * scale;
  const ty = (viewportH - bbox.height * scale) / 2 - bbox.y * scale;
  paper.translate(tx, ty);
}

function toJointGraph() {
  const { nodes, edges } = buildVsphereReferenceTopology();

  const graph = new dia.Graph({}, { cellNamespace: shapes });
  const byId = new Map<string, dia.Element>();

  for (const n of nodes) {
    const label = (n.data as { label?: string } | undefined)?.label ?? n.id;
    const subtitle = (n.data as { subtitle?: string } | undefined)?.subtitle;
    const w =
      typeof (n.style as { width?: unknown } | undefined)?.width === "number"
        ? ((n.style as { width: number }).width ?? 240)
        : 240;
    const h =
      typeof (n.style as { height?: unknown } | undefined)?.height === "number"
        ? ((n.style as { height: number }).height ?? 74)
        : 74;

    const rect = new shapes.standard.Rectangle({
      id: n.id,
      position: { x: n.position.x, y: n.position.y },
      size: { width: w, height: h },
      attrs: {
        body: {
          fill: "#141416",
          stroke: "#3f3f46",
          strokeWidth: 1,
          rx: 10,
          ry: 10,
        },
        label: {
          text: subtitle ? `${label}\n${subtitle}` : label,
          fill: "#e5e7eb",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
          fontSize: 12,
          textWrap: { width: -10, height: -10 },
        },
      },
    });

    rect.addTo(graph);
    byId.set(n.id, rect);
  }

  for (const e of edges) {
    const kind = (e.data as { linkKind?: string } | undefined)?.linkKind ?? "contains";
    const stroke =
      kind === "dataPath" ? "#22c55e" : kind === "storagePath" ? "#f97316" : kind === "mgmtPath" ? "#38bdf8" : "#6b7280";
    const width = kind === "contains" ? 1 : 2;
    const dash = kind === "contains" ? "4 6" : undefined;

    const link = new shapes.standard.Link({
      source: { id: e.source },
      target: { id: e.target },
      attrs: {
        line: {
          stroke,
          strokeWidth: width,
          strokeDasharray: dash,
          targetMarker: { type: "path", d: "M 10 -5 0 0 10 5 z" },
        },
      },
      router: { name: "orthogonal" },
      connector: { name: "rounded" },
    });

    link.addTo(graph);
  }

  return graph;
}

function PalettePreview({ kind }: { kind: JointPaletteKind }) {
  switch (kind) {
    case "rectangle":
      return (
        <div className="jointPalettePreview">
          <div className="jointPalettePreviewRect" />
        </div>
      );
    case "circle":
      return (
        <div className="jointPalettePreview">
          <div className="jointPalettePreviewCircle" />
        </div>
      );
    case "ellipse":
      return (
        <div className="jointPalettePreview">
          <div className="jointPalettePreviewEllipse" />
        </div>
      );
    case "headered":
      return (
        <div className="jointPalettePreview">
          <div className="jointPalettePreviewHeadered">
            <div className="jointPalettePreviewHeaderedBar" />
            <div className="jointPalettePreviewHeaderedBody" />
          </div>
        </div>
      );
  }
}

export function JointJsWorkspace() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<JointPaper | null>(null);
  const graphRef = useRef<dia.Graph | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [selectedCellId, setSelectedCellId] = useState<string | null>(null);

  const graph = useMemo(() => {
    try {
      return toJointGraph();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return null;
    }
  }, []);

  useEffect(() => {
    if (!hostRef.current || !graph) return;

    // Clean up any previous paper (HMR)
    if (paperRef.current) {
      paperRef.current.remove();
      paperRef.current = null;
    }

    const paper = new dia.Paper({
      el: hostRef.current,
      model: graph,
      width: "100%",
      height: "100%",
      cellViewNamespace: shapes,
      gridSize: 10,
      drawGrid: { name: "mesh", args: { color: "#222", thickness: 1 } },
      background: { color: "#0b0b0d" },
      async: true,
      interactive: true,
      defaultLink: () => new shapes.standard.Link(),
    });

    const applyZoom = (z: number) => {
      const clamped = Math.max(0.25, Math.min(2.5, z));
      paper.scale(clamped, clamped);
      setZoom(clamped);
    };

    applyZoom(1);
    graphRef.current = graph;
    centerGraphInViewport(paper, graph, hostRef.current);

    const wheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const delta = ev.deltaY < 0 ? 0.1 : -0.1;
      applyZoom((paper.scale().sx ?? 1) + delta);
    };
    hostRef.current.addEventListener("wheel", wheel, { passive: false });

    // Pan canvas by dragging on blank area.
    paper.on("blank:pointerdown", (evt) => {
      const mouseEvt = evt as unknown as MouseEvent;
      const start = {
        x: mouseEvt.clientX ?? 0,
        y: mouseEvt.clientY ?? 0,
      };
      const origin = paper.translate();
      const onMove = (moveEvt: MouseEvent) => {
        const dx = moveEvt.clientX - start.x;
        const dy = moveEvt.clientY - start.y;
        paper.translate(origin.tx + dx, origin.ty + dy);
      };
      const onUp = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    });

    const resizeObserver = new ResizeObserver(() => {
      if (!hostRef.current) return;
      centerGraphInViewport(paper, graph, hostRef.current);
    });
    resizeObserver.observe(hostRef.current);

    const onElementPointerClick = (elementView: dia.ElementView) => {
      applyJointElementSelection(paper, elementView);
      setSelectedCellId(String(elementView.model.id));
    };

    const onLinkPointerClick = (linkView: dia.LinkView) => {
      applyJointLinkSelection(paper, linkView);
      setSelectedCellId(String(linkView.model.id));
    };

    const onBlankPointerClick = () => {
      clearJointSelection(paper);
      setSelectedCellId(null);
    };

    paper.on("element:pointerclick", onElementPointerClick);
    paper.on("link:pointerclick", onLinkPointerClick);
    paper.on("blank:pointerclick", onBlankPointerClick);

    paperRef.current = paper;
    return () => {
      paper.off("element:pointerclick", onElementPointerClick);
      paper.off("link:pointerclick", onLinkPointerClick);
      paper.off("blank:pointerclick", onBlankPointerClick);
      hostRef.current?.removeEventListener("wheel", wheel);
      resizeObserver.disconnect();
      paper.remove();
      paperRef.current = null;
      graphRef.current = null;
      setSelectedCellId(null);
    };
  }, [graph]);

  const zoomIn = () => {
    const p = paperRef.current;
    if (!p) return;
    const z = p.scale().sx ?? 1;
    const next = Math.min(2.5, z + 0.1);
    p.scale(next, next);
    setZoom(next);
  };

  const zoomOut = () => {
    const p = paperRef.current;
    if (!p) return;
    const z = p.scale().sx ?? 1;
    const next = Math.max(0.25, z - 0.1);
    p.scale(next, next);
    setZoom(next);
  };

  const zoomReset = () => {
    const p = paperRef.current;
    if (!p) return;
    p.scale(1, 1);
    setZoom(1);
  };

  const center = () => {
    const p = paperRef.current;
    const g = graphRef.current;
    const host = hostRef.current;
    if (!p || !g || !host) return;
    centerGraphInViewport(p, g, host);
  };

  const addPaletteItemAtCenter = useCallback((kind: JointPaletteKind) => {
    const host = hostRef.current;
    const paper = paperRef.current;
    const g = graphRef.current;
    if (!host || !paper || !g) return;
    const r = host.getBoundingClientRect();
    const pt = paper.clientToLocalPoint(r.left + r.width / 2, r.top + r.height / 2);
    const el = createPaletteElement(kind);
    const { width, height } = el.size();
    el.position(pt.x - width / 2, pt.y - height / 2);
    el.addTo(g);
  }, []);

  const startPaletteDrag = useCallback((kind: JointPaletteKind) => (e: React.PointerEvent) => {
    e.preventDefault();
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const host = hostRef.current;
      const paper = paperRef.current;
      const g = graphRef.current;
      if (!host || !paper || !g) return;
      const r = host.getBoundingClientRect();
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return;
      const pt = paper.clientToLocalPoint(ev.clientX, ev.clientY);
      const el = createPaletteElement(kind);
      const { width, height } = el.size();
      el.position(pt.x - width / 2, pt.y - height / 2);
      el.addTo(g);
    };
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }, []);

  return (
    <div style={{ flex: "1 1 auto", minHeight: 0, minWidth: 0, display: "flex", flexDirection: "column" }}>
      {error ? (
        <div style={{ padding: 16, color: "#991b1b", background: "#fef2f2", borderBottom: "1px solid #fecaca", flexShrink: 0 }}>
          JointJS error: {error}
        </div>
      ) : null}
      <div className="jointWsRoot">
        <aside className="jointPalette" aria-label="Shape palette">
          <h2 className="jointPaletteTitle">Palette</h2>
          <p className="jointPaletteHint">
            Drag a shape onto the canvas, or focus an item and press Enter to drop at the center.
          </p>
          {JOINT_PALETTE_ITEMS.map((item) => (
            <div
              key={item.kind}
              role="button"
              tabIndex={0}
              className="jointPaletteItem"
              aria-label={`${item.title}: ${item.hint}`}
              onPointerDown={startPaletteDrag(item.kind)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  addPaletteItemAtCenter(item.kind);
                }
              }}
            >
              <PalettePreview kind={item.kind} />
              <span className="jointPaletteItemLabel">{item.title}</span>
              <span className="jointPaletteItemSub">{item.hint}</span>
            </div>
          ))}
        </aside>
        <div className="jointWsMain">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 12px",
              borderBottom: "1px solid #d4d4d8",
              background: "#111214",
              color: "#e5e7eb",
              fontSize: 13,
              flexShrink: 0,
            }}
          >
            <button type="button" onClick={zoomOut}>
              -
            </button>
            <button type="button" onClick={zoomIn}>
              +
            </button>
            <button type="button" onClick={zoomReset}>
              100%
            </button>
            <button type="button" onClick={center}>
              Center
            </button>
            <span style={{ opacity: 0.8 }}>Zoom: {(zoom * 100).toFixed(0)}%</span>
            <span
              style={{
                marginLeft: 12,
                paddingLeft: 12,
                borderLeft: "1px solid #3f3f46",
                opacity: 0.9,
                fontSize: 12,
              }}
              title="Active graph cell (element or link)"
            >
              Selected:{" "}
              <code style={{ color: "#c7d2fe" }}>{selectedCellId ?? "—"}</code>
            </span>
          </div>
          <div ref={hostRef} className="jointWsCanvas" />
        </div>
      </div>
    </div>
  );
}

