"use client";

import { ChangeEvent } from "react";

import type { Customer, OwnershipContext, PersistedTopology, Site, Tenant } from "../types";

export function OwnershipContextPanel({
  ownershipLoading,
  ownershipError,
  topologyLoading,
  topologyLoadError,
  customers,
  availableSites,
  availableTenants,
  context,
  persistedTopologies,
  topologyFamilies,
  selectedTopology,
  selectedTopologyId,
  selectedTopologyFamily,
  onContextChange,
  onRefreshTopologies,
  onSelectTopologyId,
  onSelectTopologyFamily,
}: {
  ownershipLoading: boolean;
  ownershipError: string | null;
  topologyLoading: boolean;
  topologyLoadError: string | null;
  customers: Customer[];
  availableSites: Site[];
  availableTenants: Tenant[];
  context: OwnershipContext;
  persistedTopologies: PersistedTopology[];
  topologyFamilies: Array<{ name: string; plans: PersistedTopology[] }>;
  selectedTopology: PersistedTopology | null;
  selectedTopologyId: string;
  selectedTopologyFamily: { name: string; plans: PersistedTopology[] } | null;
  onContextChange: (key: keyof OwnershipContext) => (event: ChangeEvent<HTMLSelectElement>) => void;
  onRefreshTopologies: () => void;
  onSelectTopologyId: (value: string) => void;
  onSelectTopologyFamily: (value: string) => void;
}) {
  return (
    <section className="panel contextPanel">
      <div className="formHeader">
        <div>
          <h2>Ownership Context</h2>
          <p>Select the customer, site, and tenant scope used for persisted topology loading.</p>
        </div>
        <div className={`status ${ownershipError ? "warn" : "ok"}`}>
          {ownershipLoading ? "Loading context..." : ownershipError ? "Context unavailable" : "Context ready"}
        </div>
      </div>

      <div className="contextGrid">
        <div className="field">
          <label htmlFor="customerId">Customer</label>
          <select
            id="customerId"
            value={context.customerId}
            onChange={onContextChange("customerId")}
            disabled={ownershipLoading || customers.length === 0}
          >
            <option value="">Select customer</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="siteId">Site</label>
          <select
            id="siteId"
            value={context.siteId}
            onChange={onContextChange("siteId")}
            disabled={ownershipLoading || availableSites.length === 0}
          >
            <option value="">Select site</option>
            {availableSites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="tenantId">Tenant</label>
          <select
            id="tenantId"
            value={context.tenantId}
            onChange={onContextChange("tenantId")}
            disabled={ownershipLoading || availableTenants.length === 0}
          >
            <option value="">Select tenant</option>
            {availableTenants.map((tenant) => (
              <option key={tenant.id} value={tenant.id}>
                {tenant.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {ownershipError ? (
        <div className="callout warnBox">
          <h3>Ownership Load Error</h3>
          <p>{ownershipError}</p>
        </div>
      ) : null}

      <div className="callout">
        <div className="selectionHeader">
          <h3>Save / Load / Version</h3>
          <button
            type="button"
            className="tertiaryButton"
            disabled={topologyLoading || !context.tenantId}
            onClick={onRefreshTopologies}
          >
            {topologyLoading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
        {topologyLoadError ? (
          <p>{topologyLoadError}</p>
        ) : topologyLoading ? (
          <p>Loading persisted topologies for the current scope.</p>
        ) : persistedTopologies.length > 0 ? (
          <>
            <div className="selectionGrid">
              <div className="field compactField">
                <label htmlFor="savedTopology">Saved Topology</label>
                <select
                  id="savedTopology"
                  value={selectedTopology?.name ?? ""}
                  onChange={(event) => {
                    onSelectTopologyFamily(event.target.value);
                  }}
                >
                  <option value="">Select saved topology</option>
                  {topologyFamilies.map((family) => (
                    <option key={family.name} value={family.name}>
                      {family.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field compactField">
                <label htmlFor="savedVersion">Version</label>
                <select
                  id="savedVersion"
                  value={selectedTopologyId}
                  onChange={(event) => {
                    onSelectTopologyId(event.target.value);
                  }}
                  disabled={!selectedTopologyFamily}
                >
                  <option value="">Select version</option>
                  {(selectedTopologyFamily?.plans ?? []).map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      v{plan.version} · {plan.status}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <ul className="topologyList">
              {persistedTopologies.map((plan) => (
                <li key={plan.id}>
                  <button
                    type="button"
                    className={`topologyChip ${selectedTopologyId === plan.id ? "activeChip" : ""}`}
                    onClick={() => {
                      onSelectTopologyId(plan.id);
                    }}
                  >
                    <strong>{plan.name}</strong>
                    <span>
                      v{plan.version} · {plan.source_type} · {plan.nodes.length} nodes / {plan.edges.length} edges
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>No persisted topologies found for the selected context.</p>
        )}
      </div>
    </section>
  );
}
