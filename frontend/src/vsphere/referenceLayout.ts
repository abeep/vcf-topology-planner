import type { Edge, Node } from "reactflow";

import { buildLayerBandNode, TOPOLOGY_PANELS } from "../topology/layout/topologyPanels";

import type { VsphereEdgeData, VsphereNodeData } from "./types";

function card(
  id: string,
  x: number,
  y: number,
  data: VsphereNodeData,
  nodeType = "vsphereCard",
): Node<VsphereNodeData> {
  return {
    id,
    type: nodeType,
    position: { x, y },
    data,
  };
}

function e(
  id: string,
  source: string,
  target: string,
  linkKind: VsphereEdgeData["linkKind"],
  apiEdgeType?: VsphereEdgeData["apiEdgeType"],
): Edge<VsphereEdgeData> {
  const stroke =
    linkKind === "dataPath"
      ? "#15803d"
      : linkKind === "storagePath"
        ? "#c2410c"
        : linkKind === "mgmtPath"
          ? "#0369a1"
          : "#3f3f46";
  return {
    id,
    source,
    target,
    type: "vsphereCategory",
    animated: linkKind !== "contains",
    data: { linkKind, apiEdgeType: apiEdgeType ?? (linkKind === "contains" ? "contains" : "connected_to") },
    style:
      linkKind === "contains"
        ? { stroke, strokeWidth: 1.1, strokeDasharray: "4 6", opacity: 0.35 }
        : { stroke, strokeWidth: 2.1, opacity: 0.9 },
  };
}

/**
 * Six-layer VMware vSphere stack aligned to the classic reference diagram:
 * VMs → virtual networking & storage → cluster (HA / DRS / RP) → vCenter → ESXi → physical.
 * Green = data/network paths, orange = storage, blue = management.
 */
