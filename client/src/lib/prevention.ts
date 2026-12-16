// Synthetic pre-adjudication checks and sourcing alternatives for "Prevent below-cost fills".
import type { Role } from "./workflowTypes";

export type PreFillCheck = {
  id: string;
  drug: string;
  pbm: string;
  expectedReimb: number; // per script, from contract terms
  acquisitionCost: number; // per script, from the last invoice
  weeklyScripts: number;
  floorCheck: "Below floor" | "Above floor" | "No floor";
  action: string;
  role: Role;
};

export const PRE_FILL_CHECKS: PreFillCheck[] = [
  { id: "PF-01", drug: "Insulin glargine", pbm: "PBM A", expectedReimb: 212.4, acquisitionCost: 231.9, weeklyScripts: 140, floorCheck: "Below floor", action: "Fill, then open a dispute citing the state floor", role: "Finance" },
  { id: "PF-02", drug: "Atorvastatin 40 mg", pbm: "PBM A", expectedReimb: 4.1, acquisitionCost: 5.35, weeklyScripts: 920, floorCheck: "Below floor", action: "Switch to the lower-cost NDC before filling", role: "Pharmacy Ops" },
  { id: "PF-03", drug: "Metformin ER 500 mg", pbm: "PBM C", expectedReimb: 6.8, acquisitionCost: 7.2, weeklyScripts: 610, floorCheck: "No floor", action: "Fill and add to the PBM C rate review", role: "Contracting" },
  { id: "PF-04", drug: "Sertraline 50 mg", pbm: "PBM B", expectedReimb: 5.95, acquisitionCost: 6.4, weeklyScripts: 480, floorCheck: "Above floor", action: "Fill; check alternate wholesaler price", role: "Pharmacy Ops" },
  { id: "PF-05", drug: "Omeprazole 20 mg", pbm: "PBM A", expectedReimb: 3.2, acquisitionCost: 3.05, weeklyScripts: 700, floorCheck: "Above floor", action: "No action: margin is positive", role: "Pharmacy Ops" },
];

export type SourcingOption = {
  drug: string;
  current: string;
  currentCost: number;
  alternate: string;
  alternateCost: number;
  annualScripts: number;
};

export const SOURCING: SourcingOption[] = [
  { drug: "Atorvastatin 40 mg", current: "Primary wholesaler, NDC 1", currentCost: 5.35, alternate: "Same wholesaler, NDC 2 (same product)", alternateCost: 3.6, annualScripts: 47_800 },
  { drug: "Sertraline 50 mg", current: "Primary wholesaler", currentCost: 6.4, alternate: "Secondary wholesaler contract", alternateCost: 5.55, annualScripts: 25_000 },
  { drug: "Metformin ER 500 mg", current: "Primary wholesaler", currentCost: 7.2, alternate: "Generic purchasing group", alternateCost: 6.1, annualScripts: 31_700 },
  { drug: "Insulin glargine", current: "Primary wholesaler, brand", currentCost: 231.9, alternate: "Interchangeable biosimilar", alternateCost: 198.0, annualScripts: 7_300 },
];

export const margin = (c: PreFillCheck) => c.expectedReimb - c.acquisitionCost;
export const annualSavings = (s: SourcingOption) => (s.currentCost - s.alternateCost) * s.annualScripts;
