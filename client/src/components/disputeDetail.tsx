// Side panel for one dispute: evidence bundle, checklist, draft, timeline and stage actions.
import { useState } from "react";
import {
  Button,
  Checkbox,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Textarea,
} from "@databricks/appkit-ui/react";
import { CheckCircle2, FileText, Send, ShieldCheck } from "lucide-react";
import { PriceTag } from "./common";
import { EvidenceTag } from "./evidence";
import { LegalLabel } from "./rules";
import { fmt } from "../lib/format";
import { useActions, type NotifyInput } from "../lib/actionStore";
import { daysUntil, isoDay, isWon, stageTone } from "../lib/disputes";
import { DENIAL_REASONS, type DenialReason, type Dispute } from "../lib/workflowTypes";

const isReason = (v: string): v is DenialReason => (DENIAL_REASONS as readonly string[]).includes(v);

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--muted-foreground)]">{title}</h3>
      {children}
    </section>
  );
}

export function DisputeDetail({ dispute, onClose }: { dispute: Dispute | null; onClose: () => void }) {
  return (
    <Sheet open={dispute !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
        {dispute && <DisputeBody key={dispute.id} d={dispute} />}
      </SheetContent>
    </Sheet>
  );
}

function DisputeBody({ d }: { d: Dispute }) {
  const { saveDispute, audit, items, update, viewRole } = useActions();
  const [draft, setDraft] = useState(d.draft);
  const [recovered, setRecovered] = useState("");
  const [reason, setReason] = useState<DenialReason | "">("");
  const [note, setNote] = useState("");
  const today = isoDay(new Date());
  const checklistDone = d.checklist.every((c) => c.done);
  const days = daysUntil(d.appealDeadline);
  const history = audit.filter((a) => a.entity_type === "dispute" && a.entity_id === d.id);
  const linkedTasks = items.filter((t) => t.disputeId === d.id && t.status !== "Done");

  const save = (next: Dispute, action: string, detail: string, notify: NotifyInput[] = []) => saveDispute(next, { action, detail }, notify);
  const closeLinkedTasks = () => linkedTasks.forEach((t) => update(t.id, { status: "Done" }));

  const toggle = (id: string, done: boolean) =>
    save({ ...d, checklist: d.checklist.map((c) => (c.id === id ? { ...c, done } : c)) }, done ? "Checked item" : "Unchecked item", d.checklist.find((c) => c.id === id)?.label ?? id);

  const approve = () =>
    save(
      { ...d, stage: "Ready to submit", approvedBy: `${viewRole} reviewer`, draft, dates: { ...d.dates, approved: today } },
      "Approved package",
      `Approved by the ${viewRole} team; ready to submit`,
      [{ role: "Finance", message: `${d.id} approved and ready to submit (${fmt.currency(d.eligible)})` }],
    );

  const submit = () => {
    save(
      { ...d, stage: "Submitted", submitted: d.eligible, dates: { ...d.dates, submitted: today } },
      "Marked as submitted",
      `Recorded as submitted to ${d.pbm} for ${fmt.money2(d.eligible)}. Recorded in this app only; nothing was sent.`,
      [{ role: "Contracting", message: `${d.id} submitted to ${d.pbm}; watch for the PBM response` }],
    );
    closeLinkedTasks();
  };

  const acknowledge = () =>
    save({ ...d, stage: "Under PBM review", dates: { ...d.dates, response: today } }, "PBM acknowledged", `${d.pbm} confirmed receipt and opened a review`);

  const amount = Number(recovered);
  const validAmount = recovered !== "" && Number.isFinite(amount) && amount >= 0 && amount <= d.submitted;
  const needsReason = validAmount && amount < d.submitted;
  const canRecord = validAmount && (!needsReason || reason !== "");

  const recordOutcome = () => {
    if (!canRecord) return;
    const stage = amount >= d.submitted ? "Recovered" : amount === 0 ? "Denied" : "Partially recovered";
    const denied = d.submitted - amount;
    const next: Dispute = {
      ...d,
      stage,
      recovered: amount,
      denied,
      denialReason: needsReason && reason !== "" ? reason : null,
      denialNote: needsReason ? note.slice(0, 500) : "",
      dates: { ...d.dates, outcome: today, response: d.dates.response ?? today },
    };
    const notify: NotifyInput[] = [{ role: "Finance", message: `${d.id} ${stage.toLowerCase()}: ${fmt.currency(amount)} of ${fmt.currency(d.submitted)}` }];
    if (denied > 0) notify.push({ role: "Legal", message: `${d.id} denied ${fmt.currency(denied)} (${reason || "no reason"}); review for appeal` });
    save(next, `Outcome: ${stage}`, `${fmt.money2(amount)} recovered, ${fmt.money2(denied)} denied${needsReason ? `, reason: ${reason}` : ""}`, notify);
    closeLinkedTasks();
  };

  const timeline: { label: string; date: string | null }[] = [
    { label: "Identified", date: d.dates.identified },
    { label: "Approved", date: d.dates.approved },
    { label: "Submitted", date: d.dates.submitted },
    { label: "PBM response", date: d.dates.response },
    { label: "Outcome", date: d.dates.outcome },
  ];

  return (
    <div className="space-y-5 px-4 pb-8">
      <SheetHeader className="px-0">
        <SheetTitle className="flex flex-wrap items-center gap-2">
          <span className="font-mono">{d.id}</span>
          <PriceTag tone={stageTone(d.stage)}>{d.stage}</PriceTag>
          <EvidenceTag tier={isWon(d) ? "Realized" : d.stage === "Denied" ? "Observed" : "Recoverable"} />
        </SheetTitle>
        <SheetDescription>
          {d.pbm} · {d.clause} · {d.drug} · {d.source === "Synthetic" ? "synthetic sample" : "from your uploaded sample"}
        </SheetDescription>
      </SheetHeader>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
        {[
          ["Eligible", d.eligible],
          ["Submitted", d.submitted],
          ["Recovered", d.recovered],
          ["Denied", d.denied],
        ].map(([k, v]) => (
          <div key={k} className="rounded-md border border-[var(--border)] p-2">
            <p className="text-[10px] uppercase tracking-wide text-[var(--muted-foreground)]">{k}</p>
            <p className="text-sm font-bold tabular-nums">{fmt.currency(Number(v))}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-[var(--muted-foreground)]">
        Modeled chance of recovery {fmt.pct(d.likelihood * 100)} <EvidenceTag tier="Hypothetical" /> · Appeal deadline{" "}
        <span className={days <= 7 && (d.stage === "Identified" || d.stage === "Ready to submit") ? "font-semibold text-[var(--pub-red)]" : ""}>
          {d.appealDeadline} ({days < 0 ? `${-days} days ago` : `${days} days left`})
        </span>
      </p>

      <Section title="Evidence bundle">
        <ul className="space-y-1.5 text-xs">
          <li>
            <span className="font-semibold">Claims ({d.claimIds.length}):</span> <span className="font-mono break-all">{d.claimIds.join(", ")}</span>
          </li>
          <li>
            <span className="font-semibold">Contract reference:</span> <span className="font-mono">{d.clauseRef}</span> ({d.clause})
          </li>
          <li>
            <span className="font-semibold">Acquisition cost invoices:</span> <span className="font-mono">{d.acqRefs.join(", ")}</span>
          </li>
          <li className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold">Paid below a state floor:</span> {d.belowRule}
            {d.ruleRef && <span className="text-[var(--muted-foreground)]">· {d.ruleRef}</span>}
            <LegalLabel />
          </li>
        </ul>
      </Section>

      <Section title="Pre-submit checklist">
        <ul className="space-y-1.5">
          {d.checklist.map((c) => (
            <li key={c.id} className="flex items-start gap-2 text-xs">
              <Checkbox id={`${d.id}-${c.id}`} checked={c.done} onCheckedChange={(v) => toggle(c.id, v === true)} />
              <label htmlFor={`${d.id}-${c.id}`} className={c.done ? "text-[var(--muted-foreground)] line-through" : ""}>
                {c.label}
              </label>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Dispute letter (AI-drafted, edit before approving)">
        <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={10} className="font-mono text-[11px]" aria-label="Dispute letter draft" />
        <Button
          variant="outline"
          size="sm"
          disabled={draft === d.draft}
          onClick={() => save({ ...d, draft: draft.slice(0, 8000) }, "Edited letter", "Updated the dispute letter draft")}
        >
          <FileText className="h-3.5 w-3.5" /> Save letter
        </Button>
      </Section>

      <Section title="Next step">
        {d.stage === "Identified" && (
          <div className="space-y-2">
            <p className="text-xs text-[var(--muted-foreground)]">A person reviews the evidence and approves the package before it can be submitted.</p>
            <Button size="sm" onClick={approve} disabled={!checklistDone}>
              <ShieldCheck className="h-3.5 w-3.5" /> Approve package
            </Button>
            {!checklistDone && <p className="text-[11px] text-[var(--pub-orange)]">Finish the checklist to approve.</p>}
          </div>
        )}
        {d.stage === "Ready to submit" && (
          <div className="space-y-2">
            <p className="text-xs text-[var(--muted-foreground)]">
              Approved by {d.approvedBy ?? "a reviewer"}. Submit through the PBM’s portal, then record it here.{" "}
              <strong>This button records the submission in the app only. Nothing is sent to the PBM.</strong>
            </p>
            <Button size="sm" onClick={submit}>
              <Send className="h-3.5 w-3.5" /> Mark as submitted
            </Button>
          </div>
        )}
        {(d.stage === "Submitted" || d.stage === "Under PBM review") && (
          <div className="space-y-3">
            {d.stage === "Submitted" && (
              <Button size="sm" variant="outline" onClick={acknowledge}>
                PBM acknowledged, now under review
              </Button>
            )}
            <div className="rounded-md border border-[var(--border)] p-3 space-y-2">
              <p className="text-xs font-semibold">Record the PBM’s decision</p>
              <div className="flex flex-wrap items-end gap-2">
                <div>
                  <label htmlFor={`${d.id}-rec`} className="block text-[11px] text-[var(--muted-foreground)]">
                    Amount recovered (of {fmt.money2(d.submitted)})
                  </label>
                  <Input id={`${d.id}-rec`} type="number" className="h-8 w-[150px] text-xs" value={recovered} onChange={(e) => setRecovered(e.target.value)} placeholder="0 if denied" />
                </div>
                <Button size="sm" variant="outline" onClick={() => setRecovered(String(d.submitted))}>Full amount</Button>
                <Button size="sm" variant="outline" onClick={() => setRecovered("0")}>Denied</Button>
              </div>
              {needsReason && (
                <div className="space-y-2">
                  <Select value={reason} onValueChange={(v) => isReason(v) && setReason(v)}>
                    <SelectTrigger className="h-8 w-[240px] text-xs" aria-label="Denial reason"><SelectValue placeholder="Denial reason (required)" /></SelectTrigger>
                    <SelectContent>{DENIAL_REASONS.map((r) => (<SelectItem key={r} value={r}>{r}</SelectItem>))}</SelectContent>
                  </Select>
                  <Input className="h-8 text-xs" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did the PBM say? (optional)" aria-label="Denial note" />
                </div>
              )}
              {recovered !== "" && !validAmount && <p className="text-[11px] text-[var(--pub-red)]">Enter an amount between $0 and {fmt.money2(d.submitted)}.</p>}
              <Button size="sm" onClick={recordOutcome} disabled={!canRecord}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Record outcome
              </Button>
            </div>
          </div>
        )}
        {(isWon(d) || d.stage === "Denied") && (
          <p className="text-xs">
            Closed: {fmt.money2(d.recovered)} recovered
            {d.denied > 0 ? `, ${fmt.money2(d.denied)} denied (${d.denialReason ?? "no reason recorded"})` : ""}.
            {d.denialNote ? ` PBM note: ${d.denialNote}` : ""} Only confirmed recoveries count as Realized value.
          </p>
        )}
      </Section>

      <Section title="Timeline">
        <ol className="space-y-1.5">
          {timeline.map((t) => (
            <li key={t.label} className="flex items-center gap-2 text-xs">
              <span className={`h-2.5 w-2.5 rounded-full ${t.date ? "bg-[var(--pub-green)]" : "border border-[var(--border)]"}`} aria-hidden />
              <span className="w-[100px] font-semibold">{t.label}</span>
              <span className="tabular-nums text-[var(--muted-foreground)]">{t.date ?? "pending"}</span>
            </li>
          ))}
        </ol>
        {history.length > 0 && (
          <ol className="mt-3 space-y-2 border-t border-[var(--border)] pt-3">
            {history.map((a) => (
              <li key={a.id} className="text-xs">
                <span className="font-semibold">{a.action}</span>: {a.detail}
                <span className="block text-[10px] text-[var(--muted-foreground)]">
                  {a.actor} · {new Date(a.at).toLocaleString()}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Section>
    </div>
  );
}
