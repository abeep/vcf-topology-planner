import React, { useEffect, useState } from 'react';
import { fetchTopologyPlans } from '../lib/api/topologyPlans';
import '../styles/topologyListPage.css';

interface TopologyPlan {
  id: string;
  name: string;
  description: string | null;
  status: string;
  source_type: string;
}

export const TopologyListPage: React.FC<{
  onSelect?: (plan: TopologyPlan) => void;
  onNew?: () => void;
  onCancel?: () => void;
}> = ({ onSelect, onNew, onCancel }) => {
  const [plans, setPlans] = useState<TopologyPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadPlans = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await fetchTopologyPlans({
          customer_id: "10000000-0000-0000-0000-000000000001",
          site_id: "10000000-0000-0000-0000-000000000011",
          tenant_id: "10000000-0000-0000-0000-000000000031",
        });
        setPlans(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load topology plans');
      } finally {
        setLoading(false);
      }
    };

    loadPlans();
  }, []);

  return (
    <div className="tlp-root">
      <div className="tlp-header">
        <div>
          <h1 className="tlp-title">Topology Definitions</h1>
          <p className="tlp-subtitle">Select or create a topology definition</p>
        </div>
      </div>

      <div className="tlp-content">
        {loading ? (
          <div className="tlp-loading">Loading topology definitions...</div>
        ) : error ? (
          <div className="tlp-error">
            <p>{error}</p>
            <button className="tlp-btn tlp-btn-secondary" onClick={() => window.location.reload()}>
              Retry
            </button>
          </div>
        ) : plans.length === 0 ? (
          <div className="tlp-empty">
            <p>No topology definitions found.</p>
            <button className="tlp-btn tlp-btn-primary" onClick={onNew}>
              + Create New Definition
            </button>
          </div>
        ) : (
          <div className="tlp-grid">
            {/* Create New Card */}
            <div className="tlp-card tlp-card-new" onClick={onNew}>
              <div className="tlp-card-icon">+</div>
              <div className="tlp-card-title">Create New</div>
              <div className="tlp-card-subtitle">Define a new topology</div>
            </div>

            {/* Plan Cards */}
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="tlp-card"
                onClick={() => onSelect?.(plan)}
              >
                <div className="tlp-card-header">
                  <div className="tlp-card-title">{plan.name}</div>
                  <span className={`tlp-badge tlp-badge-${plan.status}`}>
                    {plan.status}
                  </span>
                </div>
                <div className="tlp-card-description">{plan.description}</div>
                <div className="tlp-card-meta">
                  <span className="tlp-meta-label">Type:</span>
                  <span>{plan.source_type}</span>
                </div>
                <button
                  className="tlp-card-action"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect?.(plan);
                  }}
                >
                  Open →
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="tlp-footer">
        <button className="tlp-btn tlp-btn-secondary" onClick={onCancel}>
          Back
        </button>
      </div>
    </div>
  );
};