export function buildVsphereReferenceTopology(): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [
    ...TOPOLOGY_PANELS.map((p) => buildLayerBandNode(p)),

    /* Ownership roots (required by validation templates) */
    card("vsp-dc-1", 560, 288, {
      label: "Datacenter",
      subtitle: "Logical site root",
      apiType: "datacenter",
      variant: "default",
      metadata: { diagramRole: "site" },
    }),

    card("vsp-md-1", 80, 320, {
      label: "Management domain",
      subtitle: "Management plane",
      apiType: "management-domain",
      variant: "default",
    }),

    card("vsp-wd-1", 700, 320, {
      label: "Workload domain",
      subtitle: "Compute & workloads",
      apiType: "workload-domain",
      variant: "default",
    }),

    /* Single vSphere cluster (HA / DRS / resource pools) */
    card(
      "vsp-cluster-1",
      460,
      408,
      {
        label: "vSphere Cluster",
        subtitle: "HA · DRS · resource pools",
        apiType: "cluster",
        variant: "cluster",
        properties: { ha: true, drs: true },
      },
      "vsphereCluster",
    ),

    /* VM layer — Apps / Guest OS / vNIC / vDisk called out in subtitles */
    card("vsp-vm-1", 140, 36, {
      label: "Virtual Machine",
      subtitle: "Apps · Linux guest · vNIC · vDisk",
      apiType: "virtual-machine",
      variant: "vm",
      metadata: { guestOs: "Linux" },
    }),

    card("vsp-vm-2", 460, 36, {
      label: "Virtual Machine",
      subtitle: "Apps · Windows guest · vNIC · vDisk",
      apiType: "virtual-machine",
      variant: "vm",
      metadata: { guestOs: "Windows" },
    }),

    card("vsp-vm-3", 780, 36, {
      label: "Virtual Machine",
      subtitle: "Apps · Linux guest · vNIC · vDisk",
      apiType: "virtual-machine",
      variant: "vm",
      metadata: { guestOs: "Linux" },
    }),

    /* Virtual switches + port groups */
    card("vsp-net-vss", 120, 206, {
      label: "vSphere Standard Switch",
      apiType: "network-segment",
      variant: "network",
      properties: { networkKind: "vss" },
    }),

    card("vsp-net-vds", 380, 206, {
      label: "vSphere Distributed Switch",
      apiType: "network-segment",
      variant: "network",
      properties: { networkKind: "vds" },
    }),

    card("vsp-net-pgs", 660, 206, {
      label: "Distributed port groups",
      subtitle: "Production · vMotion · Storage · Management",
      apiType: "network-segment",
      variant: "network",
      metadata: { portGroupRoles: ["production", "vmotion", "storage", "management"] },
    }),

    /* Datastores */
    card("vsp-ds-vmfs", 920, 196, {
      label: "VMFS",
      subtitle: "Datastore",
      apiType: "datastore",
      variant: "datastore",
      properties: { storageKind: "vmfs" },
    }),

    card("vsp-ds-nfs", 920, 266, {
      label: "NFS",
      subtitle: "Datastore",
      apiType: "datastore",
      variant: "datastore",
      properties: { storageKind: "nfs" },
    }),

    card("vsp-ds-vsan", 920, 336, {
      label: "vSAN",
      subtitle: "Datastore",
      apiType: "datastore",
      variant: "datastore",
      properties: { storageKind: "vsan" },
    }),

    /* vCenter management layer */
    card("vsp-vc", 420, 596, {
      label: "vCenter Server",
      subtitle: "Web client / API · management network · database",
      apiType: "vcenter",
      variant: "vc",
    }),

    card("vsp-vcf", 720, 586, {
      label: "VCF Operations",
      subtitle: "Platform ops (license host parent)",
      apiType: "vcf-operations",
      variant: "vcf",
    }),

    card("vsp-lic", 720, 676, {
      label: "License Server",
      apiType: "license-server",
      variant: "license",
    }),

    /* ESXi — VMkernel · HAL · drivers */
    card("vsp-h1", 200, 764, {
      label: "ESXi Host",
      subtitle: "VMkernel · HAL · drivers",
      apiType: "host",
      variant: "host",
    }),

    card("vsp-h2", 520, 764, {
      label: "ESXi Host",
      subtitle: "VMkernel · HAL · drivers",
      apiType: "host",
      variant: "host",
    }),

    card("vsp-h3", 840, 764, {
      label: "ESXi Host",
      subtitle: "VMkernel · HAL · drivers",
      apiType: "host",
      variant: "host",
    }),

    /* Physical layer — valid API parents for illustration */
    card("vsp-phys-net", 280, 944, {
      label: "Physical network",
      subtitle: "Core / ToR switching",
      apiType: "network-segment",
      variant: "physical",
      properties: { diagramRole: "physical-network" },
    }),

    card("vsp-phys-stor", 640, 944, {
      label: "Physical storage",
      subtitle: "SAN · NAS · vSAN enclosures",
      apiType: "datastore",
      variant: "physical",
      properties: { diagramRole: "physical-storage" },
    }),

    card("vsp-phys-srv", 980, 944, {
      label: "Physical servers",
      subtitle: "Rack / blade hardware",
      apiType: "network-segment",
      variant: "physical",
      properties: { diagramRole: "physical-compute" },
    }),
  ];

  const edges: Edge[] = [
    /* Domains under datacenter */
    e("vsp-c-dc-md", "vsp-dc-1", "vsp-md-1", "contains"),
    e("vsp-c-dc-wd", "vsp-dc-1", "vsp-wd-1", "contains"),

    /* Management domain → vCenter + VCF (+ license under VCF) */
    e("vsp-c-md-vc", "vsp-md-1", "vsp-vc", "contains"),
    e("vsp-c-md-vcf", "vsp-md-1", "vsp-vcf", "contains"),
    e("vsp-c-vcf-lic", "vsp-vcf", "vsp-lic", "contains"),

    /* Workload domain → cluster */
    e("vsp-c-wd-cl", "vsp-wd-1", "vsp-cluster-1", "contains"),

    /* Cluster owns compute, network, storage (diagram semantics) */
    e("vsp-c-cl-vm1", "vsp-cluster-1", "vsp-vm-1", "contains"),
    e("vsp-c-cl-vm2", "vsp-cluster-1", "vsp-vm-2", "contains"),
    e("vsp-c-cl-vm3", "vsp-cluster-1", "vsp-vm-3", "contains"),
    e("vsp-c-cl-vss", "vsp-cluster-1", "vsp-net-vss", "contains"),
    e("vsp-c-cl-vds", "vsp-cluster-1", "vsp-net-vds", "contains"),
    e("vsp-c-cl-pgs", "vsp-cluster-1", "vsp-net-pgs", "contains"),
    e("vsp-c-cl-ds-vmfs", "vsp-cluster-1", "vsp-ds-vmfs", "contains"),
    e("vsp-c-cl-ds-nfs", "vsp-cluster-1", "vsp-ds-nfs", "contains"),
    e("vsp-c-cl-ds-vsan", "vsp-cluster-1", "vsp-ds-vsan", "contains"),
    e("vsp-c-cl-h1", "vsp-cluster-1", "vsp-h1", "contains"),
    e("vsp-c-cl-h2", "vsp-cluster-1", "vsp-h2", "contains"),
    e("vsp-c-cl-h3", "vsp-cluster-1", "vsp-h3", "contains"),

    /* Physical footprint under datacenter (for validation parent chain) */
    e("vsp-c-dc-pnet", "vsp-dc-1", "vsp-phys-net", "contains"),
    e("vsp-c-dc-pstor", "vsp-dc-1", "vsp-phys-stor", "contains"),
    e("vsp-c-dc-psrv", "vsp-dc-1", "vsp-phys-srv", "contains"),

    /* Data paths (green) — VM vNIC toward switching */
    e("vsp-v-vm1-vss", "vsp-vm-1", "vsp-net-vss", "dataPath"),
    e("vsp-v-vm2-vds", "vsp-vm-2", "vsp-net-vds", "dataPath"),
    e("vsp-v-vm3-pg", "vsp-vm-3", "vsp-net-pgs", "dataPath"),

    /* Storage paths (orange) — switching / datastores to disk systems */
    e("vsp-v-vss-vmfs", "vsp-net-vss", "vsp-ds-vmfs", "storagePath"),
    e("vsp-v-vds-nfs", "vsp-net-vds", "vsp-ds-nfs", "storagePath"),
    e("vsp-v-pgs-vsan", "vsp-net-pgs", "vsp-ds-vsan", "storagePath"),

    /* Management (blue) — cluster to vCenter; hosts to physical */
    e("vsp-v-cl-vc", "vsp-cluster-1", "vsp-vc", "mgmtPath"),
    e("vsp-v-h1-pnet", "vsp-h1", "vsp-phys-net", "mgmtPath"),
    e("vsp-v-h2-pstor", "vsp-h2", "vsp-phys-stor", "storagePath"),
    e("vsp-v-h3-psrv", "vsp-h3", "vsp-phys-srv", "dataPath"),
  ];

  return { nodes, edges };
}
