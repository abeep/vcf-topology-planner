import { useEffect, useState } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
} from "reactflow";
import "reactflow/dist/style.css";

import { stepOutlineColor } from "./upgradeSimulationPalette";
import { vsphereEdgeTypes, vsphereNodeTypes } from "./vsphere/nodeTypes";
import type { UpgradePlanComponentRead, UpgradePlanStepRead } from "../lib/api/upgradePlans";
import {
  type SimulationImpact,
  type UpgradeSimulationResponse,
} from "../lib/api/upgradeSimulation";
import { fetchTopologyPlanDetail } from "../lib/api/topologyGraph";
import { layoutWithElk, resolveNodeOverlaps } from "../topology/layout/elkLayout";
import { topologyPlanDetailToFlow } from "../vsphere/topologyPlanImport";
import { FloatingComponentVisibilityPanel } from "./FloatingComponentVisibilityPanel";
import { useFilterStore } from "../stores/filterStore";

function groupImpactsByNode(impacts: SimulationImpact[]): Map<string, SimulationImpact[]> {
  const m = new Map<string, SimulationImpact[]>();
  for (const imp of impacts) {
    const arr = m.get(imp.node_id) ?? [];
    arr.push(imp);
    m.set(imp.node_id, arr);
  }
  return m;
}

function tierFromImpacts(impacts: SimulationImpact[]): "none" | "info" | "warning" | "critical" {
  if (!impacts.length) return "none";
  if (impacts.some((i) => i.severity === "critical")) return "critical";
  if (impacts.some((i) => i.severity === "warning")) return "warning";
  return "info";
}

function outlineForTier(tier: "none" | "info" | "warning" | "critical"): string | undefined {
  switch (tier) {
    case "critical":
      return "2px solid #dc2626";
    case "warning":
      return "2px solid #d97706";
    case "info":
      return "2px solid #2563eb";
    default:
      return undefined;
  }
}

function buildSimulationStepBadgesMap(
  sim: UpgradeSimulationResponse,
  upgradeSteps: UpgradePlanStepRead[],
  upgradeComponents: UpgradePlanComponentRead[],
): Map<string, { order: number; color: string }[]> {
  const map = new Map<string, { order: number; color: string }[]>();
  for (const st of upgradeSteps) {
    const idx = sim.step_results.findIndex((sr) => sr.sequence_order === st.sequence_order);
    const color = stepOutlineColor(idx >= 0 ? idx : Math.max(0, st.sequence_order - 1));
    const ids = new Set<string>();
    st.target_node_ids?.forEach((id) => ids.add(id));
    if (st.component_id) {
      const c = upgradeComponents.find((x) => x.id === st.component_id);
      if (c?.topology_node_external_id) ids.add(c.topology_node_external_id);
    }
    for (const id of ids) {
      const arr = map.get(id) ?? [];
      arr.push({ order: st.sequence_order, color });
      map.set(id, arr);
    }
  }
  for (const [id, arr] of map) {
    const seen = new Set<number>();
    const deduped = arr
      .filter((x) => {
        if (seen.has(x.order)) return false;
        seen.add(x.order);
        return true;
      })
      .sort((a, b) => a.order - b.order);
    map.set(id, deduped);
  }
  return map;
}

function getHighlightIdsForStep(
  stepResult: UpgradeSimulationResponse["step_results"][number] | undefined,
  upgradeSteps: UpgradePlanStepRead[],
  upgradeComponents: UpgradePlanComponentRead[],
): Set<string> {
  const ids = new Set<string>();
  if (!stepResult) return ids;
  const st = upgradeSteps.find((s) => s.sequence_order === stepResult.sequence_order);
  if (st?.target_node_ids?.length) {
    st.target_node_ids.forEach((id) => ids.add(id));
  }
  if (st?.component_id) {
    const c = upgradeComponents.find((x) => x.id === st.component_id);
    if (c?.topology_node_external_id) ids.add(c.topology_node_external_id);
  }
  return ids;
}

/**
 * `playbackIndex` null = overview (impact outlines only).
 * `playbackIndex` number = that simulated step is active: its nodes get a distinct color; others are dimmed.
 */
