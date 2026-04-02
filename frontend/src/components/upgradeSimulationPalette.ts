/** Distinct outline colors for simulated upgrade steps (step 1 = index 0). */
export const UPGRADE_STEP_PALETTE = [
  "#2563eb",
  "#16a34a",
  "#d97706",
  "#9333ea",
  "#db2777",
  "#0891b2",
  "#ea580c",
  "#4f46e5",
  "#0d9488",
];

export function stepOutlineColor(stepIndex: number): string {
  return UPGRADE_STEP_PALETTE[stepIndex % UPGRADE_STEP_PALETTE.length];
}
