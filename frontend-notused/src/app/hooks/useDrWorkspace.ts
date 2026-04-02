"use client";

import { ChangeEvent, useEffect, useState } from "react";

import { createDrPlan as createDrPlanRequest, fetchDrPlanDetail, fetchDrPlans } from "../lib/api/dr";
import type { DRPlan, DRPlanDetail, DRPlanForm, OwnershipContext, PersistedTopology, Site } from "../types";

const initialDrPlanForm: DRPlanForm = {
  name: "Site Failover Plan",
  description: "Draft DR plan created from the topology workspace.",
  sourceSiteId: "",
  targetSiteId: "",
  rpoTargetMinutes: 15,
  rtoTargetMinutes: 60,
  failbackMode: "planned",
  notes: "Recovery site infrastructure is pre-provisioned.",
};

export function useDrWorkspace(
  apiBaseUrl: string,
  context: OwnershipContext,
  selectedTopology: PersistedTopology | null,
  sites: Site[],
) {
  const [drPlanForm, setDrPlanForm] = useState<DRPlanForm>(initialDrPlanForm);
  const [drPlanError, setDrPlanError] = useState<string | null>(null);
  const [drPlanSuccess, setDrPlanSuccess] = useState<string | null>(null);
  const [drLoading, setDrLoading] = useState(false);
  const [drSaving, setDrSaving] = useState(false);
  const [drPlans, setDrPlans] = useState<DRPlan[]>([]);
  const [selectedDrPlanId, setSelectedDrPlanId] = useState<string>("");
  const [selectedDrPlanDetail, setSelectedDrPlanDetail] = useState<DRPlanDetail | null>(null);

  async function loadDrPlans(planId: string) {
    if (!context.customerId || !context.siteId || !context.tenantId || !planId) {
      setDrPlans([]);
      setSelectedDrPlanId("");
      setSelectedDrPlanDetail(null);
      return;
    }

    setDrLoading(true);
    setDrPlanError(null);

    try {
      const data = await fetchDrPlans(apiBaseUrl, context, planId);
      setDrPlans(data);
      setSelectedDrPlanId((current) => (data.some((plan) => plan.id === current) ? current : data[0]?.id ?? ""));
    } catch (error) {
      setDrPlans([]);
      setSelectedDrPlanId("");
      setSelectedDrPlanDetail(null);
      setDrPlanError(error instanceof Error ? error.message : "Unable to load DR plans.");
    } finally {
      setDrLoading(false);
    }
  }

  async function loadDrPlanDetail(drPlanId: string) {
    if (!drPlanId) {
      setSelectedDrPlanDetail(null);
      return;
    }

    setDrLoading(true);
    setDrPlanError(null);

    try {
      const data = await fetchDrPlanDetail(apiBaseUrl, drPlanId);
      setSelectedDrPlanDetail(data);
    } catch (error) {
      setSelectedDrPlanDetail(null);
      setDrPlanError(error instanceof Error ? error.message : "Unable to load DR plan detail.");
    } finally {
      setDrLoading(false);
    }
  }

  async function createDrPlan() {
    if (!selectedTopology) {
      setDrPlanError("Select a topology before creating a DR plan.");
      return;
    }
    if (!drPlanForm.name.trim()) {
      setDrPlanError("DR plan name is required.");
      return;
    }
    if (!drPlanForm.sourceSiteId || !drPlanForm.targetSiteId) {
      setDrPlanError("Source and target sites are required.");
      return;
    }

    setDrSaving(true);
    setDrPlanError(null);
    setDrPlanSuccess(null);

    try {
      const data = await createDrPlanRequest(apiBaseUrl, context, selectedTopology.id, drPlanForm);
      setDrPlanSuccess(`Created ${data.name} for topology ${selectedTopology.name}.`);
      await loadDrPlans(selectedTopology.id);
      setSelectedDrPlanId(data.id);
    } catch (error) {
      setDrPlanError(error instanceof Error ? error.message : "Unable to create DR plan.");
    } finally {
      setDrSaving(false);
    }
  }

  function updateDrPlanField(key: keyof DRPlanForm) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const value = event.target.value;
      setDrPlanForm((current) => ({
        ...current,
        [key]: key === "rpoTargetMinutes" || key === "rtoTargetMinutes" ? Number(value) : value,
      }));
    };
  }

  useEffect(() => {
    if (!selectedTopology) {
      setDrPlans([]);
      setSelectedDrPlanId("");
      setSelectedDrPlanDetail(null);
      return;
    }

    setDrPlanForm((current) => ({
      ...current,
      sourceSiteId: current.sourceSiteId || context.siteId,
      targetSiteId:
        current.targetSiteId ||
        sites.find((site) => site.id !== context.siteId && site.customer_id === context.customerId)?.id ||
        "",
    }));
    void loadDrPlans(selectedTopology.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTopology?.id]);

  useEffect(() => {
    if (!selectedDrPlanId) {
      setSelectedDrPlanDetail(null);
      return;
    }
    void loadDrPlanDetail(selectedDrPlanId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDrPlanId]);

  return {
    drPlanForm,
    drPlanError,
    drPlanSuccess,
    drLoading,
    drSaving,
    drPlans,
    selectedDrPlanId,
    selectedDrPlanDetail,
    setSelectedDrPlanId,
    loadDrPlans,
    createDrPlan,
    updateDrPlanField,
  };
}
