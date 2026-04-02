"use client";

import { ChangeEvent, FormEvent } from "react";

import type {
  NumberFieldKey,
  OwnershipContext,
  PreviewResponse,
  SaveForm,
  SelectFieldKey,
  TemplateForm,
} from "../types";

const fields: Array<{
  key: NumberFieldKey;
  label: string;
  help: string;
  min?: number;
}> = [
  { key: "siteCount", label: "Sites", help: "Primary and recovery site count.", min: 1 },
  { key: "managementDomainCount", label: "Management Domains", help: "Typically one per deployment.", min: 1 },
  { key: "workloadDomainCount", label: "Workload Domains", help: "Application capacity domains.", min: 1 },
  { key: "clusterCountPerDomain", label: "Clusters Per Domain", help: "Compute clusters generated in each domain.", min: 1 },
  { key: "hostCountPerCluster", label: "Hosts Per Cluster", help: "Physical hosts allocated to each cluster.", min: 1 },
  { key: "vcenterCount", label: "vCenters", help: "Management plane vCenter instances.", min: 1 },
  { key: "vcfOperationsCount", label: "VCF Operations", help: "Operations and monitoring instances.", min: 1 },
];

export function TemplateBuilderPanel({
  form,
  saveForm,
  preview,
  errors,
  loading,
  saving,
  serverError,
  saveError,
  saveSuccess,
  context,
  templatePayload,
  onSubmit,
  onCreatePersistedTopology,
  onNumberChange,
  onSelectChange,
  onSaveFieldChange,
}: {
  form: TemplateForm;
  saveForm: SaveForm;
  preview: PreviewResponse | null;
  errors: string[];
  loading: boolean;
  saving: boolean;
  serverError: string | null;
  saveError: string | null;
  saveSuccess: string | null;
  context: OwnershipContext;
  templatePayload: Record<string, string | number>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCreatePersistedTopology: () => void;
  onNumberChange: (key: NumberFieldKey) => (event: ChangeEvent<HTMLInputElement>) => void;
  onSelectChange: (key: SelectFieldKey) => (event: ChangeEvent<HTMLSelectElement>) => void;
  onSaveFieldChange: (key: keyof SaveForm) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
}) {
  const summary = preview?.summary;
  const graph = preview?.graph;
  const groupedNodes = graph
    ? Object.entries(
        graph.nodes.reduce<Record<string, number>>((accumulator, node) => {
          accumulator[node.type] = (accumulator[node.type] ?? 0) + 1;
          return accumulator;
        }, {}),
      )
    : [];

  return (
    <section className="grid">
      <form className="panel formPanel" onSubmit={onSubmit}>
        <div className="formHeader">
          <div>
            <h2>Template Inputs</h2>
            <p>First implementation for count-based topology generation.</p>
          </div>
          <div className={`status ${errors.length === 0 ? "ok" : "warn"}`}>
            {errors.length === 0 ? "Valid template" : `${errors.length} validation issue${errors.length > 1 ? "s" : ""}`}
          </div>
        </div>

        <div className="field">
          <label htmlFor="topologyType">Topology Type</label>
          <select id="topologyType" value={form.topologyType} onChange={onSelectChange("topologyType")}>
            <option value="single-site">Single-site</option>
            <option value="dual-site">Dual-site</option>
            <option value="stretched-cluster">Stretched-cluster</option>
            <option value="active-passive">Active-passive</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="drMode">DR Mode</label>
          <select id="drMode" value={form.drMode} onChange={onSelectChange("drMode")}>
            <option value="active-passive">Active-passive</option>
            <option value="active-active">Active-active</option>
          </select>
        </div>

        <div className="fields">
          {fields.map((field) => (
            <div className="field" key={field.key}>
              <label htmlFor={field.key}>{field.label}</label>
              <input
                id={field.key}
                type="number"
                min={field.min ?? 1}
                value={form[field.key] as number}
                onChange={onNumberChange(field.key)}
              />
              <p>{field.help}</p>
            </div>
          ))}
        </div>

        <div className="saveSection">
          <div className="field">
            <label htmlFor="topologyName">Topology Name</label>
            <input id="topologyName" type="text" value={saveForm.topologyName} onChange={onSaveFieldChange("topologyName")} />
          </div>

          <div className="field">
            <label htmlFor="topologyDescription">Topology Description</label>
            <textarea
              id="topologyDescription"
              value={saveForm.topologyDescription}
              onChange={onSaveFieldChange("topologyDescription")}
              rows={3}
            />
          </div>
        </div>

        <div className="actions">
          <button type="submit" disabled={loading || saving || errors.length > 0}>
            {loading ? "Generating Preview..." : "Generate Topology Preview"}
          </button>
          <button
            type="button"
            className="secondaryButton"
            disabled={saving || loading || errors.length > 0 || !context.tenantId}
            onClick={onCreatePersistedTopology}
          >
            {saving ? "Saving Topology..." : "Create Persisted Topology"}
          </button>
          <p>
            Uses `POST /api/v1/template-preview` for graph preview and `POST /api/v1/templates/app`
            to persist a topology plan in the selected ownership context.
          </p>
        </div>

        {saveError ? (
          <div className="callout warnBox">
            <h3>Save Error</h3>
            <p>{saveError}</p>
          </div>
        ) : null}

        {saveSuccess ? (
          <div className="callout okBox">
            <h3>Persisted Topology</h3>
            <p>{saveSuccess}</p>
          </div>
        ) : null}
      </form>

      <aside className="panel summaryPanel">
        <h2>Generated Preview</h2>
        <div className="stats">
          <div>
            <strong>{summary?.domain_count ?? "-"}</strong>
            <span>Total Domains</span>
          </div>
          <div>
            <strong>{summary?.cluster_count ?? "-"}</strong>
            <span>Total Clusters</span>
          </div>
          <div>
            <strong>{summary?.host_count ?? "-"}</strong>
            <span>Total Hosts</span>
          </div>
        </div>

        {errors.length > 0 ? (
          <div className="callout warnBox">
            <h3>Validation</h3>
            <ul>
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        ) : serverError ? (
          <div className="callout warnBox">
            <h3>API Error</h3>
            <p>{serverError}</p>
          </div>
        ) : (
          <div className="callout okBox">
            <h3>Ready for template generation</h3>
            <p>
              {summary
                ? `Generated ${summary.total_nodes} nodes and ${summary.total_edges} relationships from the template inputs.`
                : "This input set can drive topology graph generation once the backend preview endpoint is reachable."}
            </p>
          </div>
        )}

        <div className="callout">
          <h3>Suggested Nodes</h3>
          <ul>
            {(preview?.suggested_nodes ?? []).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="callout">
          <h3>Graph Breakdown</h3>
          {groupedNodes.length > 0 ? (
            <ul>
              {groupedNodes.map(([type, count]) => (
                <li key={type}>
                  {type}: {count}
                </li>
              ))}
            </ul>
          ) : (
            <p>No graph preview loaded yet.</p>
          )}
        </div>

        <div className="callout">
          <h3>Generator Notes</h3>
          <ul>
            {(preview?.notes ?? []).map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>

        <div className="callout codeBlock">
          <h3>Template Payload</h3>
          <pre>{JSON.stringify(templatePayload, null, 2)}</pre>
        </div>
      </aside>
    </section>
  );
}
