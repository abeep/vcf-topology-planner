"use client";

import { ChangeEvent, useEffect, useState } from "react";

import {
  createUpgradePlan as createUpgradePlanRequest,
  fetchUpgradePlanDetail,
  fetchUpgradePlans,
} from "../lib/api/upgrade";
import type { OwnershipContext, PersistedTopology, UpgradePlan, UpgradePlanDetail, UpgradePlanForm } from "../types";

const initialUpgradePlanForm: UpgradePlanForm = {
  name: "Shared Infra Upgrade Plan",
  description: "Draft upgrade plan created from the topology workspace.",
  sourceVcfVersion: "5.1.0",
  targetVcfVersion: "5.2.0",
  maintenanceWindowStart: "2026-04-05T22:00:00Z",
  maintenanceWindowHours: 4,
  notes: "Maintenance window approval is assumed for this draft.",
};

export function useUpgradeWorkspace(
  apiBaseUrl: string,
  context: OwnershipContext,
  selectedTopology: PersistedTopology | null,
) {
  const [upgradePlanForm, setUpgradePlanForm] = useState<UpgradePlanForm>(initialUpgradePlanForm);
  const [upgradePlanError, setUpgradePlanError] = useState<string | null>(null);
  const [upgradePlanSuccess, setUpgradePlanSuccess] = useState<string | null>(null);
  const [upgradeLoading, setUpgradeLoading] = useState(false);
  const [upgradeSaving, setUpgradeSaving] = useState(false);
  const [upgradePlans, setUpgradePlans] = useState<UpgradePlan[]>([]);
  const [selectedUpgradePlanId, setSelectedUpgradePlanId] = useState<string>("");
  const [selectedUpgradePlanDetail, setSelectedUpgradePlanDetail] = useState<UpgradePlanDetail | null>(null);

  async function loadUpgradePlans(planId: string) {
    if (!context.customerId || !context.siteId || !context.tenantId || !planId) {
      setUpgradePlans([]);
      setSelectedUpgradePlanId("");
      setSelectedUpgradePlanDetail(null);
      return;
    }

    setUpgradeLoading(true);
    setUpgradePlanError(null);

    try {
      const data = await fetchUpgradePlans(apiBaseUrl, context, planId);
      setUpgradePlans(data);
      setSelectedUpgradePlanId((current) => (data.some((plan) => plan.id === current) ? current : data[0]?.id ?? ""));
    } catch (error) {
      setUpgradePlans([]);
      setSelectedUpgradePlanId("");
      setSelectedUpgradePlanDetail(null);
      setUpgradePlanError(error instanceof Error ? error.message : "Unable to load upgrade plans.");
    } finally {
      setUpgradeLoading(false);
    }
  }

  async function loadUpgradePlanDetail(upgradePlanId: string) {
    if (!upgradePlanId) {
      setSelectedUpgradePlanDetail(null);
      return;
    }

    setUpgradeLoading(true);
    setUpgradePlanError(null);

    try {
      const data = await fetchUpgradePlanDetail(apiBaseUrl, upgradePlanId);
      setSelectedUpgradePlanDetail(data);
    } catch (error) {
      setSelectedUpgradePlanDetail(null);
      setUpgradePlanError(error instanceof Error ? error.message : "Unable to load upgrade plan detail.");
    } finally {
      setUpgradeLoading(false);
    }
  }

  async function createUpgradePlan() {
    if (!selectedTopology) {
      setUpgradePlanError("Select a topology before creating an upgrade plan.");
      return;
    }
    if (!upgradePlanForm.name.trim()) {
      setUpgradePlanError("Upgrade plan name is required.");
      return;
    }

    setUpgradeSaving(true);
    setUpgradePlanError(null);
    setUpgradePlanSuccess(null);

    try {
      const data = await createUpgradePlanRequest(apiBaseUrl, context, selectedTopology.id, upgradePlanForm);
      setUpgradePlanSuccess(`Created ${data.name} for topology ${selectedTopology.name}.`);
      await loadUpgradePlans(selectedTopology.id);
      setSelectedUpgradePlanId(data.id);
    } catch (error) {
      setUpgradePlanError(error instanceof Error ? error.message : "Unable to create upgrade plan.");
    } finally {
      setUpgradeSaving(false);
    }
  }

  function updateUpgradePlanField(key: keyof UpgradePlanForm) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = event.target.value;
      setUpgradePlanForm((current) => ({
        ...current,
        [key]: key === "maintenanceWindowHours" ? Number(value) : value,
      }));
    };
  }

  useEffect(() => {
    if (!selectedTopology) {
      setUpgradePlans([]);
      setSelectedUpgradePlanId("");
      setSelectedUpgradePlanDetail(null);
      return;
    }
    void loadUpgradePlans(selectedTopology.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTopology?.id]);

  useEffect(() => {
    if (!selectedUpgradePlanId) {
      setSelectedUpgradePlanDetail(null);
      return;
    }
    void loadUpgradePlanDetail(selectedUpgradePlanId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUpgradePlanId]);

  return {
    upgradePlanForm,
    upgradePlanError,
    upgradePlanSuccess,
    upgradeLoading,
    upgradeSaving,
    upgradePlans,
    selectedUpgradePlanId,
    selectedUpgradePlanDetail,
    setSelectedUpgradePlanId,
    loadUpgradePlans,
    createUpgradePlan,
    updateUpgradePlanField,
  };
}
