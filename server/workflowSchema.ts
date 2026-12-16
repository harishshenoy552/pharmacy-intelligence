// Validation for everything the browser writes to the shared workflow store.
// Unknown keys are stripped; sizes are capped so a single request can't bloat the database.
import { z } from "zod";

export const ROLES = ["Pharmacy Ops", "Finance", "Contracting", "Legal", "Store Managers"] as const;
export const TASK_STATUSES = ["New", "Assigned", "In progress", "Done"] as const;
export const DISPUTE_STAGES = [
  "Identified",
  "Ready to submit",
  "Submitted",
  "Under PBM review",
  "Recovered",
  "Partially recovered",
  "Denied",
] as const;
export const DENIAL_REASONS = [
  "Documentation",
  "Outside appeal window",
  "Contract interpretation",
  "Pricing source dispute",
  "Other",
] as const;

const id = z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);
const text = (max: number) => z.string().max(max);
const money = z.number().finite().min(-1e10).max(1e10);
const isoDate = z.string().max(40).nullable();

export const taskSchema = z.object({
  id,
  title: text(300),
  source: text(80),
  owner: text(80),
  role: z.enum(ROLES),
  dueDate: isoDate,
  status: z.enum(TASK_STATUSES),
  expectedValue: money,
  actualResult: money.nullable(),
  createdAt: text(40),
  disputeId: id.nullable().optional(),
});

export const disputeSchema = z.object({
  id,
  pbm: text(40),
  clause: text(120),
  clauseRef: text(120),
  drug: text(120),
  claimIds: z.array(text(40)).max(50),
  acqRefs: z.array(text(60)).max(50),
  eligible: money,
  submitted: money,
  recovered: money,
  denied: money,
  likelihood: z.number().min(0).max(1),
  appealDeadline: text(40),
  stage: z.enum(DISPUTE_STAGES),
  denialReason: z.enum(DENIAL_REASONS).nullable(),
  denialNote: text(500),
  approvedBy: text(120).nullable(),
  belowRule: z.enum(["Yes", "No", "Unknown"]),
  ruleRef: text(160).nullable(),
  draft: text(8000),
  checklist: z.array(z.object({ id: text(40), label: text(300), done: z.boolean() })).max(30),
  dates: z.object({
    identified: isoDate,
    approved: isoDate,
    submitted: isoDate,
    response: isoDate,
    outcome: isoDate,
  }),
  source: z.enum(["Synthetic", "Uploaded sample"]),
});

export const pilotSchema = z.object({
  treatedType: z.enum(["PBM", "Store group"]),
  treated: text(80),
  comparison: text(120),
  metrics: z.array(text(60)).max(10),
  owners: z.array(z.object({ role: text(60), name: text(80) })).max(10),
  startDate: text(40),
  assumedRecovered: money,
  measuredRecovered: money.nullable(),
  measuredWinRate: z.number().min(0).max(1).nullable(),
  measuredDays: z.number().min(0).max(10000).nullable(),
});

export const auditInput = z.object({ action: text(120), detail: text(500) });
export const notifyInput = z.object({ role: z.enum(ROLES), message: text(300) });

const notifyList = z.array(notifyInput).max(5).optional();
export const taskBody = z.object({ data: taskSchema, audit: auditInput, notify: notifyList });
export const disputeBody = z.object({ data: disputeSchema, audit: auditInput, notify: notifyList });
export const pilotBody = z.object({ data: pilotSchema, audit: auditInput });

// Shape shared by the task and dispute save bodies.
export type EntityBody = {
  data: { id: string };
  audit: z.infer<typeof auditInput>;
  notify?: z.infer<typeof notifyInput>[];
};

export const resetBody = z.object({
  tasks: z.array(taskSchema).max(500),
  disputes: z.array(disputeSchema).max(500),
  pilot: pilotSchema,
});

export const readBody = z.object({ ids: z.array(z.number().int().positive()).max(500) });
