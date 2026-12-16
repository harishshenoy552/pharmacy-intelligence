// Illustrative regulatory content. Fictional jurisdictions and paraphrased themes only:
// every item must be shown with the "Illustrative, needs legal review" label.

export type RuleKind = "Reimbursement floor" | "Any willing pharmacy" | "Appeal rights" | "Federal reform";

export type Rule = {
  id: string;
  kind: RuleKind;
  jurisdiction: string;
  summary: string;
  appUse: string; // how the app uses it
  status: string;
};

export const RULES: Rule[] = [
  {
    id: "R-A1",
    kind: "Reimbursement floor",
    jurisdiction: "State A",
    summary: "Generic reimbursement may not fall below the pharmacy's acquisition cost.",
    appUse: "Flags claims paid under acquisition cost in the Paid below state floor column.",
    status: "To confirm",
  },
  {
    id: "R-B1",
    kind: "Reimbursement floor",
    jurisdiction: "State B",
    summary: "Pay at least acquisition cost plus a minimum dispensing fee.",
    appUse: "Adds the floor to the dispute evidence bundle when a claim falls below it.",
    status: "To confirm",
  },
  {
    id: "R-C1",
    kind: "Appeal rights",
    jurisdiction: "State C",
    summary: "PBMs must offer an appeal process and answer within a set number of days.",
    appUse: "Sets the expected response time on the dispute timeline.",
    status: "To confirm",
  },
  {
    id: "R-D1",
    kind: "Any willing pharmacy",
    jurisdiction: "State D",
    summary: "A pharmacy willing to accept network terms can't be excluded from the network.",
    appUse: "Shown in the negotiation workbench as leverage when walking away is on the table.",
    status: "To confirm",
  },
  {
    id: "F-1",
    kind: "Federal reform",
    jurisdiction: "Federal",
    summary: "Proposals to separate PBM compensation from drug list prices in Medicare Part D.",
    appUse: "Context for PBM fee negotiations. Not used in any calculation.",
    status: "Proposed, to confirm",
  },
  {
    id: "F-2",
    kind: "Federal reform",
    jurisdiction: "Federal",
    summary: "Proposals for PBM transparency reporting to plan sponsors.",
    appUse: "Context for requesting claim-level remittance detail. Not used in any calculation.",
    status: "Proposed, to confirm",
  },
  {
    id: "F-3",
    kind: "Federal reform",
    jurisdiction: "Federal",
    summary: "Proposals to require reasonable and relevant contract terms for Part D pharmacies.",
    appUse: "Context for contract-clause disputes. Not used in any calculation.",
    status: "Proposed, to confirm",
  },
];

export const LEGAL_LABEL = "Illustrative, needs legal review";
