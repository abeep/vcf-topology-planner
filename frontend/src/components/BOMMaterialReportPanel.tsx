import React, { useMemo } from 'react';
import '../styles/bomMaterialReportPanel.css';

interface BOMComponent {
  type: string;
  quantity: number;
  version: string;
  costPerUnit: number;
}

interface BOMMaterialReportPanelProps {
  components: BOMComponent[];
  title?: string;
  onClose?: () => void;
}

const COST_MAPPING: Record<string, number> = {
  'sddc-manager': 5000,
  'vcenter': 3000,
  'nsx-manager': 4500,
  'host': 1500,
  'nsx-edge': 2000,
  'license-server': 1000,
};

// Helper function to export as Excel (CSV format)
const exportAsExcel = (components: BOMComponent[], title: string) => {
  const categorized: Record<string, { quantity: number; unitCost: number; totalCost: number }> = {};
  let totalCost = 0;

  for (const comp of components) {
    const unitCost = COST_MAPPING[comp.type] || 0;
    const totalCompCost = comp.quantity * unitCost;

    categorized[comp.type] = {
      quantity: (categorized[comp.type]?.quantity || 0) + comp.quantity,
      unitCost,
      totalCost: ((categorized[comp.type]?.totalCost || 0) + totalCompCost),
    };

    totalCost += totalCompCost;
  }

  // Create CSV content
  let csv = `${title}\n`;
  csv += `Report Generated: ${new Date().toISOString()}\n\n`;
  csv += 'Component Type,Quantity,Unit Cost,Total Cost\n';
  
  for (const [type, data] of Object.entries(categorized)) {
    csv += `"${type}",${data.quantity},"$${data.unitCost}","$${data.totalCost}"\n`;
  }
  
  csv += `\n"Total","","","$${totalCost}"\n`;

  // Download CSV
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bom-report-${Date.now()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
};

// Helper function to export as PDF (simple text-based)
const exportAsPDF = (components: BOMComponent[], title: string) => {
  const categorized: Record<string, { quantity: number; unitCost: number; totalCost: number }> = {};
  let totalCost = 0;

  for (const comp of components) {
    const unitCost = COST_MAPPING[comp.type] || 0;
    const totalCompCost = comp.quantity * unitCost;

    categorized[comp.type] = {
      quantity: (categorized[comp.type]?.quantity || 0) + comp.quantity,
      unitCost,
      totalCost: ((categorized[comp.type]?.totalCost || 0) + totalCompCost),
    };

    totalCost += totalCompCost;
  }

  // Create simple PDF-like text content (actual PDF would require @react-pdf/renderer)
  let content = `${title}\n`;
  content += `Generated: ${new Date().toISOString()}\n`;
  content += `${'='.repeat(60)}\n\n`;
  content += 'COMPONENT BREAKDOWN\n';
  content += `${'─'.repeat(60)}\n`;
  content += 'Component Type          Qty    Unit Cost    Total Cost\n';
  content += `${'─'.repeat(60)}\n`;
  
  for (const [type, data] of Object.entries(categorized)) {
    const typeName = type.padEnd(23);
    const qty = String(data.quantity).padStart(5);
    const unitCost = `$${data.unitCost}`.padStart(12);
    const totalCost = `$${data.totalCost}`.padStart(13);
    content += `${typeName}${qty}${unitCost}${totalCost}\n`;
  }
  
  content += `${'─'.repeat(60)}\n`;
  content += `${'GRAND TOTAL'.padEnd(23)}${String(components.reduce((s, c) => s + c.quantity, 0)).padStart(5)}${' '.padStart(12)}$${totalCost}\n`;
  content += `${'═'.repeat(60)}\n`;

  // Download as text file (serves as PDF placeholder)
  const blob = new Blob([content], { type: 'text/plain' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bom-report-${Date.now()}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
};

export const BOMMaterialReportPanel: React.FC<BOMMaterialReportPanelProps> = ({
  components,
  title = 'Bill of Materials Report',
  onClose,
}) => {
  const report = useMemo(() => {
    const categorized: Record<string, { quantity: number; unitCost: number; totalCost: number }> = {};
    let totalCost = 0;
    let totalQuantity = 0;

    for (const comp of components) {
      const unitCost = COST_MAPPING[comp.type] || 0;
      const totalCompCost = comp.quantity * unitCost;

      categorized[comp.type] = {
        quantity: (categorized[comp.type]?.quantity || 0) + comp.quantity,
        unitCost,
        totalCost: ((categorized[comp.type]?.totalCost || 0) + totalCompCost),
      };

      totalCost += totalCompCost;
      totalQuantity += comp.quantity;
    }

    return {
      categorized,
      totalCost,
      totalQuantity,
      summary: {
        hardware: Math.round(totalCost * 0.6),
        software: Math.round(totalCost * 0.3),
        licensing: Math.round(totalCost * 0.1),
      },
    };
  }, [components]);

  const handleCopyToClipboard = () => {
    const text = `${title}\n\n${Object.entries(report.categorized)
      .map(([type, data]) => `${type}: ${data.quantity}x @ $${data.unitCost} = $${data.totalCost.toLocaleString()}`)
      .join('\n')}\n\nTotal: $${report.totalCost.toLocaleString()}`;
    
    navigator.clipboard.writeText(text);
    alert('Report copied to clipboard!');
  };

  return (
    <div className="bomrp-panel">
      <div className="bomrp-header">
        <h2 className="bomrp-title">{title}</h2>
        {onClose && (
          <button className="bomrp-close-btn" onClick={onClose} type="button">
            ✕
          </button>
        )}
      </div>

      <div className="bomrp-content">
        {/* Summary Cards */}
        <div className="bomrp-summary">
          <div className="bomrp-summary-card">
            <div className="bomrp-summary-label">Total Components</div>
            <div className="bomrp-summary-value">{report.totalQuantity}</div>
          </div>
          <div className="bomrp-summary-card">
            <div className="bomrp-summary-label">Total Cost</div>
            <div className="bomrp-summary-value">${(report.totalCost / 1000).toFixed(1)}K</div>
          </div>
          <div className="bomrp-summary-card">
            <div className="bomrp-summary-label">Avg. Unit Cost</div>
            <div className="bomrp-summary-value">${(report.totalCost / report.totalQuantity / 1000).toFixed(1)}K</div>
          </div>
        </div>

        {/* Detailed Table */}
        <div className="bomrp-table-wrapper">
          <h3 className="bomrp-section-title">Component Breakdown</h3>
          <table className="bomrp-table">
            <thead>
              <tr>
                <th>Component Type</th>
                <th className="bomrp-text-right">Quantity</th>
                <th className="bomrp-text-right">Unit Cost</th>
                <th className="bomrp-text-right">Total Cost</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(report.categorized).map(([type, data]) => (
                <tr key={type}>
                  <td className="bomrp-component-type">{type}</td>
                  <td className="bomrp-text-right">{data.quantity}</td>
                  <td className="bomrp-text-right">${data.unitCost.toLocaleString()}</td>
                  <td className="bomrp-text-right bomrp-cell-total">
                    ${data.totalCost.toLocaleString()}
                  </td>
                </tr>
              ))}
              <tr className="bomrp-table-row-total">
                <td colSpan={3} className="bomrp-text-right">
                  <strong>Grand Total</strong>
                </td>
                <td className="bomrp-text-right bomrp-cell-total">
                  <strong>${report.totalCost.toLocaleString()}</strong>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Cost Breakdown */}
        <div className="bomrp-cost-breakdown">
          <h3 className="bomrp-section-title">Cost Distribution</h3>
          <div className="bomrp-breakdown-items">
            <div className="bomrp-breakdown-item">
              <div className="bomrp-breakdown-label">
                <span className="bomrp-breakdown-color bomrp-color-hardware" />
                Hardware
              </div>
              <div className="bomrp-breakdown-value">${(report.summary.hardware / 1000).toFixed(1)}K (60%)</div>
            </div>
            <div className="bomrp-breakdown-item">
              <div className="bomrp-breakdown-label">
                <span className="bomrp-breakdown-color bomrp-color-software" />
                Software
              </div>
              <div className="bomrp-breakdown-value">${(report.summary.software / 1000).toFixed(1)}K (30%)</div>
            </div>
            <div className="bomrp-breakdown-item">
              <div className="bomrp-breakdown-label">
                <span className="bomrp-breakdown-color bomrp-color-licensing" />
                Licensing
              </div>
              <div className="bomrp-breakdown-value">${(report.summary.licensing / 1000).toFixed(1)}K (10%)</div>
            </div>
          </div>
        </div>

        {/* Licensing Summary */}
        <div className="bomrp-licensing">
          <h3 className="bomrp-section-title">Licensing Information</h3>
          <ul className="bomrp-licensing-list">
            <li><strong>Licensing Model:</strong> Per-component basis</li>
            <li><strong>Total Licensed Components:</strong> {report.totalQuantity}</li>
            <li><strong>License Server Allocation:</strong> Based on topology configuration</li>
            <li><strong>Renewal Recommended:</strong> Annually</li>
          </ul>
        </div>
      </div>

      {/* Actions */}
      <div className="bomrp-actions">
        <button
          className="bomrp-btn bomrp-btn-secondary"
          onClick={handleCopyToClipboard}
          type="button"
        >
          📋 Copy to Clipboard
        </button>
        <button
          className="bomrp-btn bomrp-btn-secondary"
          onClick={() => exportAsExcel(components, title)}
          type="button"
        >
          📊 Export Excel
        </button>
        <button
          className="bomrp-btn bomrp-btn-primary"
          onClick={() => exportAsPDF(components, title)}
          type="button"
        >
          📄 Export PDF
        </button>
      </div>
    </div>
  );
};
