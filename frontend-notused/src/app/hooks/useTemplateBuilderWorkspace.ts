"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";

import { applyTemplate, buildTemplatePayload, previewTemplate } from "../lib/api/templates";
import type {
  NumberFieldKey,
  OwnershipContext,
  PreviewResponse,
  SaveForm,
  SelectFieldKey,
  TemplateApplyResponse,
  TemplateForm,
} from "../types";

const initialForm: TemplateForm = {
  topologyType: "dual-site",
  siteCount: 2,
  managementDomainCount: 1,
  workloadDomainCount: 2,
  clusterCountPerDomain: 1,
  hostCountPerCluster: 4,
  vcenterCount: 1,
  vcfOperationsCount: 1,
  drMode: "active-passive",
};

const initialSaveForm: SaveForm = {
  topologyName: "Generated VCF Topology",
  topologyDescription: "Persisted from the template builder.",
};

function validate(form: TemplateForm): string[] {
  const errors: string[] = [];

  if (form.topologyType === "single-site" && form.siteCount !== 1) {
    errors.push("Single-site templates must use exactly 1 site.");
  }
  if (form.topologyType !== "single-site" && form.siteCount < 2) {
    errors.push("Dual-site, stretched-cluster, and active-passive templates require at least 2 sites.");
  }
  if (form.topologyType === "stretched-cluster" && form.hostCountPerCluster < 3) {
    errors.push("Stretched-cluster templates require at least 3 hosts per cluster.");
  }
  if (form.vcenterCount > form.siteCount) {
    errors.push("vCenter count cannot exceed site count in the current MVP model.");
  }
  if (form.vcfOperationsCount > form.siteCount) {
    errors.push("VCF Operations count cannot exceed site count in the current MVP model.");
  }

  return errors;
}

export function useTemplateBuilderWorkspace(
  apiBaseUrl: string,
  context: OwnershipContext,
  onTopologyCreated: () => Promise<void>,
) {
  const [form, setForm] = useState<TemplateForm>(initialForm);
  const [saveForm, setSaveForm] = useState<SaveForm>(initialSaveForm);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const errors = useMemo(() => validate(form), [form]);
  const templatePayload = useMemo(() => buildTemplatePayload(form), [form]);

  async function generatePreview() {
    if (errors.length > 0) {
      setPreview(null);
      return;
    }

    setLoading(true);
    setServerError(null);

    try {
      const data = await previewTemplate(apiBaseUrl, templatePayload);
      setPreview(data);
    } catch (error) {
      setPreview(null);
      setServerError(error instanceof Error ? error.message : "Unable to load template preview.");
    } finally {
      setLoading(false);
    }
  }

  async function createPersistedTopology() {
    if (errors.length > 0) {
      setSaveError("Resolve template validation issues before saving.");
      return;
    }
    if (!context.customerId || !context.siteId || !context.tenantId) {
      setSaveError("Select customer, site, and tenant before creating a topology.");
      return;
    }
    if (!saveForm.topologyName.trim()) {
      setSaveError("Topology name is required.");
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      const data = await applyTemplate(apiBaseUrl, context, saveForm, templatePayload);
      setSaveSuccess(
        `Saved ${data.topology_plan.name} with ${data.summary.total_nodes} nodes and ${data.summary.total_edges} edges.`,
      );
      await onTopologyCreated();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Unable to create persisted topology.");
    } finally {
      setSaving(false);
    }
  }

  function updateNumber(key: NumberFieldKey) {
    return (event: ChangeEvent<HTMLInputElement>) => {
      const nextValue = Number(event.target.value);
      setForm((current) => ({
        ...current,
        [key]: Number.isNaN(nextValue) ? 0 : nextValue,
      }));
    };
  }

  function updateSelect(key: SelectFieldKey) {
    return (event: ChangeEvent<HTMLSelectElement>) => {
      setForm((current) => ({
        ...current,
        [key]: event.target.value,
      }));
    };
  }

  function updateSaveField(key: keyof SaveForm) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = event.target.value;
      setSaveForm((current) => ({
        ...current,
        [key]: value,
      }));
    };
  }

  useEffect(() => {
    void generatePreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    form,
    saveForm,
    preview,
    serverError,
    saveError,
    saveSuccess,
    loading,
    saving,
    errors,
    templatePayload,
    generatePreview,
    createPersistedTopology,
    updateNumber,
    updateSelect,
    updateSaveField,
  };
}
