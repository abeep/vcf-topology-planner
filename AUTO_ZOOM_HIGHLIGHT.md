# Auto-Zoom and Node Highlighting During Replay

## Overview
Enhanced the replay functionality to automatically highlight and zoom to the nodes affected by each step as the replay progresses.

## Features

### 1. **Node Highlighting**
- Nodes affected by the current step are highlighted with a colored border
- The color matches the step's color in the legend
- Unaffected nodes are dimmed (opacity: 0.22)
- Provides clear visual feedback of what's being upgraded in each step

### 2. **Auto-Zoom to Nodes**
- When a step changes during replay (via Play, Forward, Back, or manual step selection)
- The canvas automatically zooms to show the highlighted nodes
- Smooth animation over 400ms for a natural viewing experience
- Padding of 0.3 ensures the nodes aren't cramped at the edges

### 3. **Smart Bounds Calculation**
- Calculates the bounding box of all highlighted nodes
- Takes into account node width and height
- Fits all highlighted nodes comfortably in view

## Implementation Details

### Hook: `useEffect` on playbackIndex change
```typescript
useEffect(() => {
  // Conditions to exit early
  if (!nodes.length || loading || !simResult || playbackIndex == null) return;
  
  // Get the nodes for current step
  const stepResult = simResult.step_results[playbackIndex];
  const highlightIds = getHighlightIdsForStep(stepResult, upgradeSteps, upgradeComponents);
  
  // Filter to only highlighted nodes
  const highlightedNodes = nodes.filter((n) => highlightIds.has(n.id));
  
  // Calculate bounds and zoom
  fitView({
    nodes: highlightedNodes,
    padding: 0.3,
    duration: 400,
  });
}, [playbackIndex, simResult, nodes, ...]);
```

### Highlighting (already existed, enhanced)
- Handled by `mergeSimulationVisual()` function
- Nodes in the current step get:
  - Bright color outline matching step color
  - Box shadow for depth
  - Full opacity
- Other nodes get dimmed (opacity 0.22)

## User Experience Flow

1. **User clicks Play** or navigates to a step
2. Canvas automatically transitions to zoom on affected nodes
3. Highlighted nodes appear with colored borders and shadows
4. Smooth 400ms animation makes it easy to follow
5. User can pause, step forward/back, and canvas follows accordingly

## Interaction Points

### Triggers Auto-Zoom:
- ⏯️ **Play** - Starts at first step
- **← Back** - Goes to previous step
- **Forward →** - Goes to next step
- **Manual step selection** - Clicking step in legend
- **Overview then Forward** - From overview to first step

### Doesn't Zoom:
- When entering overview (playbackIndex = null)
- When no nodes are highlighted for a step
- When simulation data is loading

## Visual States

### Node During Step:
- Border: 4px solid [step-color]
- Box shadow: Colored glow + depth shadow
- Opacity: 1 (fully visible)
- Z-index: Raised above other nodes

### Node Not During Step:
- Opacity: 0.22 (dimmed)
- Border: Impact severity color (if any)
- Shows context without distraction

### Steps Without Topology Mapping:
- All nodes remain visible
- Only impact colors shown (no dimming)

## Animation Settings

- **Duration**: 400ms smooth transition
- **Padding**: 0.3 (30% buffer around nodes)
- **Delay**: 100ms (allows step to render first)
- **Easing**: Default ease (smooth bezier)

## Performance Considerations

- Bounds calculation is O(n) where n = highlighted nodes
- Typically 1-5 nodes highlighted per step
- fitView() is optimized in ReactFlow
- Timeout cleanup prevents memory leaks

## Browser Support

- All modern browsers with ReactFlow support
- Uses `fitView()` from ReactFlow library
- Smooth animations via CSS transitions

## Accessibility

- Visual highlighting provides clear feedback
- Works with keyboard navigation
- Works with all replay controls
- Color + shape (outline) used for distinction

## Future Enhancements

- Configurable zoom padding
- Animation speed options
- Option to follow/lock to current step
- Breadcrumb showing step path
- Node-by-node highlighting for complex steps
- Sound feedback on step change
