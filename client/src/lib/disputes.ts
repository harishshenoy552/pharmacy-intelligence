// Dispute helpers: drafting, ranking, deadlines and outcome statistics.
import { fmt } from "./format";
import { OPEN_STAGES, type ChecklistItem, type DenialReason, type Dispute, type DisputeStage } from "./workflowTypes";

export const DAY = 86_400_000;
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (days: number, from: Date = new Date()) => isoDay(new Date(from.getTime() + days * DAY));
export const daysUntil = (day: string) => Math.ceil((new Date(`${day}T23:59:59`).getTime() - Date.now()) / DAY);

export const BASE_CHECKLIST: Omit<ChecklistItem, "done">[] = [
  { id: "claims", label: "Claim-level export attached (claim IDs, fill dates, paid amounts)" },
  { id: "clause", label: "Contract clause excerpt attached" },
  { id: "acq", label: "Acquisition cost invoices attached" },
  { id: "window", label: "Filed inside the contract appeal window" },
];

// What the Learning panel recommends adding to the pre-submit checklist after a denial.
export const LEARNING_FIXES: Record<DenialReason, { id: string; label: string; tip: string }> = {
  Documentation: {
    id: "docs",
    label: "Second reviewer confirms every claim row has an invoice match",
    tip: "Most documentation denials cite missing invoice matches for a subset of claims.",
  },
  "Outside appeal window": {
    id: "deadline",
    label: "Submit at least 10 days before the appeal deadline",
    tip: "Late filings are denied without review. Work the Submit next queue by deadline.",
  },
  "Contract interpretation": {
    id: "legal",
    label: "Legal signs off on the clause reading before submission",
    tip: "Ambiguous clause language is the PBM's strongest defense; align on the reading first.",
  },
  "Pricing source dispute": {
    id: "pricing",
    label: "Cite the pricing source and effective date (MAC list or benchmark) used",
    tip: "Name the benchmark and its effective date so the PBM can't substitute another list.",
  },
  Other: {
    id: "other",
    label: "Add a one-paragraph summary of the prior denial and what changed",
    tip: "Record the PBM's stated reason so the next package addresses it up front.",
  },
};

/** Unique dispute id, e.g. DISC-N1A2B3C (N = new, U = from an uploaded sample). */
export const newDisputeId = (prefix: "N" | "U") => `DISC-${prefix}${Date.now().toString(36).toUpperCase()}`;

export const isOpen = (d: Dispute) => OPEN_STAGES.includes(d.stage);
export const isWon = (d: Dispute) => d.stage === "Recovered" || d.stage === "Partially recovered";
export const isDecided = (d: Dispute) => isWon(d) || d.stage === "Denied";

/** Expected value of working a dispute next: value at stake × modeled likelihood. */
export const expectedValue = (d: Dispute) => d.eligible * d.likelihood;

/** Disputes still to be submitted, ranked by expected value, deadline-urgent ones first. */
export function submitNextQueue(disputes: Dispute[]) {
  return disputes
    .filter((d) => d.stage === "Identified" || d.stage === "Ready to submit")
    .map((d) => ({ d, days: daysUntil(d.appealDeadline), ev: expectedValue(d) }))
    .sort((a, b) => {
      const ua = a.days <= 14 ? 0 : 1;
      const ub = b.days <= 14 ? 0 : 1;
      return ua - ub || b.ev - a.ev;
    });
}

export function disputeTotals(disputes: Dispute[]) {
  const sum = (f: (d: Dispute) => number, p: (d: Dispute) => boolean) => disputes.filter(p).reduce((s, d) => s + f(d), 0);
  const decided = disputes.filter(isDecided);
  const won = decided.filter(isWon);
  return {
    identified: sum((d) => d.eligible, () => true),
    toSubmit: sum((d) => d.eligible, (d) => d.stage === "Identified" || d.stage === "Ready to submit"),
    inFlight: sum((d) => d.submitted, (d) => d.stage === "Submitted" || d.stage === "Under PBM review"),
    recovered: sum((d) => d.recovered, isWon),
    denied: sum((d) => d.denied, (d) => d.stage === "Denied" || d.stage === "Partially recovered"),
    decidedCount: decided.length,
    wonCount: won.length,
    winRate: decided.length ? won.length / decided.length : null,
  };
}

/** Win rate grouped by a key (PBM or contract clause), decided disputes only. */
export function winRateBy(disputes: Dispute[], key: (d: Dispute) => string) {
  const map = new Map<string, { decided: number; won: number; recovered: number; denied: number }>();
  for (const d of disputes.filter(isDecided)) {
    const k = key(d);
    const row = map.get(k) ?? { decided: 0, won: 0, recovered: 0, denied: 0 };
    row.decided += 1;
    if (isWon(d)) row.won += 1;
    row.recovered += d.recovered;
    row.denied += d.denied;
    map.set(k, row);
  }
  return [...map.entries()]
    .map(([name, r]) => ({ name, ...r, rate: r.decided ? r.won / r.decided : 0 }))
    .sort((a, b) => b.decided - a.decided || a.name.localeCompare(b.name));
}

export function denialReasonCounts(disputes: Dispute[]) {
  const map = new Map<DenialReason, { count: number; amount: number }>();
  for (const d of disputes) {
    if (!d.denialReason || d.denied <= 0) continue;
    const row = map.get(d.denialReason) ?? { count: 0, amount: 0 };
    row.count += 1;
    row.amount += d.denied;
    map.set(d.denialReason, row);
  }
  return [...map.entries()].map(([reason, r]) => ({ reason, ...r })).sort((a, b) => b.amount - a.amount);
}

export function stageTone(stage: DisputeStage): "positive" | "warning" | "negative" | "info" | "neutral" {
  if (stage === "Recovered") return "positive";
  if (stage === "Partially recovered") return "warning";
  if (stage === "Denied") return "negative";
  if (stage === "Submitted" || stage === "Under PBM review") return "info";
  return "neutral";
}

export function draftPackage(d: Omit<Dispute, "draft">) {
  const shown = d.claimIds.slice(0, 5).join(", ");
  const more = d.claimIds.length > 5 ? ` and ${d.claimIds.length - 5} more` : "";
  return `DISPUTE PACKAGE (AI-drafted, for human review)
Reference: ${d.id}
Counterparty: ${d.pbm}
Issue: ${d.clause}
Contract reference: ${d.clauseRef}
Drug: ${d.drug}

Summary
Our reconciliation found claims where reimbursement appears inconsistent with ${d.clauseRef}.
Amount requested for re-adjudication: ${fmt.money2(d.eligible)}.

Claims: ${shown}${more}
Acquisition cost references: ${d.acqRefs.join(", ")}
${d.belowRule === "Yes" && d.ruleRef ? `\nApplicable rule (illustrative, needs legal review): ${d.ruleRef}\n` : ""}
Requested remedy
Re-adjudicate the listed claims at the contracted rate and correct the pricing logic going forward.

Synthetic demonstration data. A person must review and approve this package before it is used.
Nothing is sent to the PBM from this app.`;
}
