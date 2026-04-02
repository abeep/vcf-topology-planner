/**
 * Post–MVP persistence review: diagram concepts that are modeled via metadata or canvas-only
 * chrome today. Add new `topology_nodes.type` values (plus validation + migration) only if
 * these representations become too loose for reporting or validation.
 */
export const VSPHERE_SCHEMA_GAP_NOTES = `
Concepts not first-class in topology_nodes.type (Phase 2 uses metadata / properties / canvas-only):

- vSphere Standard Switch vs Distributed Switch vs port group flavors — use network-segment with properties.networkKind and metadata.portGroupRole.
- Physical TOR/core switch, SAN chassis — canvas-only group nodes or decorative edges; no dedicated type (see plan: prefer non-persisted layer backgrounds).
- VMkernel port, vNIC, vDisk as separate entities — folded into host / virtual-machine metadata or omitted.
- DRS / HA as standalone entities — cluster.properties.ha / properties.drs; optional future application-group under cluster if ALLOWED_PARENT_TYPES is extended.
- Resource pool — application-group with metadata.role = resource-pool (requires validation rules for application-group parents if enforced).
- vSphere Client / plugin UI — not modeled; decorative only.
- ESXi HAL / drivers — not modeled; decorative only.

Edge styling for data vs storage vs management paths is preserved in export JSON and in connected_to.properties.diagramLinkKind when persisted.
` as const;
