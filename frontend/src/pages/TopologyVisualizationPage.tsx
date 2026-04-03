import React, { useState, useMemo, useCallback, useEffect } from 'react';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  ReactFlowProvider,
  useNodesState,
  type Node,
  type Edge,
} from 'reactflow';
import 'reactflow/dist/style.css';
import '../styles/topologyVisualizationPage.css';

import { vsphereNodeTypes, vsphereEdgeTypes } from '../components/vsphere/nodeTypes';
import { FloatingComponentVisibilityPanel } from '../components/FloatingComponentVisibilityPanel';
import { BOMMaterialReportPanel } from '../components/BOMMaterialReportPanel';
import { ContextMenu, type ContextMenuItem } from '../components/ContextMenu';
import { buildTopologyTree, type TopologyTreeItem } from '../App';
import { fetchTopologyPlanDetail } from '../lib/api/topologyGraph';
import { topologyPlanDetailToFlow } from '../vsphere/topologyPlanImport';
import { layoutWithElk, resolveNodeOverlaps } from '../topology/layout/elkLayout';

interface TopologyVisualizationPageProps {
  initialPlanId?: string;
  nodes: Node[];
  edges: Edge[];
  onSave?: () => void;
  onCancel?: () => void;
}

function TreeInspectorPanel({
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
}: {
  nodes: Node[];
  edges: Edge[];
  selectedNodeId: string | null;
  onSelectNode: (id: string) => void;
}) {
  const tree = useMemo(() => buildTopologyTree(nodes, edges), [nodes, edges]);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(nodes.map(n => n.id)));
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    nodeId: string;
  } | null>(null);

  const toggle = useCallback((id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleTreeItemRightClick = (e: React.MouseEvent, nodeId: string) => {
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      nodeId,
    });
  };

  const getContextMenuItems = (nodeId: string): ContextMenuItem[] => {
    const node = nodes.find(n => n.id === nodeId);
    const nodeType = node?.type || 'unknown';

    return [
      {
        id: 'add-child',
        label: 'Add Child Node',
        icon: '➕',
        onClick: () => {
          alert(`Add child to ${nodeId}\nThis feature would open a dialog to add a new child node.`);
        },
      },
      {
        id: 'add-sibling',
        label: 'Add Sibling',
        icon: '➕',
        onClick: () => {
          alert(`Add sibling to ${nodeId}\nThis feature would open a dialog to add a new sibling node.`);
        },
      },
      {
        id: 'divider1',
        divider: true,
      },
      {
        id: 'edit',
        label: 'Edit Node',
        icon: '✎',
        onClick: () => {
          alert(`Edit ${nodeId} (Type: ${nodeType})\nThis feature would open a panel to edit node properties.`);
        },
      },
      {
        id: 'delete',
        label: 'Delete Node',
        icon: '🗑',
        onClick: () => {
          if (confirm(`Delete node ${nodeId}?`)) {
            alert(`Node ${nodeId} deleted\nThis feature would update the topology.`);
          }
        },
      },
      {
        id: 'divider2',
        divider: true,
      },
      {
        id: 'group',
        label: 'Create Group',
        icon: '📦',
        onClick: () => {
          alert(`Create group for ${nodeId}\nThis feature would allow grouping multiple nodes together.`);
        },
      },
      {
        id: 'zoom',
        label: 'Zoom to Node',
        icon: '🔍',
        onClick: () => {
          onSelectNode(nodeId);
          setContextMenu(null);
        },
      },
    ];
  };

  const renderTreeItem = (item: TopologyTreeItem, depth: number): React.ReactNode => {
    const isExpanded = expanded.has(item.id);
    const isSelected = selectedNodeId === item.id;
    const hasChildren = item.children.length > 0;

    return (
      <div key={item.id} className="tvp-tree-item" style={{ paddingLeft: `${depth * 12}px` }}>
        <div
          className={`tvp-tree-row ${isSelected ? 'tvp-tree-row-selected' : ''}`}
          onClick={() => onSelectNode(item.id)}
          onContextMenu={(e) => handleTreeItemRightClick(e, item.id)}
        >
          {hasChildren && (
            <button
              className="tvp-tree-toggle"
              onClick={(e) => {
                e.stopPropagation();
                toggle(item.id);
              }}
            >
              {isExpanded ? '▼' : '▶'}
            </button>
          )}
          {!hasChildren && <span className="tvp-tree-toggle-space" />}
          <span className="tvp-tree-label">{item.label}</span>
        </div>
        {hasChildren && isExpanded && (
          <div className="tvp-tree-children">
            {item.children.map(child => renderTreeItem(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="tvp-panel tvp-panel-left">
      <div className="tvp-panel-header">
        <h3 className="tvp-panel-title">Hierarchy</h3>
      </div>
      <div className="tvp-panel-content">
        {tree.length === 0 ? (
          <p className="tvp-panel-empty">No nodes yet</p>
        ) : (
          <div className="tvp-tree">
            {tree.map(item => renderTreeItem(item, 0))}
          </div>
        )}
      </div>
      {contextMenu && (
        <ContextMenu
          items={getContextMenuItems(contextMenu.nodeId)}
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}

function PropertyInspectorPanel({
  selectedNode,
}: {
  selectedNode: Node | null;
}) {
  if (!selectedNode) {
    return (
      <div className="tvp-panel tvp-panel-right">
        <div className="tvp-panel-header">
          <h3 className="tvp-panel-title">Properties</h3>
        </div>
        <div className="tvp-panel-content">
          <p className="tvp-panel-empty">Select a node to view properties</p>
        </div>
      </div>
    );
  }

  const data = selectedNode.data as Record<string, unknown> | undefined;
  const label = String(data?.label || selectedNode.id);
  const apiType = String(data?.apiType || selectedNode.type);

  return (
    <div className="tvp-panel tvp-panel-right">
      <div className="tvp-panel-header">
        <h3 className="tvp-panel-title">Properties</h3>
      </div>
      <div className="tvp-panel-content">
        <div className="tvp-property">
          <label className="tvp-property-label">ID</label>
          <div className="tvp-property-value">{selectedNode.id}</div>
        </div>
        <div className="tvp-property">
          <label className="tvp-property-label">Label</label>
          <div className="tvp-property-value">{label}</div>
        </div>
        <div className="tvp-property">
          <label className="tvp-property-label">Type</label>
          <div className="tvp-property-value">{apiType}</div>
        </div>
        <div className="tvp-property">
          <label className="tvp-property-label">Position</label>
          <div className="tvp-property-value">
            X: {selectedNode.position.x.toFixed(0)}, Y: {selectedNode.position.y.toFixed(0)}
          </div>
        </div>
        {selectedNode.width && selectedNode.height && (
          <div className="tvp-property">
            <label className="tvp-property-label">Size</label>
            <div className="tvp-property-value">
              {selectedNode.width.toFixed(0)} × {selectedNode.height.toFixed(0)}
            </div>
          </div>
        )}
        {data && Object.keys(data).length > 0 && (
          <div className="tvp-property">
            <label className="tvp-property-label">Metadata</label>
            <pre className="tvp-property-metadata">{JSON.stringify(data, null, 2)}</pre>
          </div>
        )}
      </div>
    </div>
  );
}

function CanvasContent({
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
}: {
  nodes: Node[];
  edges: Edge[];
  selectedNodeId: string | null;
  onSelectNode: (id: string) => void;
}) {
  const [reactNodes, setReactNodes] = useNodesState(nodes);

  useEffect(() => {
    setReactNodes(
      nodes.map(n => ({
        ...n,
        selected: n.id === selectedNodeId,
      }))
    );
  }, [selectedNodeId, nodes, setReactNodes]);

  return (
    <div className="tvp-canvas-wrapper">
      <ReactFlow
        nodes={reactNodes}
        edges={edges}
        nodeTypes={vsphereNodeTypes}
        edgeTypes={vsphereEdgeTypes}
        onSelectionChange={(selection) => {
          if (selection.nodes.length > 0) {
            onSelectNode(selection.nodes[0].id);
          }
        }}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        proOptions={{ hideAttribution: true }}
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

function TopologyVisualizationPageContent({
  initialPlanId,
  nodes: initialNodes,
  edges: initialEdges,
  onSave,
  onCancel,
}: TopologyVisualizationPageProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showBOM, setShowBOM] = useState(false);
  const [loading, setLoading] = useState(!!initialPlanId);
  const [error, setError] = useState<string | null>(null);
  const [nodes, setNodes] = useState<Node[]>(initialNodes);
  const [edges, setEdges] = useState<Edge[]>(initialEdges);

  // Load topology from API if initialPlanId is provided
  useEffect(() => {
    if (!initialPlanId) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const detail = await fetchTopologyPlanDetail(initialPlanId);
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
        setNodes(n);
        setEdges(e);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load topology");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialPlanId]);

  const selectedNode = useMemo(
    () => nodes.find(n => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId]
  );

  const bomComponents = useMemo(() => {
    const typeMap: Record<string, number> = {};
    for (const node of nodes) {
      const type = (node.data as any)?.apiType || node.type;
      typeMap[type] = (typeMap[type] || 0) + 1;
    }
    return Object.entries(typeMap).map(([type, quantity]) => ({
      type,
      quantity,
      version: '1.0.0',
      costPerUnit: 1000,
    }));
  }, [nodes]);

  return (
    <div className="tvp-root">
      <header className="tvp-header">
        <h1 className="tvp-title">Topology Visualization</h1>
        <div className="tvp-header-actions">
          <button
            className="tvp-btn tvp-btn-secondary"
            onClick={() => setShowBOM(!showBOM)}
          >
            📊 {showBOM ? 'Hide' : 'Show'} BOM
          </button>
          {onSave && (
            <button
              className="tvp-btn tvp-btn-primary"
              onClick={onSave}
            >
              💾 Save
            </button>
          )}
          {onCancel && (
            <button
              className="tvp-btn tvp-btn-secondary"
              onClick={onCancel}
            >
              Cancel
            </button>
          )}
        </div>
      </header>

      <div className="tvp-workspace">
        <TreeInspectorPanel
          nodes={nodes}
          edges={edges}
          selectedNodeId={selectedNodeId}
          onSelectNode={setSelectedNodeId}
        />

        <div className="tvp-center-panel">
          {loading && <p className="tvp-loading">Loading topology...</p>}
          {error && <p className="tvp-error">{error}</p>}
          {!loading && nodes.length === 0 && <p className="tvp-empty">No topology data</p>}
          {!loading && nodes.length > 0 && (
            <CanvasContent
              nodes={nodes}
              edges={edges}
              selectedNodeId={selectedNodeId}
              onSelectNode={setSelectedNodeId}
            />
          )}
        </div>

        <PropertyInspectorPanel selectedNode={selectedNode} />
      </div>

      {showBOM && (
        <div className="tvp-bom-modal-overlay">
          <div className="tvp-bom-modal">
            <BOMMaterialReportPanel
              components={bomComponents}
              title="Bill of Materials Report"
              onClose={() => setShowBOM(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export const TopologyVisualizationPage: React.FC<TopologyVisualizationPageProps> = (props) => {
  return (
    <ReactFlowProvider>
      <TopologyVisualizationPageContent {...props} />
    </ReactFlowProvider>
  );
};
