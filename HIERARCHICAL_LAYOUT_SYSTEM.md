# Hierarchical Auto-Layout System

## Overview
The VCF Topology Planner **already has a sophisticated hierarchical layout system** that organizes components into 6 logical layers from top to bottom, exactly like your diagram!

## Architecture

### Layer System (6 Layers)

The system automatically assigns nodes to layers based on their type:

| Layer | Y Position | Component Types | Purpose |
|-------|-----------|-----------------|---------|
| 0 | 36px | Virtual Machines | Applications/VMs running on infrastructure |
| 1 | 220px | Networks, Datastores | Storage & networking resources |
| 2 | 420px | Clusters, Groups | Compute resource pools |
| 3 | 600px | vCenter, NSX, SDDC Manager, VCF Ops, License Server | Management plane |
| 4 | 780px | ESXi Hosts | Hypervisors |
| 5 | 950px | Datacenter, Physical | Physical infrastructure |

### Layout Algorithm

1. **Grouping**: Nodes are grouped by their assigned layer
2. **Sorting**: Within each layer, nodes are sorted by:
   - Parent node position (maintains hierarchy)
   - Alphabetical ID (deterministic ordering)
3. **Horizontal Spacing**: 
   - ESXi hosts: 220px apart
   - Other layers: 260px apart
4. **Centering**: All nodes in a layer are horizontally centered
5. **Vertical Alignment**: All nodes in the same layer share the same Y coordinate

### Type-to-Layer Mapping

```typescript
"virtual-machine" → Layer 0 (top)
"network-segment", "datastore" → Layer 1
"cluster", "application-group" → Layer 2
"vcenter", "nsx-manager", "sddc-manager" → Layer 3
"vcf-operations", "license-server" → Layer 3
"nsx-edge" → Layer 3
"host" → Layer 4
"datacenter", (default) → Layer 5 (bottom)
```

## How It Works

### Step 1: Initialize Layer Bands
```typescript
const withPanels = ensureTopologyLayerBands(nodes);
```
Creates visual layer bands (background rectangles) for each of the 6 layers.

### Step 2: Extract Layout Nodes
```typescript
const layoutNodes = withPanels.filter((n) => !isFixedBackgroundNode(n));
```
Separates background layer bands from actual nodes.

### Step 3: Build Parent-Child Map
```typescript
contains.forEach((e) => {
  if (!parentByChild.has(e.target)) 
    parentByChild.set(e.target, e.source);
});
```
Maintains containment relationships (e.g., VM inside cluster).

### Step 4: Group by Layer
```typescript
layoutNodes.forEach((n) => {
  const l = layerForType(apiType(n));
  groups.set(l, [...groups.get(l) ?? [], n]);
});
```
Assigns each node to its layer.

### Step 5: Horizontal Positioning
```typescript
const spacing = layer === 4 ? 220 : 260;
const totalW = Math.max(1, arr.length - 1) * spacing;
const startX = Math.max(60, 660 - totalW / 2);

arr.forEach((n, idx) => {
  const x = startX + idx * spacing;
  next.set(n.id, toAbsoluteLayoutNode(n, { x, y: rowY }));
});
```
Positions nodes horizontally within their layer with even spacing and centers them.

## Why This Works

✅ **Hierarchical**: Follows natural infrastructure stack (VMs → Management → Hypervisors → Physical)

✅ **Deterministic**: Same topology always produces same layout

✅ **Scalable**: Works with any number of nodes per layer

✅ **Optimized**: Uses appropriate spacing per layer (hosts closer together)

✅ **Readable**: Natural top-to-bottom flow matches user mental model

✅ **Preserves Relationships**: Parent-child relationships maintained

## Your Diagram Structure

Your diagram perfectly matches this system:

```
┌─────────────────────────────────────────────────────┐
│ LAYER 0: Running Virtual Machines                   │
│ [VM] [VM] [VM]                                      │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ LAYER 1: Virtual Networking & Storage               │
│ [vSphere Switch] [NSX] [Datastores]                │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ LAYER 2: Clusters & Groups                          │
│ [vSphere Cluster]                                   │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ LAYER 3: Management Plane                           │
│ [vCenter] [VCF Ops] [License Server]               │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ LAYER 4: ESXi Hosts (Hypervisors)                   │
│ [Host 1] [Host 2] [Host 3]                          │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ LAYER 5: Physical Infrastructure                    │
│ [Physical Network] [Physical Storage]              │
└─────────────────────────────────────────────────────┘
```

## Performance Considerations

- **Time Complexity**: O(n log n) due to sorting per layer
- **Space Complexity**: O(n) for grouping and mapping
- **Deterministic**: Same topology always produces identical layout
- **Incremental**: Can handle topology updates efficiently

## Customization Options

### Adjusting Y Positions
```typescript
const layerYFallback: Record<number, number> = {
  0: 36,    // VMs
  1: 220,   // Networks
  2: 420,   // Clusters
  3: 600,   // Management
  4: 780,   // Hosts
  5: 950,   // Physical
};
```

### Adjusting Horizontal Spacing
```typescript
const spacing = layer === 4 ? 220 : 260;
// Layer 4 (hosts): 220px apart
// Others: 260px apart
```

### Adjusting Centering
```typescript
const startX = Math.max(60, 660 - totalW / 2);
// Center with margin and offset
```

## Why It's Perfect for Your Use Case

1. **Natural Flow**: From applications down to physical hardware
2. **Scalable**: Handles any number of components per layer
3. **Readable**: Clear separation of concerns
4. **Maintainable**: Automatic positioning reduces manual work
5. **Standard**: Follows industry visualization patterns

## Future Enhancements

- Custom layer definitions per customer/site
- Adjustable spacing based on component count
- Collapsible layers for large topologies
- Layer-specific visual themes
- Animated transitions between layouts
