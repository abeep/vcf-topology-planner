import { apiPost } from "./client";

import type { OwnershipContext, PreviewResponse, SaveForm, TemplateApplyResponse, TemplateForm } from "../../types";

const defaultTopologyTemplateId = "10000000-0000-0000-0000-000000000101";

export function buildTemplatePayload(form: TemplateForm) {
  return {
    topology_type: form.topologyType,
    site_count: form.siteCount,
    management_domain_count: form.managementDomainCount,
    workload_domain_count: form.workloadDomainCount,
    cluster_count_per_domain: form.clusterCountPerDomain,
    host_count_per_cluster: form.hostCountPerCluster,
    vcenter_count: form.vcenterCount,
    vcf_operations_count: form.vcfOperationsCount,
    dr_mode: form.drMode,
  };
}

export async function previewTemplate(
  apiBaseUrl: string,
  templatePayload: ReturnType<typeof buildTemplatePayload>,
): Promise<PreviewResponse> {
  return apiPost<PreviewResponse>(`${apiBaseUrl}/template-preview`, templatePayload);
}

export async function applyTemplate(
  apiBaseUrl: string,
  context: OwnershipContext,
  saveForm: SaveForm,
  templatePayload: ReturnType<typeof buildTemplatePayload>,
): Promise<TemplateApplyResponse> {
  return apiPost<TemplateApplyResponse>(`${apiBaseUrl}/templates/apply`, {
    template_definition_id: defaultTopologyTemplateId,
    customer_id: context.customerId,
    site_id: context.siteId,
    tenant_id: context.tenantId,
    topology_name: saveForm.topologyName.trim(),
    topology_description: saveForm.topologyDescription.trim() || null,
    created_by: "frontend-template-builder",
    tags: ["generated-from-ui"],
    metadata: {
      source: "frontend-template-builder",
    },
    template: templatePayload,
  });
}
