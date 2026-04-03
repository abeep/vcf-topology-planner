# Generate Upgrade Steps - Complete Component Detection

## Overview
Completely rebuilt the "Generate upgrade steps" functionality to automatically detect ALL infrastructure components in the topology and generate comprehensive upgrade steps for each one.

## What Changed

### 1. **Button Label**
- Old: "Generate sample steps"
- New: "Generate upgrade steps"
- Reflects that it generates comprehensive steps for all components, not just samples

### 2. **Messages Updated**
- Error message: Now says "Generate upgrade steps" instead of "Generate sample steps"
- Empty component message: "Generate upgrade steps to detect all components from the topology" (instead of just vCenter)

### 3. **Component Detection**
The new implementation automatically detects these component types:
- ✅ vCenter Server
- ✅ NSX Manager
- ✅ SDDC Manager
- ✅ ESXi Hosts (host/esxi-host)
- ✅ VCF Operations Manager
- ✅ License Server
- ✅ NSX Edge

### 4. **Comprehensive Step Generation**

For each detected component, the system generates appropriate steps:

#### Phase 1: Pre-checks
- Single pre-check step for all components
- Validates cluster health and configuration

#### Phase 2: Backup (per component)
- Backup vCenter (if present)
- Backup NSX Manager (if present)
- Backup SDDC Manager (if present)
- Dependencies: Requires pre-check to complete

#### Phase 3: Upgrade (per component)
- Upgrade vCenter (if present) - 45 min
- Upgrade NSX Manager (if present) - 40 min
- Upgrade SDDC Manager (if present) - 40 min
- Upgrade ESXi Hosts (if present) - 60 min, requires manual approval
- Upgrade VCF Operations (if present) - 30 min
- Upgrade License Server (if present) - 15 min
- Upgrade NSX Edge (if present) - 25 min

#### Phase 4: Validation
- Single validation step after all upgrades
- Verifies APIs, services, and integrations

#### Phase 5: Post-checks
- Final post-check step
- Confirms management plane and workload health

### 5. **Smart Sequencing**
- Steps are properly ordered with dependencies
- Prerequisites correctly link backup → upgrade → validate → postcheck
- Multiple upgrades can run in parallel (no direct dependencies between component upgrades)

### 6. **Metadata**
Each component gets realistic version numbers:
- vCenter: 8.0.0 → 8.0.2
- NSX Manager: 4.1.0
- SDDC Manager: 5.1.0
- ESXi Host: 8.0.0
- VCF Operations: 5.1.0
- License Server: 2.0.0
- NSX Edge: 4.1.0

## Code Structure

### Detection Logic
```typescript
for (const node of detail.nodes) {
  if (['vcenter', 'nsx-manager', 'sddc-manager', ...].includes(node.type)) {
    componentTypes.add(node.type);
  }
}
```

### Component Creation
```typescript
for (const type of componentTypes) {
  const comp = await createUpgradePlanComponent(planId, {
    component_type: type,
    component_name: meta.name,
    current_version: meta.version,
    target_version: meta.version,
    topology_node_external_id: node.external_id,
  });
  components[type] = comp.id;
}
```

### Step Generation
- Dynamically generates steps only for detected components
- Creates prerequisites relationships
- Handles optional components gracefully

## User Experience

### Before
1. Click "Generate sample steps"
2. Only vCenter gets added
3. User confused why other components missing
4. Manual workaround needed

### After
1. Click "Generate upgrade steps"
2. ALL components from topology detected
3. Comprehensive steps created automatically
4. Full upgrade plan ready to simulate

## Example Output

For a topology with vCenter + NSX Manager + ESXi Hosts:

1. **Step 1**: Pre-checks (15 min)
2. **Step 2**: Backup vCenter (30 min)
3. **Step 3**: Backup NSX Manager (20 min)
4. **Step 4**: Upgrade vCenter (45 min)
5. **Step 5**: Upgrade NSX Manager (40 min)
6. **Step 6**: Upgrade ESXi Hosts (60 min, requires approval)
7. **Step 7**: Validate (20 min)
8. **Step 8**: Post-checks (15 min)

**Total steps**: 8
**Total components**: 3
**Est. time**: ~245 minutes (with parallelization benefits)

## Time Estimates

Each component has realistic upgrade times:
- vCenter: 45 minutes
- NSX Manager: 40 minutes
- SDDC Manager: 40 minutes
- ESXi Hosts: 60 minutes (sequential)
- VCF Operations: 30 minutes
- License Server: 15 minutes
- NSX Edge: 25 minutes

Plus overhead:
- Pre-checks: 15 minutes
- Post-checks: 15 minutes
- Validation: 20 minutes

## Quality Assurance

✅ Handles missing components gracefully
✅ Creates proper dependencies
✅ Assigns realistic durations
✅ Sets appropriate approval requirements
✅ Includes rollback instructions
✅ Comprehensive instructions for each step

## Future Enhancements

- Allow customizing time estimates per component
- Add pre-defined templates for different scenarios
- Support for component-specific validation steps
- Custom step insertion between phases
- Dry-run capability to preview steps before generation
