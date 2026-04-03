import React, { useState, useMemo } from 'react';
import '../styles/topologyDefinitionPage.css';

interface ComponentRow {
  id: string;
  type: 'sddc-manager' | 'vcenter' | 'nsx-manager' | 'host' | 'nsx-edge' | 'license-server';
  name: string;
  quantity: number;
  version: string;
  status: 'draft' | 'defined' | 'active';
}

interface WorkloadDomain {
  id: string;
  name: string;
  clusters: ClusterInfo[];
}

interface ClusterInfo {
  id: string;
  name: string;
  hostCount: number;
}

interface BOMSummary {
  totalComponents: number;
  workloadDomains: number;
  clusters: number;
  estimatedCost?: number;
}

const COMPONENT_TYPES = [
  { id: 'sddc-manager', label: 'SDDC Manager', defaultVersion: '5.1.0' },
  { id: 'vcenter', label: 'vCenter Server', defaultVersion: '8.0.0' },
  { id: 'nsx-manager', label: 'NSX Manager', defaultVersion: '4.1.0' },
  { id: 'host', label: 'ESXi Host', defaultVersion: '8.0.0' },
  { id: 'nsx-edge', label: 'NSX Edge', defaultVersion: '4.1.0' },
  { id: 'license-server', label: 'License Server', defaultVersion: '2.0.0' },
];

const COST_MAPPING: Record<string, number> = {
  'sddc-manager': 5000,
  'vcenter': 3000,
  'nsx-manager': 4500,
  'host': 1500,
  'nsx-edge': 2000,
  'license-server': 1000,
};

