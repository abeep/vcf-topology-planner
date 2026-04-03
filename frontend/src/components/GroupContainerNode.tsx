import React, { useState, useCallback } from 'react';
import { Handle, Position, useReactFlow } from 'reactflow';
import '../styles/groupContainerNode.css';

interface GroupContainerNodeProps {
  id: string;
  data: {
    label?: string;
    memberCount?: number;
    members?: string[];
  };
  selected?: boolean;
}

export const GroupContainerNode: React.FC<GroupContainerNodeProps> = ({
  id,
  data,
  selected,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { getNode, setNodes } = useReactFlow();

  const memberCount = data.memberCount || 0;
  const label = data.label || 'Group';

  const handleToggleExpand = useCallback(() => {
    setIsExpanded(!isExpanded);
    
    // Update node visual state
    const node = getNode(id);
    if (node) {
      setNodes(nodes => 
        nodes.map(n => 
          n.id === id 
            ? {
                ...n,
                data: {
                  ...n.data,
                  isExpanded: !isExpanded,
                },
                style: {
                  ...n.style,
                  height: !isExpanded ? 300 : 80,
                },
              }
            : n
        )
      );
    }
  }, [id, isExpanded, getNode, setNodes]);

  return (
    <div className={`gcn-container ${isExpanded ? 'gcn-expanded' : ''} ${selected ? 'gcn-selected' : ''}`}>
      <Handle type="target" position={Position.Top} />
      
      <div className="gcn-header">
        <button
          className="gcn-toggle-btn"
          onClick={handleToggleExpand}
          title={isExpanded ? 'Collapse group' : 'Expand group'}
        >
          {isExpanded ? '▼' : '▶'}
        </button>
        <div className="gcn-title">
          <div className="gcn-label">{label}</div>
          <div className="gcn-count">({memberCount})</div>
        </div>
      </div>

      {isExpanded && (
        <div className="gcn-members">
          <div className="gcn-members-placeholder">
            {memberCount} members
            {memberCount > 0 && (
              <div className="gcn-members-list-stub">
                Click to view members in detail panel
              </div>
            )}
          </div>
        </div>
      )}

      <Handle type="source" position={Position.Bottom} />
    </div>
  );
};
