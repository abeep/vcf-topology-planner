# Scope Panel Optimization

## Overview
Redesigned the toolbar to make the scope selector collapsible, dramatically reducing space when collapsed while keeping it easily accessible.

## Changes Made

### 1. **Collapsible Scope Selector**
   - Added a toggle button (⚙️ Scope) on the left side of toolbar
   - When expanded: shows all three selectors (Customer, Site, Tenant)
   - When collapsed: button shows just the icon (⚙️), taking minimal space
   - Smooth toggle with state management via `scopePanelCollapsed`

### 2. **Compact Toolbar Layout**
   - Left side: Scope toggle button + conditional scope selector
   - Right side: "Upgrade plans" title + Refresh button
   - All items aligned in a single row for efficient space usage
   - Reduced padding from `12px` to `8px` for more compact appearance

### 3. **Inline Scope Selector**
   - When expanded, scope selectors appear inline in the toolbar
   - Much smaller than previous separate section:
     - Select inputs: `fontSize: 0.85rem`, `padding: 4px 6px`
     - Labels: `fontSize: 0.75rem`
   - Gap between selectors: `12px`

### 4. **Button Refinements**
   - Scope button: `6px 10px` padding, `minWidth: auto`
   - Refresh button: Icon only (🔄) when collapsed, simpler appearance
   - Both buttons now consistent sizing

### 5. **API Info Display**
   - API info now appears only when scope selector is expanded
   - Prevents toolbar bloat when scope is hidden
   - Takes same visual line below main toolbar when shown

## Visual Result

**Collapsed (minimal space):**
```
⚙️ | Upgrade plans 🔄
```

**Expanded (shows scope selector):**
```
⚙️ Scope | 👤 Customer [dropdown] 📍 Site [dropdown] 🏢 Tenant [dropdown] | Upgrade plans 🔄
API: /api/v1
```

## State Management
- New state: `scopePanelCollapsed` (boolean, default: `false`)
- Toggles visibility of all three scope selectors
- Persists across interactions

## Space Savings
- **Before**: Full toolbar section with flex container + bordered background = ~80-100px height
- **After**: Single row toolbar = ~32px height (when collapsed)
- **Reduction**: ~60-70% space saved when scope selector is hidden
