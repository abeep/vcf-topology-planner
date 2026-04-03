# Floating Replay Controls Panel

## Overview
Added a floating window for simulation controls and replay functionality that appears in the bottom-right corner of the screen.

## Features

### Floating Controls Panel
- **Position**: Fixed at bottom-right corner (20px from edges)
- **Size**: 280px width, auto-height
- **Always accessible**: Floats above other content with z-index 1000
- **Smooth animation**: Slides up when opened with fade-in effect

### Content

#### Main Controls
- **⏯️ Play** - Start replay from first step
- **⏸️ Pause** - Pause ongoing replay
- **👁️ Overview** - Show all nodes without highlighting specific steps

#### Step Navigation
- **← Back** - Go to previous step
- **Forward →** - Go to next step

#### Timing Configuration
- **Step duration (ms)** - How long each step displays (default: 1800ms)
- **Pause after (ms)** - Pause duration between steps (default: 0ms)

### Opening/Closing
- **Open**: Click "🎮 Controls" button in the simulation section (appears after running simulation)
- **Close**: Click "✕" button in the floating panel header or "Close" button in simulation section

### Visual Design
- Clean white background with subtle border
- Gradient header for visual separation
- 10px padding for breathing room
- Rounded corners (8px)
- Shadow effect for depth
- Max-height with scrolling for long content

## State Management
- `floatingControlsOpen`: Boolean state tracking panel visibility
- Automatically hidden if no simulation results available
- Persists state during user interaction

## CSS Features
- `@keyframes slideInUp` animation for smooth appearance
- Fixed positioning doesn't affect layout
- Max-height with scrollbar for overflow content
- Responsive button sizing with flex layout

## Styling
```css
.floatingControlsPanel {
  position: fixed;
  bottom: 20px;
  right: 20px;
  width: 280px;
  background: #ffffff;
  border: 1px solid #d4d4d8;
  border-radius: 8px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
  z-index: 1000;
}
```

## User Experience
1. User runs a simulation
2. "🎮 Controls" button appears in simulation section
3. Click "🎮 Controls" to open floating panel
4. Floating panel appears with smooth animation in bottom-right
5. All replay controls available without scrolling main content
6. Click "✕" to close when done
7. Panel remembers state across interactions

## Mobile Considerations
- Fixed positioning works on mobile
- 280px width may overlap content on small screens
- Could be adjusted or hidden with media query if needed

## Accessibility
- All buttons have proper labels and tooltips
- Keyboard navigation supported
- Clear visual feedback for enabled/disabled states
- Proper semantic HTML structure

## Future Enhancements
- Draggable positioning
- Collapsible sections
- Save preferred position
- Keyboard shortcuts
- Dark mode styling
