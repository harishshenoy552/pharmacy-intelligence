// Shapes of the shared workflow records. They mirror the server's validation
// (server/workflowSchema.ts); keep the two in step.

export const ROLES = ["Pharmacy Ops", "Finance", "Contracting", "Legal", "Store Managers"] as const;
export type Role = (typeof ROLES)[number];

export const TASK_STATUSES = ["New", "Assigned", "In progress", "Done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export type Task = {
  id: string;
  title: string;
  source: string; // originating tab
  owner: string; // person's name or "Unassigned"
  role: Role; // team queue
  dueDate: string | null; // yyyy-mm-dd
  status: TaskStatus;
  expectedValue: number;
  actualResult: number | null;
  createdAt: string; // ISO
  disputeId?: string | null;
};

export const DISPUTE_STAGES = [
  "Identified",
  "Ready to submit",
  "Submitted",
  "Under PBM review",
  "Recovered",
  "Partially recovered",
  "Denied",
] as const;
export type DisputeStage = (typeof DISPUTE_STAGES)[number];
export const OPEN_STAGES: DisputeStage[] = ["Identified", "Ready to submit", "Submitted", "Under PBM review"];
export const OUTCOME_STAGES: DisputeStage[] = ["Recovered", "Partially recovered", "Denied"];

export const DENIAL_REASONS = [
  "Documentation",
  "Outside appeal window",
  "Contract interpretation",
  "Pricing source dispute",
  "Other",
] as const;
export type DenialReason = (typeof DENIAL_REASONS)[number];

export type ChecklistItem = { id: string; label: string; done: boolean };

export type Dispute = {
  id: string;
  pbm: string;
  clause: string; // issue type, e.g. "Underpayment vs contract MAC"
  clauseRef: string; // contract reference, e.g. "§4.2(a) MAC floor"
  drug: string;
  claimIds: string[];
  acqRefs: string[]; // acquisition cost invoice references
  eligible: number;
  submitted: number;
  recovered: number;
  denied: number;
  likelihood: number; // 0..1 modeled chance of recovery
  appealDeadline: string; // yyyy-mm-dd
  stage: DisputeStage;
  denialReason: DenialReason | null;
  denialNote: string;
  approvedBy: string | null;
  belowRule: "Yes" | "No" | "Unknown"; // paid below an applicable state floor
  ruleRef: string | null;
  draft: string;
  checklist: ChecklistItem[];
  dates: {
    identified: string | null;
    approved: string | null;
    submitted: string | null;
    response: string | null;
    outcome: string | null;
  };
  source: "Synthetic" | "Uploaded sample";
};

export type PilotPlan = {
  treatedType: "PBM" | "Store group";
  treated: string;
  comparison: string;
  metrics: string[];
  owners: { role: string; name: string }[];
  startDate: string; // yyyy-mm-dd
  assumedRecovered: number;
  measuredRecovered: number | null;
  measuredWinRate: number | null;
  measuredDays: number | null;
};

export type AuditEvent = {
  id: number | string;
  entity_type: string;
  entity_id: string;
  actor: string;
  action: string;
  detail: string;
  at: string;
};

export type Notification = {
  id: number | string;
  role: Role;
  message: string;
  entity_type: string;
  entity_id: string;
  actor: string;
  read: boolean;
  at: string;
};

export type WorkflowSnapshot = {
  tasks: Task[];
  disputes: Dispute[];
  pilot: PilotPlan;
  audit: AuditEvent[];
  notifications: Notification[];
};
