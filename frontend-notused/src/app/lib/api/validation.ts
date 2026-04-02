import { apiPost } from "./client";

import type { ValidationRunDetail } from "../../types";

export async function validateTopologyPlan(apiBaseUrl: string, planId: string): Promise<ValidationRunDetail> {
  return apiPost<ValidationRunDetail>(`${apiBaseUrl}/topology-plans/${planId}/validate`);
}
