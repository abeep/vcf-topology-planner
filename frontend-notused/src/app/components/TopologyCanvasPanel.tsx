"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";

import type { PersistedTopology, ValidationRunDetail } from "../types";

type TreeNode = PersistedTopology["nodes"][number] & {
  children: TreeNode[];
};

function formatUtcTimestamp(value: string): string {
  return `${new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value))} UTC`;
}

export function TopologyCanvasPanel({
  selectedTopology,
  canvasColumns,
  selectedNodeExternalId = "",
  validating,
  validationError,
  validationRun,
  onSelectNode = () => {},
  onValidate,
}: {
  selectedTopology: PersistedTopology | null;
  canvasColumns: PersistedTopology["nodes"][];
  selectedNodeExternalId?: string;
  validating: boolean;
  validationError: string | null;
  validationRun: ValidationRunDetail | null;
  onSelectNode?: (nodeExternalId: string) => void;
  onValidate: (planId: string) => void;
}) {
  const [treeFilter, setTreeFilter] = useState("");
  const [expandedNodeIds, setExpandedNodeIds] = useState<string[]>([]);
  const treeRoots = useMemo(() => {
    if (!selectedTopology) {
      return [];
    }

    const childrenByParent = selectedTopology.nodes.reduce<Record<string, PersistedTopology["nodes"]>>(
      (accumulator, node) => {
        const edge = selectedTopology.edges.find(
          (candidate) => candidate.type === "contains" && candidate.target_external_id === node.external_id,
        );
        const parentKey = edge?.source_external_id ?? "root";
        accumulator[parentKey] = [...(accumulator[parentKey] ?? []), node];
        return accumulator;
      },
      {},
    );

    const buildBranch = (parentExternalId: string): TreeNode[] =>
      [...(childrenByParent[parentExternalId] ?? [])]
        .sort((left, right) => left.name.localeCompare(right.name))
        .map((node) => ({
          ...node,
          children: buildBranch(node.external_id),
        }));

    return buildBranch("root");
  }, [selectedTopology]);

  const filteredTreeRoots = useMemo(() => {
    const query = treeFilter.trim().toLowerCase();

    if (!query) {
      return treeRoots;
    }

    const filterBranch = (nodes: TreeNode[]): TreeNode[] =>
      nodes
        .map((node) => {
          const children = filterBranch(node.children);
          const matches =
            node.name.toLowerCase().includes(query) ||
            node.type.toLowerCase().includes(query) ||
            node.external_id.toLowerCase().includes(query);

          if (!matches && children.length === 0) {
            return null;
          }

          return {
            ...node,
            children,
          };
        })
        .filter((node): node is TreeNode => Boolean(node));

    return filterBranch(treeRoots);
  }, [treeFilter, treeRoots]);

  const parentByNodeId = useMemo(() => {
    if (!selectedTopology) {
      return {};
    }

    return selectedTopology.edges.reduce<Record<string, string>>((accumulator, edge) => {
      if (edge.type === "contains") {
        accumulator[edge.target_external_id] = edge.source_external_id;
      }
      return accumulator;
    }, {});
  }, [selectedTopology]);

  const selectedNode = useMemo(() => {
    if (!selectedTopology || !selectedNodeExternalId) {
      return null;
    }
    return selectedTopology.nodes.find((node) => node.external_id === selectedNodeExternalId) ?? null;
  }, [selectedNodeExternalId, selectedTopology]);

  const selectedNodeRelations = useMemo(() => {
    if (!selectedTopology || !selectedNode) {
      return null;
    }

    const containsParentEdge = selectedTopology.edges.find(
      (edge) => edge.type === "contains" && edge.target_external_id === selectedNode.external_id,
    );
    const parentNode = containsParentEdge
      ? selectedTopology.nodes.find((node) => node.external_id === containsParentEdge.source_external_id) ?? null
      : null;

    const childNodes = selectedTopology.edges
      .filter((edge) => edge.type === "contains" && edge.source_external_id === selectedNode.external_id)
      .map((edge) => selectedTopology.nodes.find((node) => node.external_id === edge.target_external_id) ?? null)
      .filter((node): node is PersistedTopology["nodes"][number] => Boolean(node))
      .sort((left, right) => left.name.localeCompare(right.name));

    const inboundEdges = selectedTopology.edges
      .filter((edge) => edge.target_external_id === selectedNode.external_id && edge.type !== "contains")
      .sort((left, right) => left.type.localeCompare(right.type));
    const outboundEdges = selectedTopology.edges
      .filter((edge) => edge.source_external_id === selectedNode.external_id && edge.type !== "contains")
      .sort((left, right) => left.type.localeCompare(right.type));

    return {
      parentNode,
      childNodes,
      inboundEdges,
      outboundEdges,
    };
  }, [selectedNode, selectedTopology]);

  useEffect(() => {
    if (!selectedTopology) {
      return;
    }
    if (!selectedNodeExternalId) {
      const firstNode = filteredTreeRoots[0] ?? treeRoots[0];
      if (firstNode) {
        onSelectNode(firstNode.external_id);
      }
      return;
    }
    if (!selectedTopology.nodes.some((node) => node.external_id === selectedNodeExternalId)) {
      const firstNode = filteredTreeRoots[0] ?? treeRoots[0];
      if (firstNode) {
        onSelectNode(firstNode.external_id);
      }
    }
  }, [filteredTreeRoots, onSelectNode, selectedNodeExternalId, selectedTopology, treeRoots]);

  useEffect(() => {
    setExpandedNodeIds((current) => {
      const next = new Set(current);
      treeRoots.forEach((node) => {
        if (node.children.length > 0) {
          next.add(node.external_id);
        }
      });
      return [...next];
    });
  }, [treeRoots]);

  useEffect(() => {
    if (!selectedNodeExternalId) {
      return;
    }

    setExpandedNodeIds((current) => {
      const next = new Set(current);
      let cursor = parentByNodeId[selectedNodeExternalId];
      while (cursor) {
        next.add(cursor);
        cursor = parentByNodeId[cursor];
      }
      return [...next];
    });
  }, [parentByNodeId, selectedNodeExternalId]);

  function toggleNodeExpansion(nodeExternalId: string) {
    setExpandedNodeIds((current) => {
      const next = new Set(current);
      if (next.has(nodeExternalId)) {
        next.delete(nodeExternalId);
      } else {
        next.add(nodeExternalId);
      }
      return [...next];
    });
  }

  function renderTree(nodes: TreeNode[]): ReactNode {
    return (
      <ul className="treeList">
        {nodes.map((node) => (
          <li key={node.id}>
            <div className="treeNodeRow">
              {node.children.length > 0 ? (
                <button
                  type="button"
                  className="treeToggleButton"
                  onClick={() => {
                    toggleNodeExpansion(node.external_id);
                  }}
                  aria-label={expandedNodeIds.includes(node.external_id) || treeFilter.trim() ? "Collapse branch" : "Expand branch"}
                >
                  {expandedNodeIds.includes(node.external_id) || treeFilter.trim() ? "−" : "+"}
                </button>
              ) : (
                <span className="treeToggleSpacer" />
              )}

              <button
                type="button"
                className={`treeNodeButton ${selectedNodeExternalId === node.external_id ? "treeNodeButtonActive" : ""}`}
                onClick={() => {
                  onSelectNode(node.external_id);
                }}
              >
                <span className="treeNodeType">{node.type}</span>
                <strong>{node.name}</strong>
                <span className="treeNodeId">{node.external_id}</span>
              </button>
            </div>
            {node.children.length > 0 && (treeFilter.trim() || expandedNodeIds.includes(node.external_id))
              ? renderTree(node.children)
              : null}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section className="panel canvasPanel">
      <div className="formHeader">
        <div>
          <h2>Topology Canvas</h2>
          <p>Rendered from the persisted graph for the selected topology plan.</p>
        </div>
        <div className={`status ${selectedTopology ? "ok" : "warn"}`}>
          {selectedTopology ? `${selectedTopology.nodes.length} nodes loaded` : "No topology selected"}
        </div>
      </div>

      {selectedTopology ? (
        <>
          <div className="canvasHeader">
            <div>
              <strong>{selectedTopology.name}</strong>
              <p>
                {selectedTopology.source_type} topology · version {selectedTopology.version} ·{" "}
                {selectedTopology.edges.length} relationships
              </p>
            </div>
            <div className="canvasMeta">
              <span>Status: {selectedTopology.status}</span>
              <span>Nodes: {selectedTopology.nodes.length}</span>
              <span>Edges: {selectedTopology.edges.length}</span>
            </div>
          </div>

          <div className="validationToolbar">
            <button
              type="button"
              className="secondaryButton"
              disabled={validating}
              onClick={() => {
                onValidate(selectedTopology.id);
              }}
            >
              {validating ? "Validating Topology..." : "Run Topology Validation"}
            </button>
            <p>
              Uses `POST /api/v1/topology-plans/{'{plan_id}'}/validate` and displays the persisted validation issues
              for the selected topology.
            </p>
          </div>

          {validationError ? (
            <div className="callout warnBox">
              <h3>Validation Error</h3>
              <p>{validationError}</p>
            </div>
          ) : null}

          {validationRun ? (
            <div className="validationPanel">
              <div className="validationSummary">
                <div className="validationStat">
                  <strong>{String(validationRun.summary.errors ?? 0)}</strong>
                  <span>Errors</span>
                </div>
                <div className="validationStat">
                  <strong>{String(validationRun.summary.warnings ?? 0)}</strong>
                  <span>Warnings</span>
                </div>
                <div className="validationStat">
                  <strong>{validationRun.issues.length}</strong>
                  <span>Total Issues</span>
                </div>
              </div>

              <div className="callout">
                <h3>Validation Run</h3>
                <p>
                  Scope: {validationRun.validation_scope} · Status: {validationRun.status} · Run ID: {validationRun.id}
                </p>
                <p>Completed: {validationRun.completed_at ? formatUtcTimestamp(validationRun.completed_at) : "Pending"}</p>
              </div>

              <div className="callout">
                <h3>Validation Issues</h3>
                {validationRun.issues.length > 0 ? (
                  <div className="issueList">
                    {validationRun.issues.map((issue) => (
                      <article className={`issueCard issue-${issue.severity}`} key={issue.id}>
                        <div className="issueHeader">
                          <span className="issueSeverity">{issue.severity}</span>
                          <strong>{issue.code}</strong>
                        </div>
                        <p>{issue.message}</p>
                        {issue.node_external_id ? <p>Node: {issue.node_external_id}</p> : null}
                        {issue.remediation ? <p>Remediation: {issue.remediation}</p> : null}
                      </article>
                    ))}
                  </div>
                ) : (
                  <p>No issues were reported for this topology validation run.</p>
                )}
              </div>
            </div>
          ) : null}

          <div className="topologyExplorer">
            <aside className="topologyTreePanel">
              <div className="selectionHeader">
                <h3>Hierarchy Tree</h3>
                <span className="status ok">{selectedTopology.nodes.length} objects</span>
              </div>
              <div className="field compactField treeSearchField">
                <label htmlFor="topologyTreeFilter">Search Tree</label>
                <input
                  id="topologyTreeFilter"
                  type="search"
                  placeholder="Filter by name, type, or ID"
                  value={treeFilter}
                  onChange={(event) => {
                    setTreeFilter(event.target.value);
                  }}
                />
              </div>
              {filteredTreeRoots.length > 0 ? (
                renderTree(filteredTreeRoots)
              ) : treeRoots.length > 0 ? (
                <p>No tree nodes matched the current filter.</p>
              ) : (
                <p>No hierarchy nodes found for this topology.</p>
              )}
            </aside>

            <div className="topologyCanvasStack">
              <div className="callout">
                <h3>Selected Node</h3>
                {selectedNode ? (
                  <>
                    <div className="inspectorGrid">
                      <div className="inspectorStat">
                        <span>Name</span>
                        <strong>{selectedNode.name}</strong>
                      </div>
                      <div className="inspectorStat">
                        <span>Type</span>
                        <strong>{selectedNode.type}</strong>
                      </div>
                      <div className="inspectorStat">
                        <span>External ID</span>
                        <strong>{selectedNode.external_id}</strong>
                      </div>
                      <div className="inspectorStat">
                        <span>Parent</span>
                        <strong>{selectedNodeRelations?.parentNode?.name ?? "Root"}</strong>
                      </div>
                      <div className="inspectorStat">
                        <span>Children</span>
                        <strong>{selectedNodeRelations?.childNodes.length ?? 0}</strong>
                      </div>
                      <div className="inspectorStat">
                        <span>Linked Edges</span>
                        <strong>
                          {(selectedNodeRelations?.inboundEdges.length ?? 0) + (selectedNodeRelations?.outboundEdges.length ?? 0)}
                        </strong>
                      </div>
                    </div>

                    <div className="inspectorLists">
                      <div className="callout">
                        <h3>Children</h3>
                        {selectedNodeRelations && selectedNodeRelations.childNodes.length > 0 ? (
                          <ul>
                            {selectedNodeRelations.childNodes.map((child) => (
                              <li key={child.id}>
                                {child.name} · {child.type}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p>No child nodes under this object.</p>
                        )}
                      </div>

                      <div className="callout">
                        <h3>Relationships</h3>
                        {selectedNodeRelations &&
                        (selectedNodeRelations.inboundEdges.length > 0 || selectedNodeRelations.outboundEdges.length > 0) ? (
                          <div className="issueList">
                            {selectedNodeRelations.outboundEdges.map((edge) => (
                              <article className="issueCard" key={edge.id}>
                                <div className="issueHeader">
                                  <span className="issueSeverity">outbound</span>
                                  <strong>{edge.type}</strong>
                                </div>
                                <p>{edge.source_external_id} → {edge.target_external_id}</p>
                              </article>
                            ))}
                            {selectedNodeRelations.inboundEdges.map((edge) => (
                              <article className="issueCard" key={edge.id}>
                                <div className="issueHeader">
                                  <span className="issueSeverity">inbound</span>
                                  <strong>{edge.type}</strong>
                                </div>
                                <p>{edge.source_external_id} → {edge.target_external_id}</p>
                              </article>
                            ))}
                          </div>
                        ) : (
                          <p>No non-containment relationships are attached to this node.</p>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <p>Select a node in the tree or canvas to inspect it.</p>
                )}
              </div>

              <div className="canvasSurface">
                {canvasColumns.map((column, index) => (
                  <div className="canvasLane" key={`lane-${index}`}>
                    <div className="laneLabel">Level {index + 1}</div>
                    <div className="laneNodes">
                      {column.map((node) => (
                        <button
                          type="button"
                          className={`nodeCard node-${node.type} ${
                            selectedNodeExternalId === node.external_id ? "nodeCardActive" : ""
                          }`}
                          key={node.id}
                          onClick={() => {
                            onSelectNode(node.external_id);
                          }}
                        >
                          <span className="nodeType">{node.type}</span>
                          <strong>{node.name}</strong>
                          <p>{node.external_id}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="callout">
          <h3>Canvas Empty</h3>
          <p>Select or create a persisted topology in the current ownership context to render it here.</p>
        </div>
      )}
    </section>
  );
}
