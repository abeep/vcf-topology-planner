import React, { useState, useRef, useEffect } from 'react';
import { useFilterStore, COMPONENT_CATEGORIES, RELATIONSHIP_EDGE_TYPES } from '../stores/filterStore';
import '../styles/floatingComponentVisibilityPanel.css';

interface DragState {
  isDragging: boolean;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
}

interface ResizeState {
  isResizing: boolean;
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
}

export const FloatingComponentVisibilityPanel: React.FC = () => {
  const {
    visibleComponentTypes,
    visibleEdgeTypes,
    searchTerm,
    isMinimized,
    panelPosition,
    panelSize,
    toggleComponentType,
    toggleComponentCategory,
    setAllComponentTypesVisible,
    setAllComponentTypesHidden,
    toggleEdgeType,
    setSearchTerm,
    toggleMinimized,
    updatePanelPosition,
    updatePanelSize,
    savePreset,
    loadPreset,
    savedPresets,
    currentPresetName,
  } = useFilterStore();

  const panelRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    startX: 0,
    startY: 0,
    offsetX: 0,
    offsetY: 0,
  });
  const [resizeState, setResizeState] = useState<ResizeState>({
    isResizing: false,
    startX: 0,
    startY: 0,
    startWidth: 0,
    startHeight: 0,
  });
  const [presetName, setPresetName] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    () => new Set(Object.keys(COMPONENT_CATEGORIES))
  );

  // Handle dragging
  useEffect(() => {
    if (!dragState.isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const newX = Math.max(0, e.clientX - dragState.offsetX);
      const newY = Math.max(0, e.clientY - dragState.offsetY);
      updatePanelPosition(newX, newY);
    };

    const handleMouseUp = () => {
      setDragState(prev => ({ ...prev, isDragging: false }));
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragState, updatePanelPosition]);

  // Handle resizing
  useEffect(() => {
    if (!resizeState.isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const deltaX = e.clientX - resizeState.startX;
      const deltaY = e.clientY - resizeState.startY;
      const newWidth = Math.max(250, resizeState.startWidth + deltaX);
      const newHeight = Math.max(300, resizeState.startHeight + deltaY);
      updatePanelSize(newWidth, newHeight);
    };

    const handleMouseUp = () => {
      setResizeState(prev => ({ ...prev, isResizing: false }));
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [resizeState, updatePanelSize]);

  const handleHeaderMouseDown = (e: React.MouseEvent) => {
    if (!(e.target as HTMLElement).closest('.fcvp-minimize-btn, .fcvp-close-btn')) {
      setDragState({
        isDragging: true,
        startX: e.clientX,
        startY: e.clientY,
        offsetX: e.clientX - panelPosition.x,
        offsetY: e.clientY - panelPosition.y,
      });
    }
  };

  const handleResizeMouseDown = (e: React.MouseEvent) => {
    setResizeState({
      isResizing: true,
      startX: e.clientX,
      startY: e.clientY,
      startWidth: panelSize.width,
      startHeight: panelSize.height,
    });
  };

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  };

  const filteredComponentTypes = Object.entries(COMPONENT_CATEGORIES)
    .filter(([_, category]) => {
      if (!searchTerm) return true;
      return (
        category.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
        category.types.some(t => t.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    });

  const edgeTypeArray = Object.entries(RELATIONSHIP_EDGE_TYPES);

  return (
    <div
      ref={panelRef}
      className="fcvp-panel"
      style={{
        left: `${panelPosition.x}px`,
        top: `${panelPosition.y}px`,
        width: isMinimized ? '50px' : `${panelSize.width}px`,
        height: isMinimized ? 'auto' : `${panelSize.height}px`,
      }}
    >
      {/* Header */}
      <div
        className="fcvp-header"
        onMouseDown={handleHeaderMouseDown}
      >
        <h3 className="fcvp-title">Component Filters</h3>
        <div className="fcvp-header-actions">
          <button
            className="fcvp-minimize-btn"
            onClick={() => toggleMinimized()}
            title={isMinimized ? 'Expand' : 'Minimize'}
            type="button"
          >
            {isMinimized ? '▢' : '−'}
          </button>
          <button
            className="fcvp-close-btn"
            onClick={() => {}} // Can implement close behavior
            title="Close"
            type="button"
          >
            ✕
          </button>
        </div>
      </div>

      {!isMinimized && (
        <div className="fcvp-content">
          {/* Search */}
          <div className="fcvp-search">
            <input
              type="text"
              className="fcvp-search-input"
              placeholder="Search components..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Quick Actions */}
          <div className="fcvp-quick-actions">
            <button
              className="fcvp-quick-btn"
              onClick={() => setAllComponentTypesVisible()}
              type="button"
            >
              Show All
            </button>
            <button
              className="fcvp-quick-btn"
              onClick={() => setAllComponentTypesHidden()}
              type="button"
            >
              Hide All
            </button>
          </div>

          {/* Component Categories */}
          <div className="fcvp-section">
            <h4 className="fcvp-section-title">Component Types</h4>
            <div className="fcvp-categories">
              {filteredComponentTypes.map(([categoryId, category]) => {
                const categoryTypesVisible = category.types.every(t => visibleComponentTypes.has(t));
                const categoryTypesHidden = category.types.every(t => !visibleComponentTypes.has(t));
                const isExpanded = expandedCategories.has(categoryId);

                return (
                  <div key={categoryId} className="fcvp-category">
                    <div
                      className="fcvp-category-header"
                      onClick={() => toggleCategory(categoryId)}
                      role="button"
                      tabIndex={0}
                    >
                      <span className="fcvp-category-toggle">
                        {isExpanded ? '▼' : '▶'}
                      </span>
                      <input
                        type="checkbox"
                        className="fcvp-category-checkbox"
                        checked={!categoryTypesHidden}
                        ref={(input) => {
                          if (input) {
                            input.indeterminate = !categoryTypesVisible && !categoryTypesHidden;
                          }
                        }}
                        onChange={() => toggleComponentCategory(categoryId)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <label className="fcvp-category-label">
                        {category.label}
                        <span className="fcvp-category-count">
                          ({category.types.filter(t => visibleComponentTypes.has(t)).length}/{category.types.length})
                        </span>
                      </label>
                    </div>

                    {isExpanded && (
                      <div className="fcvp-category-items">
                        {category.types.map(type => (
                          <label key={type} className="fcvp-item">
                            <input
                              type="checkbox"
                              checked={visibleComponentTypes.has(type)}
                              onChange={() => toggleComponentType(type)}
                            />
                            <span className="fcvp-item-label">{type}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Relationship Edges */}
          <div className="fcvp-section">
            <h4 className="fcvp-section-title">Relationship Types</h4>
            <div className="fcvp-edges">
              {edgeTypeArray.map(([key, type]) => (
                <label key={type} className="fcvp-item">
                  <input
                    type="checkbox"
                    checked={visibleEdgeTypes.has(type)}
                    onChange={() => toggleEdgeType(type)}
                  />
                  <span className="fcvp-item-label">{key.replace(/_/g, ' ')}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Presets */}
          <div className="fcvp-section">
            <h4 className="fcvp-section-title">Presets</h4>
            <div className="fcvp-preset-actions">
              <input
                type="text"
                className="fcvp-preset-input"
                placeholder="Preset name"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
              />
              <button
                className="fcvp-preset-btn"
                onClick={() => {
                  if (presetName.trim()) {
                    savePreset(presetName.trim());
                    setPresetName('');
                  }
                }}
                type="button"
              >
                Save
              </button>
            </div>

            {Object.keys(savedPresets).length > 0 && (
              <div className="fcvp-preset-list">
                {Object.keys(savedPresets).map(name => (
                  <div key={name} className="fcvp-preset-item">
                    <button
                      className={`fcvp-preset-load ${currentPresetName === name ? 'active' : ''}`}
                      onClick={() => loadPreset(name)}
                      type="button"
                    >
                      {name}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="fcvp-info">
            <small>Drag header to move • Drag corner to resize</small>
          </div>
        </div>
      )}

      {/* Resize Handle */}
      <div
        className="fcvp-resize-handle"
        onMouseDown={handleResizeMouseDown}
        title="Drag to resize"
      />
    </div>
  );
};
