import { useCallback, useEffect, useState } from "react";

import { fetchTopologyPlans, type TopologyPlanRead } from "../lib/api/topologyPlans";

type Props = {
  onOpenCanvas: (plan: TopologyPlanRead | null) => void;
};

export function TopologyPlansSummary({ onOpenCanvas }: Props) {
  const [plans, setPlans] = useState<TopologyPlanRead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchTopologyPlans({})
      .then((list) => {
        setPlans(list);
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : String(e));
        setPlans([]);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="topologySummary">
      <header className="topologySummaryHeader">
        <div>
          <h1 className="topologySummaryTitle">Topology plans</h1>
          <p className="topologySummarySub">
            Choose a plan to open in the <strong>canvas</strong> editor, or start from a blank demo canvas.
          </p>
        </div>
        <div className="topologySummaryActions">
          <button type="button" className="topologySummaryBtnGhost" onClick={load} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
          <button type="button" className="topologySummaryBtnPrimary" onClick={() => onOpenCanvas(null)}>
            Open blank canvas
          </button>
        </div>
      </header>

      {error ? (
        <div className="topologySummaryError" role="alert">
          <p>
            <strong>Could not load plans.</strong> {error}
          </p>
          <p className="topologySummaryErrorHint">
            Start the API (e.g. <code>uvicorn</code> on port 8000), ensure PostgreSQL is up and schema is applied, then
            click Refresh. Static page: <a href="/topologies.html">/topologies.html</a>
          </p>
        </div>
      ) : null}

      <div className="topologySummaryTableWrap">
        <table className="topologySummaryTable" aria-label="Topology plans">
          <thead>
            <tr>
              <th>Name</th>
              <th>Status</th>
              <th>Version</th>
              <th>Source</th>
              <th>Plan ID</th>
              <th>Open</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="topologySummaryEmpty">
                  Loading…
                </td>
              </tr>
            ) : plans.length === 0 ? (
              <tr>
                <td colSpan={6} className="topologySummaryEmpty">
                  No topology plans yet. Use the API, seed data, or open a blank canvas.
                </td>
              </tr>
            ) : (
              plans.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    {p.description ? (
                      <div className="topologySummaryDesc">{p.description.length > 120 ? `${p.description.slice(0, 117)}…` : p.description}</div>
                    ) : null}
                  </td>
                  <td>{p.status}</td>
                  <td>{p.version}</td>
                  <td>{p.source_type}</td>
                  <td className="topologySummaryMono" title={p.id}>
                    {p.id}
                  </td>
                  <td>
                    <button type="button" className="topologySummaryLinkBtn" onClick={() => onOpenCanvas(p)}>
                      Canvas
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p className="topologySummaryFoot">{!loading && !error ? `${plans.length} plan${plans.length === 1 ? "" : "s"}` : null}</p>
    </div>
  );
}
