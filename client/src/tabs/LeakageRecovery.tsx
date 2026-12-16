import { useMemo, useState } from "react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@databricks/appkit-ui/react";
import { AlarmClock, GraduationCap, ListPlus, Plus } from "lucide-react";
import { DemoBanner, InfoTip, KpiTile, PageHeader, PriceTag, SectionTitle } from "../components/common";
import { EvidenceTag } from "../components/evidence";
import { DisputeDetail } from "../components/disputeDetail";
import { LegalLabel, RulesPanel } from "../components/rules";
import { fmt } from "../lib/format";
import { useActions } from "../lib/actionStore";
import {
  addDays,
  BASE_CHECKLIST,
  daysUntil,
  denialReasonCounts,
  disputeTotals,
  draftPackage,
  isoDay,
  isOpen,
  isWon,
  LEARNING_FIXES,
  newDisputeId,
  stageTone,
  submitNextQueue,
  winRateBy,
} from "../lib/disputes";
import { DISPUTE_STAGES, type Dispute, type DisputeStage } from "../lib/workflowTypes";

const PBMS = ["PBM A", "PBM B", "PBM C", "PBM D"];
const ISSUES = ["Underpayment vs contract MAC", "Incorrect retro adjustment", "Dispensing fee error", "Duplicate fee assessment", "Below-contract reimbursement"];
const CLAUSE_REFS = ["§4.2(a) MAC floor", "§6.1 fee schedule", "§5.3 adjustment window", "§3.4 brand rate", "§7.2 generic rate"];
const isStage = (v: string): v is DisputeStage => (DISPUTE_STAGES as readonly string[]).includes(v);

function Deadline({ d }: { d: Dispute }) {
  const days = daysUntil(d.appealDeadline);
  if (!isOpen(d) || d.stage === "Submitted" || d.stage === "Under PBM review") return <span className="text-xs text-[var(--muted-foreground)] tabular-nums">{d.appealDeadline}</span>;
  const tone = days <= 7 ? "text-[var(--pub-red)] font-semibold" : days <= 14 ? "text-[var(--pub-orange)] font-semibold" : "";
  return (
    <span className={`text-xs tabular-nums ${tone}`}>
      {d.appealDeadline} · {days < 0 ? "passed" : `${days}d`}
    </span>
  );
}

function RateBar({ rate }: { rate: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-20 overflow-hidden rounded-full bg-[var(--muted)]">
        <div className="h-full bg-[var(--pub-green)]" style={{ width: `${Math.round(rate * 100)}%` }} />
      </div>
      <span className="tabular-nums text-xs">{fmt.pct(rate * 100)}</span>
    </div>
  );
}

function NewDisputeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { saveDispute, addItem } = useActions();
  const [pbm, setPbm] = useState(PBMS[0]);
  const [issue, setIssue] = useState(ISSUES[0]);
  const [clauseRef, setClauseRef] = useState(CLAUSE_REFS[0]);
  const [drug, setDrug] = useState("");
  const [amount, setAmount] = useState("");
  const [claims, setClaims] = useState("");
  const [deadline, setDeadline] = useState(addDays(60));
  const value = Number(amount);
  const valid = drug.trim() !== "" && Number.isFinite(value) && value > 0 && deadline !== "";

  const create = () => {
    if (!valid) return;
    const id = newDisputeId("N");
    const claimIds = claims
      .split(/[\s,]+/)
      .map((c) => c.trim().replace(/[^A-Za-z0-9-]/g, ""))
      .filter(Boolean)
      .slice(0, 50);
    const base: Omit<Dispute, "draft"> = {
      id,
      pbm,
      clause: issue,
      clauseRef,
      drug: drug.trim().slice(0, 120),
      claimIds: claimIds.length ? claimIds : ["(attach claim export)"],
      acqRefs: ["(attach invoice)"],
      eligible: Math.round(value * 100) / 100,
      submitted: 0,
      recovered: 0,
      denied: 0,
      likelihood: 0.6,
      appealDeadline: deadline,
      stage: "Identified",
      denialReason: null,
      denialNote: "",
      approvedBy: null,
      belowRule: "Unknown",
      ruleRef: null,
      checklist: BASE_CHECKLIST.map((c) => ({ ...c, done: false })),
      dates: { identified: isoDay(new Date()), approved: null, submitted: null, response: null, outcome: null },
      source: "Synthetic",
    };
    saveDispute({ ...base, draft: draftPackage(base) }, { action: "Created dispute", detail: `${pbm} · ${issue} · ${fmt.money2(base.eligible)}` }, [
      { role: "Finance", message: `New dispute ${id} for ${pbm} needs review (${fmt.currency(base.eligible)})` },
    ]);
    addItem({
      title: `Review and approve dispute ${id} (${pbm})`,
      source: "Revenue Leakage",
      expectedValue: base.eligible,
      role: "Finance",
      dueDate: addDays(Math.max(0, Math.min(7, daysUntil(deadline) - 10))),
      disputeId: id,
    });
    onOpenChange(false);
    setDrug("");
    setAmount("");
    setClaims("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New dispute</DialogTitle>
          <DialogDescription>Starts at Identified and creates a review task for the Finance team. Use synthetic values only.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">PBM</label>
            <Select value={pbm} onValueChange={setPbm}>
              <SelectTrigger aria-label="PBM"><SelectValue /></SelectTrigger>
              <SelectContent>{PBMS.map((p) => (<SelectItem key={p} value={p}>{p}</SelectItem>))}</SelectContent>
            </Select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Contract reference</label>
            <Select value={clauseRef} onValueChange={setClauseRef}>
              <SelectTrigger aria-label="Contract reference"><SelectValue /></SelectTrigger>
              <SelectContent>{CLAUSE_REFS.map((c) => (<SelectItem key={c} value={c}>{c}</SelectItem>))}</SelectContent>
            </Select>
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-semibold mb-1">Issue</label>
            <Select value={issue} onValueChange={setIssue}>
              <SelectTrigger aria-label="Issue"><SelectValue /></SelectTrigger>
              <SelectContent>{ISSUES.map((c) => (<SelectItem key={c} value={c}>{c}</SelectItem>))}</SelectContent>
            </Select>
          </div>
          <div>
            <label htmlFor="nd-drug" className="block text-xs font-semibold mb-1">Drug</label>
            <Input id="nd-drug" value={drug} onChange={(e) => setDrug(e.target.value)} placeholder="e.g. Atorvastatin 40 mg" />
          </div>
          <div>
            <label htmlFor="nd-amt" className="block text-xs font-semibold mb-1">Amount at stake ($)</label>
            <Input id="nd-amt" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="25000" />
          </div>
          <div>
            <label htmlFor="nd-dl" className="block text-xs font-semibold mb-1">Appeal deadline</label>
            <Input id="nd-dl" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </div>
          <div>
            <label htmlFor="nd-claims" className="block text-xs font-semibold mb-1">Claim IDs (optional)</label>
            <Input id="nd-claims" value={claims} onChange={(e) => setClaims(e.target.value)} placeholder="CLM-A-000123, …" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={create} disabled={!valid}>
            <Plus className="h-4 w-4" /> Create dispute
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function LeakageRecovery() {
  const { disputes, saveDispute } = useActions();
  const [pbmFilter, setPbmFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const selected = disputes.find((d) => d.id === openId) ?? null;

  const totals = useMemo(() => disputeTotals(disputes), [disputes]);
  const queue = useMemo(() => submitNextQueue(disputes).slice(0, 6), [disputes]);
  const byPbm = useMemo(() => winRateBy(disputes, (d) => d.pbm), [disputes]);
  const byClause = useMemo(() => winRateBy(disputes, (d) => d.clauseRef), [disputes]);
  const reasons = useMemo(() => denialReasonCounts(disputes), [disputes]);
  const stageTotals = useMemo(
    () =>
      DISPUTE_STAGES.map((s) => {
        const rows = disputes.filter((d) => d.stage === s);
        const amount = rows.reduce((sum, d) => sum + (s === "Recovered" || s === "Partially recovered" ? d.recovered : s === "Denied" ? d.denied : d.eligible), 0);
        return { stage: s, count: rows.length, amount };
      }),
    [disputes],
  );
  const filtered = disputes.filter((d) => (pbmFilter === "all" || d.pbm === pbmFilter) && (stageFilter === "all" || d.stage === stageFilter));
  const openDisputes = disputes.filter((d) => d.stage === "Identified" || d.stage === "Ready to submit");

  const applyFix = (fixId: string, label: string) => {
    for (const d of openDisputes) {
      if (d.checklist.some((c) => c.id === fixId)) continue;
      saveDispute({ ...d, checklist: [...d.checklist, { id: fixId, label, done: false }] }, { action: "Added checklist item", detail: `From Learning panel: ${label}` });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Revenue Leakage Recovery"
        subtitle="Recover money already lost. Each PBM payment discrepancy becomes a dispute that moves from Identified to a confirmed outcome, with the evidence, deadline and decision recorded along the way."
      >
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus className="h-3.5 w-3.5" /> New dispute
        </Button>
      </PageHeader>

      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <KpiTile label="Identified" value={fmt.currency(totals.identified)} comparison={`${disputes.length} disputes`} accent="orange" tier="Recoverable" />
        <KpiTile label="To submit" value={fmt.currency(totals.toSubmit)} comparison={`${openDisputes.length} not yet sent`} accent="orange" tier="Recoverable" />
        <KpiTile label="With the PBM" value={fmt.currency(totals.inFlight)} comparison="submitted or under review" accent="blue" tier="Recoverable" />
        <KpiTile label="Recovered" value={fmt.currency(totals.recovered)} comparison="confirmed by the PBM" accent="green" tier="Realized" />
        <KpiTile label="Denied" value={fmt.currency(totals.denied)} comparison="incl. partial denials" accent="red" tier="Observed" />
        <KpiTile
          label="Win rate"
          value={totals.winRate == null ? "—" : fmt.pct(totals.winRate * 100)}
          comparison={`${totals.wonCount} of ${totals.decidedCount} decided`}
          accent="green"
          tier="Observed"
        />
      </div>

      <DemoBanner>
        Synthetic disputes, shared by everyone using the app. Contract clauses and claim IDs are fictional. Approving and marking a dispute as
        submitted are <strong>recorded in this app only; nothing is sent to a PBM</strong>. Only amounts the PBM confirms count as Realized.
      </DemoBanner>

      {/* Pipeline */}
      <div>
        <SectionTitle>Dispute lifecycle</SectionTitle>
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {stageTotals.map((s) => (
            <button
              key={s.stage}
              onClick={() => setStageFilter(stageFilter === s.stage ? "all" : s.stage)}
              className={`rounded-lg border bg-card p-3 text-left transition-colors hover:border-[var(--pub-green)] ${stageFilter === s.stage ? "border-[var(--pub-green)] ring-1 ring-[var(--pub-green)]" : "border-[var(--border)]"}`}
              aria-pressed={stageFilter === s.stage}
            >
              <div className="flex items-center justify-between gap-1">
                <PriceTag tone={stageTone(s.stage)} className="text-[10px]">{s.stage}</PriceTag>
                <span className="text-xs text-[var(--muted-foreground)]">{s.count}</span>
              </div>
              <p className="mt-2 text-lg font-extrabold tabular-nums">{fmt.currency(s.amount)}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Submit next */}
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlarmClock className="h-4 w-4 text-[var(--pub-orange)]" aria-hidden /> Submit next
              <InfoTip>Disputes not yet sent, ranked by expected value (amount × modeled chance of recovery). Anything due within 14 days jumps to the top.</InfoTip>
            </CardTitle>
            <CardDescription>Work this list top to bottom so nothing misses its appeal window</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dispute</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead className="text-right">At stake</TableHead>
                  <TableHead className="text-right">Chance</TableHead>
                  <TableHead className="text-right">Expected value</TableHead>
                  <TableHead>Deadline</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {queue.map(({ d, ev }) => (
                  <TableRow key={d.id}>
                    <TableCell className="whitespace-normal">
                      <p className="font-mono text-xs">{d.id}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">{d.pbm} · {d.clause}</p>
                    </TableCell>
                    <TableCell><PriceTag tone={stageTone(d.stage)}>{d.stage}</PriceTag></TableCell>
                    <TableCell className="text-right tabular-nums">{fmt.currency(d.eligible)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt.pct(d.likelihood * 100)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <span className="tabular-nums font-semibold">{fmt.currency(ev)}</span>
                        <EvidenceTag tier="Hypothetical" />
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap"><Deadline d={d} /></TableCell>
                    <TableCell><Button size="sm" variant="outline" onClick={() => setOpenId(d.id)}>Open</Button></TableCell>
                  </TableRow>
                ))}
                {queue.length === 0 && (
                  <TableRow><TableCell colSpan={7} className="py-6 text-center text-sm text-[var(--muted-foreground)]">Everything identified has been submitted.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Learning */}
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-[var(--pub-green)]" aria-hidden /> Learning from denials
            </CardTitle>
            <CardDescription>Why PBMs said no, and what to check before the next submission</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {reasons.length === 0 && <p className="text-xs text-[var(--muted-foreground)]">No denials recorded yet.</p>}
            {reasons.map((r) => {
              const fix = LEARNING_FIXES[r.reason];
              const pending = openDisputes.filter((d) => !d.checklist.some((c) => c.id === fix.id)).length;
              return (
                <div key={r.reason} className="rounded-md border border-[var(--border)] p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{r.reason}</p>
                    <span className="flex items-center gap-1 text-xs tabular-nums">
                      {r.count} · {fmt.currency(r.amount)} <EvidenceTag tier="Observed" />
                    </span>
                  </div>
                  <p className="text-xs text-[var(--muted-foreground)]">{fix.tip}</p>
                  <Button size="sm" variant="outline" className="h-7 text-xs" disabled={pending === 0} onClick={() => applyFix(fix.id, fix.label)}>
                    <ListPlus className="h-3.5 w-3.5" /> {pending === 0 ? "On every open checklist" : `Add check to ${pending} open dispute${pending === 1 ? "" : "s"}`}
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* All disputes */}
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>All disputes</CardTitle>
              <CardDescription>Underpayments, incorrect adjustments and fee errors vs contract terms. Open one for its evidence and next step.</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Select value={pbmFilter} onValueChange={setPbmFilter}>
                <SelectTrigger className="w-[130px]" aria-label="PBM filter"><SelectValue placeholder="All PBMs" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All PBMs</SelectItem>
                  {PBMS.map((p) => (<SelectItem key={p} value={p}>{p}</SelectItem>))}
                </SelectContent>
              </Select>
              <Select value={stageFilter} onValueChange={(v) => setStageFilter(v === "all" || isStage(v) ? v : "all")}>
                <SelectTrigger className="w-[170px]" aria-label="Stage filter"><SelectValue placeholder="All stages" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All stages</SelectItem>
                  {DISPUTE_STAGES.map((s) => (<SelectItem key={s} value={s}>{s}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>PBM</TableHead>
                <TableHead>Issue</TableHead>
                <TableHead>Clause</TableHead>
                <TableHead className="text-right">Eligible</TableHead>
                <TableHead className="text-right">Recovered</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>
                  <span className="inline-flex items-center gap-1">
                    Below state floor?
                    <InfoTip>Whether the claim was paid under an applicable state reimbursement floor. Illustrative, needs legal review.</InfoTip>
                  </span>
                </TableHead>
                <TableHead>Deadline</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-mono text-xs">{d.id}</TableCell>
                  <TableCell>{d.pbm}</TableCell>
                  <TableCell className="w-[190px] whitespace-normal text-xs">{d.clause}</TableCell>
                  <TableCell className="font-mono text-xs">{d.clauseRef}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt.currency(d.eligible)}</TableCell>
                  <TableCell className="text-right tabular-nums text-[var(--pub-green)]">{d.recovered ? fmt.currency(d.recovered) : "—"}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <PriceTag tone={stageTone(d.stage)}>{d.stage}</PriceTag>
                      <EvidenceTag tier={isWon(d) ? "Realized" : d.stage === "Denied" ? "Observed" : "Recoverable"} />
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">
                    <span className={d.belowRule === "Yes" ? "font-semibold text-[var(--pub-red)]" : d.belowRule === "Unknown" ? "text-[var(--muted-foreground)]" : ""}>{d.belowRule}</span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap"><Deadline d={d} /></TableCell>
                  <TableCell><Button variant="outline" size="sm" onClick={() => setOpenId(d.id)}>Open</Button></TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow><TableCell colSpan={10} className="text-center text-sm text-[var(--muted-foreground)] py-6">No disputes match these filters.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
          <div className="mt-2 flex items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
            Below-floor flags use the illustrative rules below. <LegalLabel />
          </div>
        </CardContent>
      </Card>

      {/* Win rates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {(
          [
            ["Win rate by PBM", "PBM", byPbm],
            ["Win rate by contract clause", "Clause", byClause],
          ] as const
        ).map(([title, keyLabel, rows]) => (
          <Card key={title} className="min-w-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">{title} <EvidenceTag tier="Observed" /></CardTitle>
              <CardDescription>Decided disputes only (recovered, partially recovered or denied)</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{keyLabel}</TableHead>
                    <TableHead className="text-right">Decided</TableHead>
                    <TableHead>Win rate</TableHead>
                    <TableHead className="text-right">Recovered</TableHead>
                    <TableHead className="text-right">Denied</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.name}>
                      <TableCell className="text-xs font-semibold">{r.name}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.decided}</TableCell>
                      <TableCell><RateBar rate={r.rate} /></TableCell>
                      <TableCell className="text-right tabular-nums">{fmt.currency(r.recovered)}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmt.currency(r.denied)}</TableCell>
                    </TableRow>
                  ))}
                  {rows.length === 0 && (
                    <TableRow><TableCell colSpan={5} className="py-4 text-center text-xs text-[var(--muted-foreground)]">No decided disputes yet.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ))}
      </div>

      <RulesPanel kinds={["Reimbursement floor", "Appeal rights", "Federal reform"]} />

      <DisputeDetail dispute={selected} onClose={() => setOpenId(null)} />
      <NewDisputeDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}