function mergeSimulationVisual(
  nodes: Node[],
  sim: UpgradeSimulationResponse | null,
  playbackIndex: number | null,
  upgradeSteps: UpgradePlanStepRead[],
  upgradeComponents: UpgradePlanComponentRead[],
): Node[] {
  if (!sim) {
    return nodes.map((n) => {
      const style = { ...(n.style ?? {}) } as Record<string, unknown>;
      delete style.outline;
      delete style.boxShadow;
      if ("opacity" in style) delete style.opacity;
      const data = { ...(n.data as Record<string, unknown>) };
      delete data.simulationTier;
      delete data.simulationImpacts;
      delete data.simulationStepColor;
      delete data.simulationStepBadges;
      return {
        ...n,
        style: style as Node["style"],
        data,
        zIndex: n.zIndex,
      };
    });
  }

  const byNode = groupImpactsByNode(sim.impacts);
  const stepBadges = buildSimulationStepBadgesMap(sim, upgradeSteps, upgradeComponents);
  const stepFocus =
    playbackIndex != null && playbackIndex >= 0 && playbackIndex < sim.step_results.length
      ? {
          index: playbackIndex,
          ids: getHighlightIdsForStep(sim.step_results[playbackIndex], upgradeSteps, upgradeComponents),
          color: stepOutlineColor(playbackIndex),
        }
      : null;

  return nodes.map((n) => {
    const impacts = byNode.get(n.id) ?? [];
    const tier = tierFromImpacts(impacts);
    const impactOutline = outlineForTier(tier);

    let opacity = 1;
    let zIndex = n.zIndex ?? 0;
    let outline: string | undefined;
    let boxShadow: string | undefined;

    if (stepFocus != null && stepFocus.ids.size > 0) {
      const inStep = stepFocus.ids.has(n.id);
      opacity = inStep ? 1 : 0.22;
      if (inStep) {
        outline = `4px solid ${stepFocus.color}`;
        boxShadow = `0 0 0 2px ${stepFocus.color}33, 0 6px 20px rgba(0,0,0,0.12)`;
        zIndex = Math.max(zIndex, 8);
      } else {
        outline = impactOutline;
      }
    } else {
      outline = impactOutline;
      if (stepFocus != null && stepFocus.ids.size === 0) {
        // No topology mapping for this step — show impacts only, no dimming
        opacity = 1;
        outline = impactOutline;
      }
    }

    const style = {
      ...(n.style ?? {}),
      ...(outline ? { outline } : {}),
      ...(boxShadow ? { boxShadow } : {}),
      opacity,
    } as Node["style"];

    const badgeList = stepBadges.get(n.id);
    const data = {
      ...(n.data as Record<string, unknown>),
      simulationTier: tier,
      simulationImpacts: impacts.length ? impacts : undefined,
      simulationStepColor: stepFocus?.ids.has(n.id) ? stepFocus.color : undefined,
      simulationStepBadges: badgeList?.length ? badgeList : undefined,
    };

    return {
      ...n,
      style,
      zIndex,
      data,
    };
  });
}

