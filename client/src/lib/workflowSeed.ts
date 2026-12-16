// Synthetic sample tasks, disputes and pilot plan. Reset demo restores exactly these.
import { leakageItems } from "./data";
import { addDays, BASE_CHECKLIST, draftPackage } from "./disputes";
import type { DenialReason, Dispute, DisputeStage, PilotPlan, Task } from "./workflowTypes";

const DRUGS = [
  "Atorvastatin 40 mg",
  "Metformin ER 500 mg",
  "Amlodipine 10 mg",
  "Levothyroxine 75 mcg",
  "Omeprazole 20 mg",
  "Sertraline 50 mg",
  "Lisinopril 20 mg",
  "Insulin glargine",
];
const LIKELIHOOD: Record<string, number> = {
  "Underpayment vs contract MAC": 0.72,
  "Incorrect retro adjustment": 0.58,
  "Dispensing fee error": 0.8,
  "Duplicate fee assessment": 0.86,
  "Below-contract reimbursement": 0.64,
};
export const ILLUSTRATIVE_FLOOR = "State B floor: pay at least acquisition cost plus a dispensing fee (illustrative)";

function claimIds(pbm: string, n: number, start: number) {
  const code = pbm.replace("PBM ", "");
  return Array.from({ length: n }, (_, i) => `CLM-${code}-${String(start + i * 37).padStart(6, "0")}`);
}

export function seedDisputes(): Dispute[] {
  // Two older disputes that were denied, so the win rate and Learning panel start with history.
  const deniedPlan: { reason: DenialReason; note: string }[] = [
    { reason: "Documentation", note: "PBM said 41 claims lacked a matching acquisition invoice." },
    { reason: "Outside appeal window", note: "Filed 6 days after the contract's 90-day window." },
  ];
  let deniedUsed = 0;
  let readyUsed = 0;

  return leakageItems.map((l, i) => {
    let stage: DisputeStage;
    if (l.status === "Recovered") stage = "Recovered";
    else if (l.status === "Under review") stage = "Under PBM review";
    else if (l.status === "Submitted") stage = deniedUsed < deniedPlan.length ? "Denied" : "Submitted";
    else if (deniedUsed < deniedPlan.length && i > 2) stage = "Denied";
    else stage = readyUsed++ % 2 === 0 ? "Ready to submit" : "Identified";
    const denial = stage === "Denied" ? deniedPlan[deniedUsed++] : null;

    const decided = stage === "Recovered" || stage === "Denied";
    const sent = decided || stage === "Submitted" || stage === "Under PBM review";
    const identifiedAgo = decided ? 120 + i * 3 : sent ? 45 + i : 10 + i;
    const deadline = decided ? addDays(-identifiedAgo + 90) : sent ? addDays(90 - identifiedAgo) : addDays(6 + ((i * 11) % 55));
    const belowRule: Dispute["belowRule"] = i % 3 === 0 ? "Yes" : i % 3 === 1 ? "No" : "Unknown";
    const claims = claimIds(l.pbm, Math.min(12, 3 + (l.claimCount % 9)), 100_000 + i * 997);

    const base: Omit<Dispute, "draft"> = {
      id: l.id,
      pbm: l.pbm,
      clause: l.type,
      clauseRef: l.clause,
      drug: DRUGS[i % DRUGS.length],
      claimIds: claims,
      acqRefs: [`INV-WHL-${4100 + i * 3}`, `INV-WHL-${4101 + i * 3}`],
      eligible: l.eligible,
      submitted: sent ? l.eligible : 0,
      recovered: stage === "Recovered" ? l.recovered : 0,
      denied: stage === "Denied" ? l.eligible : 0,
      likelihood: Math.max(0.3, (LIKELIHOOD[l.type] ?? 0.6) - (l.pbm === "PBM A" ? 0.08 : 0)),
      appealDeadline: deadline,
      stage,
      denialReason: denial?.reason ?? null,
      denialNote: denial?.note ?? "",
      approvedBy: stage === "Identified" ? null : "Finance reviewer (sample)",
      belowRule,
      ruleRef: belowRule === "Yes" ? ILLUSTRATIVE_FLOOR : null,
      checklist: BASE_CHECKLIST.map((c, k) => ({ ...c, done: sent || (stage === "Ready to submit" && k < 3) })),
      dates: {
        identified: addDays(-identifiedAgo),
        approved: stage === "Identified" ? null : addDays(-identifiedAgo + 4),
        submitted: sent ? addDays(-identifiedAgo + 9) : null,
        response: stage === "Under PBM review" || decided ? addDays(-identifiedAgo + 30) : null,
        outcome: decided ? addDays(-identifiedAgo + 52) : null,
      },
      source: "Synthetic",
    };
    return { ...base, draft: draftPackage(base) };
  });
}

export function seedTasks(): Task[] {
  const now = new Date().toISOString();
  return [
    { id: "ACT-001", title: "Model +$0.50 reimbursement floor on PBM A", source: "PBM Profitability", owner: "Contracting lead (sample)", role: "Contracting", dueDate: addDays(9), status: "In progress", expectedValue: 600_000, actualResult: null, createdAt: now },
    { id: "ACT-002", title: "Review and approve dispute package DISC-2101", source: "Revenue Leakage", owner: "Unassigned", role: "Finance", dueDate: addDays(2), status: "Assigned", expectedValue: 42_000, actualResult: null, createdAt: now, disputeId: "DISC-2101" },
    { id: "ACT-003", title: "Launch refill sync for lapsing chronic-care households", source: "Customer Retention", owner: "Store ops lead (sample)", role: "Store Managers", dueDate: addDays(-3), status: "Done", expectedValue: 250_000, actualResult: 210_000, createdAt: now },
    { id: "ACT-004", title: "Stand up senior med management in top 20 markets", source: "Growth Opportunities", owner: "Unassigned", role: "Store Managers", dueDate: addDays(30), status: "New", expectedValue: 630_000, actualResult: null, createdAt: now },
    { id: "ACT-005", title: "Confirm reading of §5.3 adjustment window before next filings", source: "Revenue Leakage", owner: "Unassigned", role: "Legal", dueDate: addDays(5), status: "New", expectedValue: 0, actualResult: null, createdAt: now },
    { id: "ACT-006", title: "Flag below-cost generic fills at pre-adjudication for review", source: "Prescription Economics", owner: "Unassigned", role: "Pharmacy Ops", dueDate: addDays(12), status: "New", expectedValue: 85_000, actualResult: null, createdAt: now },
  ];
}

export function seedPilot(): PilotPlan {
  return {
    treatedType: "PBM",
    treated: "PBM A",
    comparison: "PBM B, C and D over the same 90 days",
    metrics: ["Recovered dollars", "Dispute win rate", "Days to recovery"],
    owners: [
      { role: "Finance", name: "Finance lead (sample)" },
      { role: "Contracting", name: "Contracting lead (sample)" },
      { role: "Pharmacy Ops", name: "Pharmacy ops lead (sample)" },
    ],
    startDate: addDays(7),
    assumedRecovered: 180_000,
    measuredRecovered: null,
    measuredWinRate: null,
    measuredDays: null,
  };
}
