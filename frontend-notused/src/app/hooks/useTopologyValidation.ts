"use client";

import { useEffect, useState } from "react";

import { validateTopologyPlan } from "../lib/api/validation";
import type { ValidationRunDetail } from "../types";

export function useTopologyValidation(apiBaseUrl: string, selectedTopologyId: string) {
  const [validationError, setValidationError] = useState<string | null>(null);
  const [validationRun, setValidationRun] = useState<ValidationRunDetail | null>(null);
  const [validating, setValidating] = useState(false);

  async function runTopologyValidation(planId: string) {
    setValidating(true);
    setValidationError(null);

    try {
      const data = await validateTopologyPlan(apiBaseUrl, planId);
      setValidationRun(data);
    } catch (error) {
      setValidationRun(null);
      setValidationError(error instanceof Error ? error.message : "Unable to validate topology.");
    } finally {
      setValidating(false);
    }
  }

  useEffect(() => {
    setValidationRun(null);
    setValidationError(null);
  }, [selectedTopologyId]);

  return {
    validationError,
    validationRun,
    validating,
    runTopologyValidation,
  };
}
