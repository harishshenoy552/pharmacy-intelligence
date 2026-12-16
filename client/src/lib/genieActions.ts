// Next steps Pharmacy Genie offers under an answer: create a task for a team, or open the screen where the work happens.
import type { Role } from "./workflowTypes";

export type GenieAction =
  | { kind: "task"; label: string; title: string; role: Role; value: number }
  | { kind: "open"; label: string; to: string };

const RULES: { match: RegExp; actions: GenieAction[] }[] = [
  {
    match: /profitab.*declin|why did/i,
    actions: [
      { kind: "open", label: "Open PBM A drill-down", to: "/pbm" },
      { kind: "task", label: "Task: review PBM A contract terms", title: "Review PBM A reimbursement and fee terms (from Genie)", role: "Contracting", value: 1_440_000 },
    ],
  },
  {
    match: /stores?.*(improvement|opportunit)/i,
    actions: [
      { kind: "open", label: "Open the store map", to: "/growth" },
      { kind: "task", label: "Task: plan top-store services", title: "Plan clinical services for the top 20 opportunity stores (from Genie)", role: "Pharmacy Ops", value: 0 },
    ],
  },
  {
    match: /recover|reimbursement improved|\$0\.50/i,
    actions: [
      { kind: "open", label: "Open the dispute queue", to: "/leakage" },
      { kind: "open", label: "Open the negotiation workbench", to: "/pbm" },
    ],
  },
  {
    match: /customers?.*risk|retention|churn/i,
    actions: [
      { kind: "open", label: "Open Customer Retention", to: "/retention" },
      { kind: "task", label: "Task: launch refill outreach", title: "Launch refill-reminder outreach to the highest-risk segment (from Genie)", role: "Pharmacy Ops", value: 0 },
    ],
  },
  {
    match: /top five actions|improve profitab/i,
    actions: [
      { kind: "open", label: "Work the Submit next queue", to: "/leakage" },
      { kind: "task", label: "Task: prepare PBM A negotiation", title: "Prepare PBM A negotiation using the workbench brief", role: "Contracting", value: 1_440_000 },
      { kind: "open", label: "Open the Action Center", to: "/actions" },
    ],
  },
  {
    match: /stop filling|negative-margin/i,
    actions: [
      { kind: "open", label: "Open below-cost fill checks", to: "/economics" },
      { kind: "task", label: "Task: route below-cost fills to disputes", title: "Route below-cost fills to the dispute queue instead of refusing them (from Genie)", role: "Finance", value: 0 },
    ],
  },
];

export function actionsFor(question: string): GenieAction[] {
  return RULES.find((r) => r.match.test(question))?.actions ?? [];
}

export const LIVE_GENIE_KEY = "pi.liveGenie";
