# Quick Start Guide - New Features

## Welcome! 🎉

The VCF Topology Planner now has powerful new features for defining and visualizing topologies. Here's how to get started.

---

## 🚀 Quick Start in 5 Minutes

### Step 1: Access Define Topology Page
1. Look at the top navigation menu
2. Click **"Define Topology"** button
3. You'll see a new page with:
   - VCF version selector (9.0, 9.1, 8.6)
   - BOM Summary on the left
   - Component table in the center
   - Workload domain editor on the right

### Step 2: Add Components
1. Under "Components" section, select a component type from dropdown
2. Click "+ Add Component" button
3. Click into the component name field to rename it
4. Adjust Quantity, Version, or Status as needed
5. Delete components using the ✕ button

### Step 3: Add Workload Domains
1. Scroll to "Workload Domains" section
2. Click "+ Add Domain" button
3. Name your domain (e.g., "Production Domain")
4. Click "+ Add Cluster" to create clusters under the domain
5. Edit cluster names and host counts

### Step 4: View BOM Summary
1. Look at the left sidebar
2. You'll see real-time BOM updates:
   - Total components count
   - Number of domains and clusters
   - Estimated total cost
   - Component breakdown by type

### Step 5: Proceed to Visualization
1. Click **"Next: Visualize"** button
2. You'll see the three-panel topology visualization
3. Left panel: Tree hierarchy of components
4. Center: Interactive canvas view
5. Right panel: Properties of selected nodes

---

## 🎨 Three-Panel Visualization

### Left Panel: Hierarchy Tree
- Shows all components in a tree structure
- Click any component to select it on the canvas
- Expand/collapse sections with ▶/▼ buttons
- Tree automatically updates as you select nodes

### Center Panel: Interactive Canvas
- Visual representation of your topology
- Drag nodes to reposition them
- Zoom in/out with mouse wheel or controls
- Look for the **Floating Component Filter** panel
- Use MiniMap for navigation (bottom-right corner)

### Right Panel: Properties Inspector
- Shows details of selected node:
  - Node ID
  - Label (name)
  - Type (component type)
  - Position (X, Y coordinates)
  - Size (width × height)
  - Full metadata

---

## 🔍 Component Visibility Panel (Floating Filter)

### Where to Find It
Look for a floating panel on the canvas (usually bottom-left corner)
It looks like a card with "Component Filters" title

### How to Use It

#### Filter by Category
1. Expand any category (Management, Workload, Physical Infrastructure, etc.)
2. Click checkbox to toggle visibility
3. Uncheck = hide all components in that category
4. Check = show all components in that category
5. See item counts: (4/5) means 4 out of 5 visible

#### Search Components
1. Type in the search box at top of panel
2. Matching components highlight with yellow glow
3. Clear search to see all again

#### Quick Actions
- **Show All**: Makes all components visible
- **Hide All**: Hides all components

#### Save Filter Presets
1. Configure your preferred filters
2. Type a preset name (e.g., "Management Only")
3. Click **Save** button
4. Presets appear in the list below
5. Click preset name to reload saved settings
6. Presets auto-save to browser storage

#### Move and Resize Panel
- **Drag**: Click and drag the header to move
- **Resize**: Drag bottom-right corner to resize
- **Minimize**: Click - button to shrink to 50px
- **Expand**: Click + button to expand

---

## 📊 Bill of Materials (BOM) Report

### Access BOM Report
1. In Visualization page, click **"📊 Show BOM"** button
2. Modal window appears with detailed report

### What You'll See

#### Summary Statistics
- Total Components: Count of all items
- Total Cost: Estimated infrastructure cost
- Average Unit Cost: Cost per component

#### Component Breakdown Table
| Type | Qty | Unit Cost | Total Cost |
|------|-----|-----------|-----------|
| SDDC Manager | 1 | $5,000 | $5,000 |
| vCenter | 2 | $3,000 | $6,000 |
| NSX Manager | 1 | $4,500 | $4,500 |