function FlowCanvasInner({
  topologyPlanId,
  upgradeComponents,
  upgradeSteps,
  simResult,
  playbackIndex,
}: {
  topologyPlanId: string;
  upgradeComponents: UpgradePlanComponentRead[];
  upgradeSteps: UpgradePlanStepRead[];
  simResult: UpgradeSimulationResponse | null;
  playbackIndex: number | null;
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState([] as Node[]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([] as Edge[]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [topologyVersion, setTopologyVersion] = useState(0);
  const [originalNodes, setOriginalNodes] = useState<Node[]>([]);
  const [originalEdges, setOriginalEdges] = useState<Edge[]>([]);
  const { fitView } = useReactFlow();

  // Filter store hooks
  const {
    setPlanId,
    visibleComponentTypes,
    visibleEdgeTypes,
    searchTerm,
    setHighlightedNodeIds,
  } = useFilterStore();

  useEffect(() => {
    if (topologyPlanId) {
      setPlanId(topologyPlanId);
    }
  }, [topologyPlanId, setPlanId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setPlanId(topologyPlanId);
    
    (async () => {
      try {
        const detail = await fetchTopologyPlanDetail(topologyPlanId);
        if (cancelled) return;
        let { nodes: n, edges: e } = topologyPlanDetailToFlow(detail);
        const missingPos = detail.nodes.filter((x) => x.position_x == null || x.position_y == null).length;
        if (missingPos > 0 || n.length > 0) {
          const laidOut = await layoutWithElk(n, e);
          n = resolveNodeOverlaps(laidOut.nodes);
          e = laidOut.edges;
        } else {
          n = resolveNodeOverlaps(n);
        }
        if (cancelled) return;
        setOriginalNodes(n);
        setOriginalEdges(e);
        setNodes(n);
        setEdges(e);
        setTopologyVersion((v) => v + 1);
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Failed to load topology");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [topologyPlanId, setNodes, setEdges, setPlanId]);

  useEffect(() => {
    setNodes((prev) => {
      if (!prev.length) return prev;
      return mergeSimulationVisual(prev, simResult, playbackIndex, upgradeSteps, upgradeComponents);
    });
  }, [
    simResult,
    playbackIndex,
    upgradeSteps,
    upgradeComponents,
    topologyVersion,
    setNodes,
  ]);

  // Apply component filters
  useEffect(() => {
    if (!originalNodes.length) return;

    const visibleNodeIds = new Set<string>();
    const matchedSearchNodeIds = new Set<string>();

    // Apply component type filtering and search
    const filteredNodes = originalNodes.map((node) => {
      // Panel nodes (layerBand) should always be visible
      if (node.type === "layerBand") {
        return node;
      }

      const componentType = String((node.data as { apiType?: string })?.apiType || node.type);
      const isVisible = visibleComponentTypes.has(componentType);

      // Check if node matches search term
      const nodeLabel = (node.data as { label?: string })?.label || node.id;
      const matchesSearch = !searchTerm || nodeLabel.toLowerCase().includes(searchTerm.toLowerCase());

      if (isVisible) {
        visibleNodeIds.add(node.id);
        if (matchesSearch) {
          matchedSearchNodeIds.add(node.id);
        }
      }

      return {
        ...node,
        hidden: !isVisible,
        style: {
          ...node.style,
          opacity: isVisible ? 1 : 0.15,
          pointerEvents: isVisible ? 'auto' : ('none' as any),
        },
      };
    });

    // Apply edge filtering
    const filteredEdges = originalEdges.map((edge) => {
      const edgeType = String((edge.data as { linkKind?: string })?.linkKind || edge.type);
      const isVisible = visibleEdgeTypes.has(edgeType);
      
      const sourceVisible = visibleNodeIds.has(edge.source);
      const targetVisible = visibleNodeIds.has(edge.target);
      const shouldShow = isVisible && sourceVisible && targetVisible;

      return {
        ...edge,
        hidden: !shouldShow,
        style: {
          ...edge.style,
          opacity: shouldShow ? 1 : 0.1,
          pointerEvents: shouldShow ? 'auto' : ('none' as any),
        },
      };
    });

    setNodes(filteredNodes);
    setEdges(filteredEdges);
    setHighlightedNodeIds(matchedSearchNodeIds);
  }, [visibleComponentTypes, visibleEdgeTypes, searchTerm, originalNodes, originalEdges, setNodes, setEdges, setHighlightedNodeIds]);

  useEffect(() => {
    if (!nodes.length || loading || !simResult || playbackIndex == null) return;
    
    // Get the nodes that are highlighted for this step
    const stepResult = simResult.step_results[playbackIndex];
    if (!stepResult) return;
    
    const highlightIds = getHighlightIdsForStep(stepResult, upgradeSteps, upgradeComponents);
    if (highlightIds.size === 0) return;
    
    // Find the bounding box of highlighted nodes
    const highlightedNodes = nodes.filter((n) => highlightIds.has(n.id));
    if (highlightedNodes.length === 0) return;
    
    // Calculate bounds of highlighted nodes
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const node of highlightedNodes) {
      const w = (node.width ?? 150) / 2;
      const h = (node.height ?? 100) / 2;
      minX = Math.min(minX, (node.position?.x ?? 0) - w);
      minY = Math.min(minY, (node.position?.y ?? 0) - h);
      maxX = Math.max(maxX, (node.position?.x ?? 0) + w);
      maxY = Math.max(maxY, (node.position?.y ?? 0) + h);
    }
    
    // Zoom to bounds with padding
    const t = window.setTimeout(() => {
      fitView({
        nodes: highlightedNodes,
        padding: 0.3,
        duration: 400,
      });
    }, 100);
    
    return () => window.clearTimeout(t);
  }, [playbackIndex, simResult, nodes, upgradeSteps, upgradeComponents, loading, fitView]);

  if (loadError) {
    return (
      <div className="upgradeCanvasError" role="alert">
        {loadError}
      </div>
    );
  }

  const hasNodes = nodes && nodes.length > 0;

  return (
    <div className="upgradeCanvasRf">
      {loading ? (
        <p className="upgradeCanvasLoading" role="status">
          Loading topology…
        </p>
      ) : null}
      {!loading && !hasNodes ? (
        <p className="upgradeCanvasLoading" role="status">
          No topology nodes found. Create or load a topology plan first.
        </p>
      ) : null}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={vsphereNodeTypes}
        edgeTypes={vsphereEdgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodesDraggable
        nodesConnectable={false}
        elementsSelectable
        proOptions={{ hideAttribution: true }}
        minZoom={0.08}
        maxZoom={1.5}
        onlyRenderVisibleElements
        zoomOnScroll={false}
        preventScrolling={false}
        zoomOnPinch={true}
        panOnScroll={false}
      >
        <Background gap={16} />
        <Controls />
        <MiniMap />
        <FloatingComponentVisibilityPanel />
      </ReactFlow>
    </div>
  );
}

export function UpgradeSimulationCanvas(props: {
  topologyPlanId: string;
  upgradeComponents: UpgradePlanComponentRead[];
  upgradeSteps: UpgradePlanStepRead[];
  simResult: UpgradeSimulationResponse | null;
  playbackIndex: number | null;
}) {
  return (
    <ReactFlowProvider key={props.topologyPlanId}>
      <FlowCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