export const TopologyDefinitionPage: React.FC<{
  onNext?: (definition: any) => void;
  onCancel?: () => void;
  onSave?: (definition: any, name: string) => void;
}> = ({ onNext, onCancel, onSave }) => {
  const [vcfVersion, setVcfVersion] = useState('9.0');
  const [components, setComponents] = useState<ComponentRow[]>([
    { id: '1', type: 'sddc-manager', name: 'SDDC Manager 1', quantity: 1, version: '5.1.0', status: 'defined' },
    { id: '2', type: 'vcenter', name: 'vCenter 1', quantity: 1, version: '8.0.0', status: 'defined' },
  ]);
  const [workloadDomains, setWorkloadDomains] = useState<WorkloadDomain[]>([
    {
      id: '1',
      name: 'Domain 1',
      clusters: [
        { id: '1', name: 'Cluster 1', hostCount: 4 },
      ],
    },
  ]);
  const [showPreview, setShowPreview] = useState(false);
  const [newComponentType, setNewComponentType] = useState('host');
  const [saveName, setSaveName] = useState('');
  const [showSaveDialog, setShowSaveDialog] = useState(false);

  const bomSummary = useMemo<BOMSummary>(() => {
    const totalComponents = components.reduce((sum, c) => sum + c.quantity, 0);
    const totalCost = components.reduce(
      (sum, c) => sum + (c.quantity * (COST_MAPPING[c.type] || 0)),
      0
    );
    return {
      totalComponents,
      workloadDomains: workloadDomains.length,
      clusters: workloadDomains.reduce((sum, wd) => sum + wd.clusters.length, 0),
      estimatedCost: totalCost,
    };
  }, [components, workloadDomains]);

  const handleAddComponent = () => {
    const newComponent: ComponentRow = {
      id: `comp-${Date.now()}`,
      type: newComponentType as ComponentRow['type'],
      name: `New ${newComponentType}`,
      quantity: 1,
      version: COMPONENT_TYPES.find(ct => ct.id === newComponentType)?.defaultVersion || '1.0.0',
      status: 'draft',
    };
    setComponents([...components, newComponent]);
  };

  const handleSaveDefinition = async () => {
    if (!saveName.trim()) {
      alert('Please enter a name for this topology');
      return;
    }
    
    if (onSave) {
      try {
        await onSave({ components, workloadDomains, vcfVersion }, saveName);
        setShowSaveDialog(false);
        setSaveName('');
      } catch (err) {
        alert(`Failed to save: ${err instanceof Error ? err.message : 'Unknown error'}`);
      }
    }
  };

  const handleDeleteComponent = (id: string) => {
    setComponents(components.filter(c => c.id !== id));
  };

  const handleUpdateComponent = (id: string, updates: Partial<ComponentRow>) => {
    setComponents(components.map(c => (c.id === id ? { ...c, ...updates } : c)));
  };

  const handleAddWorkloadDomain = () => {
    const newDomain: WorkloadDomain = {
      id: `wd-${Date.now()}`,
      name: `Domain ${workloadDomains.length + 1}`,
      clusters: [],
    };
    setWorkloadDomains([...workloadDomains, newDomain]);
  };

  const handleAddCluster = (domainId: string) => {
    setWorkloadDomains(
      workloadDomains.map(wd => {
        if (wd.id === domainId) {
          return {
            ...wd,
            clusters: [
              ...wd.clusters,
              {
                id: `cl-${Date.now()}`,
                name: `Cluster ${wd.clusters.length + 1}`,
                hostCount: 4,
              },
            ],
          };
        }
        return wd;
      })
    );
  };

  const handleDeleteWorkloadDomain = (id: string) => {
    setWorkloadDomains(workloadDomains.filter(wd => wd.id !== id));
  };

  return (
    <div className="tdp-root">
      <header className="tdp-header">
        <div>
          <h1 className="tdp-title">Topology Definition</h1>
          <p className="tdp-subtitle">Define your VCF infrastructure components</p>
        </div>
        <div className="tdp-header-version">
          <label className="tdp-version-label">
            VCF Stack Version
            <select
              className="tdp-version-select"
              value={vcfVersion}
              onChange={(e) => setVcfVersion(e.target.value)}
            >
              <option value="9.0">VCF 9.0</option>
              <option value="9.1">VCF 9.1</option>
              <option value="8.6">VCF 8.6</option>
            </select>
          </label>
        </div>
      </header>

      <div className="tdp-content">
        {/* BOM Summary Card */}
        <aside className="tdp-bom-summary">
          <h3 className="tdp-bom-title">Bill of Materials Summary</h3>
          <div className="tdp-bom-stats">
            <div className="tdp-bom-stat">
              <div className="tdp-bom-stat-label">Total Components</div>
              <div className="tdp-bom-stat-value">{bomSummary.totalComponents}</div>
            </div>
            <div className="tdp-bom-stat">
              <div className="tdp-bom-stat-label">Workload Domains</div>
              <div className="tdp-bom-stat-value">{bomSummary.workloadDomains}</div>
            </div>
            <div className="tdp-bom-stat">
              <div className="tdp-bom-stat-label">Clusters</div>
              <div className="tdp-bom-stat-value">{bomSummary.clusters}</div>
            </div>
            {bomSummary.estimatedCost !== undefined && (
              <div className="tdp-bom-stat">
                <div className="tdp-bom-stat-label">Est. Cost</div>
                <div className="tdp-bom-stat-value">${(bomSummary.estimatedCost / 1000).toFixed(1)}K</div>
              </div>
            )}
          </div>

          <div className="tdp-bom-components">
            <h4 className="tdp-bom-components-title">Components by Type</h4>
            <ul className="tdp-bom-components-list">
              {components.map(comp => (
                <li key={comp.id} className="tdp-bom-component-item">
                  <span className="tdp-bom-component-type">{comp.type}</span>
                  <span className="tdp-bom-component-qty">×{comp.quantity}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Main Content */}
        <main className="tdp-main">
          {/* Components Section */}
          <section className="tdp-section">
            <h2 className="tdp-section-title">Components</h2>
            <div className="tdp-table-wrapper">
              <table className="tdp-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Name</th>
                    <th>Qty</th>
                    <th>Version</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {components.map(comp => (
                    <tr key={comp.id} className={`tdp-table-row tdp-row-${comp.status}`}>
                      <td className="tdp-table-type">{comp.type}</td>
                      <td>
                        <input
                          type="text"
                          className="tdp-input"
                          value={comp.name}
                          onChange={(e) => handleUpdateComponent(comp.id, { name: e.target.value })}
                        />
                      </td>
                      <td className="tdp-table-qty">
                        <input
                          type="number"
                          className="tdp-input tdp-input-number"
                          value={comp.quantity}
                          min={1}
                          onChange={(e) => handleUpdateComponent(comp.id, { quantity: Number(e.target.value) })}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          className="tdp-input"
                          value={comp.version}
                          onChange={(e) => handleUpdateComponent(comp.id, { version: e.target.value })}
                        />
                      </td>
                      <td>
                        <select
                          className="tdp-select"
                          value={comp.status}
                          onChange={(e) => handleUpdateComponent(comp.id, { status: e.target.value as any })}
                        >
                          <option value="draft">Draft</option>
                          <option value="defined">Defined</option>
                          <option value="active">Active</option>
                        </select>
                      </td>
                      <td className="tdp-table-actions">
                        <button
                          className="tdp-btn-small tdp-btn-danger"
                          onClick={() => handleDeleteComponent(comp.id)}
                          title="Delete component"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="tdp-add-component">
              <select
                className="tdp-select"
                value={newComponentType}
                onChange={(e) => setNewComponentType(e.target.value)}
              >
                {COMPONENT_TYPES.map(ct => (
                  <option key={ct.id} value={ct.id}>{ct.label}</option>
                ))}
              </select>
              <button
                className="tdp-btn tdp-btn-secondary"
                onClick={handleAddComponent}
              >
                + Add Component
              </button>
            </div>
          </section>

          {/* Workload Domains Section */}
          <section className="tdp-section">
            <div className="tdp-section-header">
              <h2 className="tdp-section-title">Workload Domains</h2>
              <button
                className="tdp-btn tdp-btn-secondary"
                onClick={handleAddWorkloadDomain}
              >
                + Add Domain
              </button>
            </div>

            <div className="tdp-domains-grid">
              {workloadDomains.map(domain => (
                <div key={domain.id} className="tdp-domain-card">
                  <div className="tdp-domain-header">
                    <input
                      type="text"
                      className="tdp-input tdp-domain-name"
                      value={domain.name}
                      onChange={(e) => {
                        setWorkloadDomains(
                          workloadDomains.map(wd =>
                            wd.id === domain.id ? { ...wd, name: e.target.value } : wd
                          )
                        );
                      }}
                    />
                    <button
                      className="tdp-btn-small tdp-btn-danger"
                      onClick={() => handleDeleteWorkloadDomain(domain.id)}
                      title="Delete domain"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="tdp-clusters-list">
                    {domain.clusters.map(cluster => (
                      <div key={cluster.id} className="tdp-cluster-item">
                        <span className="tdp-cluster-name">{cluster.name}</span>
                        <span className="tdp-cluster-hosts">{cluster.hostCount} hosts</span>
                      </div>
                    ))}
                  </div>

                  <button
                    className="tdp-btn tdp-btn-small tdp-btn-secondary"
                    onClick={() => handleAddCluster(domain.id)}
                  >
                    + Add Cluster
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Live Preview Toggle */}
          <div className="tdp-preview-toggle">
            <label className="tdp-checkbox-label">
              <input
                type="checkbox"
                checked={showPreview}
                onChange={(e) => setShowPreview(e.target.checked)}
              />
              Show live preview
            </label>
          </div>

          {/* Action Buttons */}
          <div className="tdp-actions">
            <button
              className="tdp-btn tdp-btn-secondary"
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              className="tdp-btn tdp-btn-secondary"
              onClick={() => setShowSaveDialog(true)}
              title="Save topology definition"
            >
              💾 Save Definition
            </button>
            <button
              className="tdp-btn tdp-btn-primary"
              onClick={() => {
                console.log("Next button clicked", { components, workloadDomains, vcfVersion });
                if (onNext) {
                  onNext({ components, workloadDomains, vcfVersion });
                } else {
                  console.error("onNext handler not provided!");
                  alert("Navigation handler not configured");
                }
              }}
            >
              Next: Visualize →
            </button>
          </div>
        </main>
      </div>

      {/* Save Dialog */}
      {showSaveDialog && (
        <div className="tdp-modal-overlay" onClick={() => setShowSaveDialog(false)}>
          <div className="tdp-modal" onClick={(e) => e.stopPropagation()}>
            <div className="tdp-modal-header">
              <h3>Save Topology Definition</h3>
              <button
                className="tdp-modal-close"
                onClick={() => setShowSaveDialog(false)}
              >
                ✕
              </button>
            </div>
            <div className="tdp-modal-content">
              <label className="tdp-label">Definition Name</label>
              <input
                type="text"
                className="tdp-input"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="e.g., VCF 9.0 Standard Setup"
                autoFocus
              />
            </div>
            <div className="tdp-modal-actions">
              <button
                className="tdp-btn tdp-btn-secondary"
                onClick={() => setShowSaveDialog(false)}
              >
                Cancel
              </button>
              <button
                className="tdp-btn tdp-btn-primary"
                onClick={handleSaveDefinition}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