#### Cost Distribution
- 60% Hardware costs (orange)
- 30% Software costs (purple)
- 10% Licensing costs (green)

#### Licensing Information
- Licensing model used
- Total licensed components
- License server allocation
- Renewal timeline

### Export Options

#### 📋 Copy to Clipboard
- Copies formatted report as text
- Paste into email, document, or notes
- Includes all data formatted nicely

#### 📊 Export Excel
- Downloads as CSV file (Excel format)
- File name: `bom-report-{timestamp}.csv`
- Can be opened in Excel, Google Sheets, etc.
- Ready for further analysis

#### 📄 Export PDF
- Downloads as formatted text file (PDF-ready)
- File name: `bom-report-{timestamp}.txt`
- Future: Will use true PDF rendering

---

## 💡 Tips & Tricks

### Keyboard Navigation
- Use Tab key to move between fields
- Use arrow keys in dropdowns
- Enter to confirm, Escape to cancel

### Component Organization
- Keep related components together in tree
- Use descriptive names for clarity
- Update versions when upgrading

### Filter Presets
- Create preset for "Management Only" to focus
- Create preset for "Workload Only"
- Create preset for "Production View"
- Presets persist across sessions

### BOM Analysis
- Export to Excel for detailed analysis
- Share with procurement team
- Track costs over time
- Plan licensing needs

---

## 🆘 Troubleshooting

### Problem: Can't find new pages
**Solution**: Check if menu updated
- Refresh browser (F5 or Cmd+R)
- Clear cache if still not showing
- Check browser console for errors

### Problem: Components not showing on canvas
**Solution**: Check filter panel
- Open floating filter panel
- Click "Show All" button
- Verify categories are checked

### Problem: BOM calculations seem wrong
**Solution**: Verify component data
- Check component quantities in table
- Verify all components are added
- Check cost mapping in code

### Problem: Presets not saving
**Solution**: Enable localStorage
- Check browser storage is enabled
- Open DevTools > Application > localStorage
- Look for keys starting with "vcf-topology"

---

## 📚 More Information

### For Detailed Documentation
See: `IMPLEMENTATION_SUMMARY.md`
Contains full feature list and technical details

### For Integration Details
See: `INTEGRATION_GUIDE.md`
Contains architecture and integration information

### For Development Status
See: `DEVELOPMENT_COMPLETE.md`
Contains completion status and next steps

---

## 🎯 Common Workflows

### Workflow 1: Create New Topology
1. Click "Define Topology" in menu
2. Select VCF version
3. Add SDDC Manager (1)
4. Add vCenter (1-2)
5. Add NSX Manager (1-2)
6. Add hosts (4-10)
7. Create workload domains with clusters
8. Click "Next: Visualize"
9. Save the topology

### Workflow 2: Review with Stakeholders
1. Open existing topology
2. Adjust filters to show relevant components
3. Save filter as preset (e.g., "Executive Summary")
4. Open BOM report
5. Export to Excel or PDF
6. Share with team

### Workflow 3: Plan Licensing
1. Open topology
2. Click "Show BOM"
3. Review total licensed components
4. Export BOM to Excel
5. Calculate licensing costs
6. Plan license server deployment

### Workflow 4: Compare Two Topologies
1. Open first topology
2. Note component counts
3. Export BOM 1
4. Go back to summary
5. Open second topology
6. Export BOM 2
7. Compare in Excel

---

## ✨ Coming Soon

These features are coming in future updates:

- **Node Grouping**: Group similar components (e.g., 10 hosts as one group)
- **Template System**: Pre-built VCF configurations
- **Licensing Validation**: Automatic license conflict detection
- **PDF Export**: True PDF with diagrams
- **Collaboration**: Real-time editing with team members
- **Undo/Redo**: Full edit history support

---

## 📞 Support

For issues or questions:
1. Check the INTEGRATION_GUIDE.md
2. Review component JSDoc comments
3. Check browser console for errors
4. Verify localStorage is enabled

---

**Version**: 1.0
**Last Updated**: April 2, 2026
**Status**: Production Ready ✅
