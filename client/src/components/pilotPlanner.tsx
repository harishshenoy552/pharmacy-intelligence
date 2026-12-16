// 90-day pilot plan: what's treated, what it's compared against, who owns it, and measured vs assumed results.
import { useState } from "react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@databricks/appkit-ui/react";
import { CalendarRange, FlaskConical, RefreshCw, Save } from "lucide-react";
import { EvidenceTag } from "./evidence";
import { fmt } from "../lib/format";
import { useActions } from "../lib/actionStore";
import { addDays, DAY, isWon } from "../lib/disputes";
import type { PilotPlan } from "../lib/workflowTypes";

const TREATED: Record<PilotPlan["treatedType"], string[]> = {
  PBM: ["PBM A", "PBM B", "PBM C", "PBM D"],
  "Store group": ["Pilot store group (20 stores)", "Tampa region stores", "Atlanta region stores"],
};
const COMPARISONS = ["PBM B, C and D over the same 90 days", "Matched stores, same region", "Same PBM, prior 90 days"];
const ALL_METRICS = ["Recovered dollars", "Dispute win rate", "Days to recovery", "Below-cost fills prevented"];

const SCHEDULE = [
  { day: 0, label: "Baseline locked", detail: "Freeze the comparison group and starting numbers" },
  { day: 14, label: "First disputes submitted", detail: "Work the Submit next queue for the treated group" },
  { day: 45, label: "First PBM decisions", detail: "Record outcomes and denial reasons" },
  { day: 75, label: "Mid-course review", detail: "Apply Learning panel fixes to open disputes" },
  { day: 90, label: "Readout", detail: "Measured vs assumed results go to leadership" },
];

export function PilotPlanner() {
  const { pilot, savePilot, disputes } = useActions();
  const [draft, setDraft] = useState<PilotPlan>(pilot);
  const [lastSeen, setLastSeen] = useState(pilot);
  // Pick up changes saved by other viewers unless this viewer has unsaved edits.
  if (pilot !== lastSeen) {
    setLastSeen(pilot);
    if (JSON.stringify(draft) === JSON.stringify(lastSeen)) setDraft(pilot);
  }
  const dirty = JSON.stringify(draft) !== JSON.stringify(pilot);
  const set = <K extends keyof PilotPlan>(k: K, v: PilotPlan[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const start = new Date(`${draft.startDate}T00:00:00`);

  const pullMeasured = () => {
    const since = pilot.startDate;
    const decided = disputes.filter((d) => d.pbm === pilot.treated && d.dates.outcome && d.dates.outcome >= since && (isWon(d) || d.stage === "Denied"));
    const won = decided.filter(isWon);
    const recovered = won.reduce((s, d) => s + d.recovered, 0);
    const days = decided.filter((d) => d.dates.identified).map((d) => (new Date(`${d.dates.outcome}T00:00:00`).getTime() - new Date(`${d.dates.identified}T00:00:00`).getTime()) / DAY);
    const next: PilotPlan = {
      ...pilot,
      measuredRecovered: recovered,
      measuredWinRate: decided.length ? won.length / decided.length : null,
      measuredDays: days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : null,
    };
    savePilot(next, { action: "Updated measured results", detail: `${decided.length} decided disputes for ${pilot.treated} since ${since}: ${fmt.money2(recovered)} recovered` });
    setDraft(next);
  };

  return (
    <Card className="min-w-0">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-[var(--pub-green)]" aria-hidden /> 90-day pilot plan
            </CardTitle>
            <CardDescription>Prove recovery on a treated group against a comparison group, instead of arguing it in a model. Saved for everyone.</CardDescription>
          </div>
          <Button
            size="sm"
            disabled={!dirty}
            onClick={() => savePilot(draft, { action: "Saved pilot plan", detail: `${draft.treated} vs ${draft.comparison}, starting ${draft.startDate}` })}
          >
            <Save className="h-3.5 w-3.5" /> Save plan
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Treat by</label>
            <Select
              value={draft.treatedType}
              onValueChange={(v) => {
                if (v === "PBM" || v === "Store group") setDraft((d) => ({ ...d, treatedType: v, treated: TREATED[v][0] }));
              }}
            >
              <SelectTrigger aria-label="Treat by"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="PBM">PBM</SelectItem>
                <SelectItem value="Store group">Store group</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Treated group</label>
            <Select value={draft.treated} onValueChange={(v) => set("treated", v)}>
              <SelectTrigger aria-label="Treated group"><SelectValue /></SelectTrigger>
              <SelectContent>{TREATED[draft.treatedType].map((t) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}</SelectContent>
            </Select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Compared against</label>
            <Select value={draft.comparison} onValueChange={(v) => set("comparison", v)}>
              <SelectTrigger aria-label="Compared against"><SelectValue /></SelectTrigger>
              <SelectContent>{COMPARISONS.map((t) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}</SelectContent>
            </Select>
          </div>
          <div>
            <label htmlFor="pilot-start" className="block text-xs font-semibold mb-1">Start date</label>
            <Input id="pilot-start" type="date" value={draft.startDate} onChange={(e) => e.target.value && set("startDate", e.target.value)} />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-semibold mb-1.5">Success metrics</p>
            <div className="flex flex-wrap gap-1.5">
              {ALL_METRICS.map((m) => {
                const on = draft.metrics.includes(m);
                return (
                  <button
                    key={m}
                    aria-pressed={on}
                    onClick={() => set("metrics", on ? draft.metrics.filter((x) => x !== m) : [...draft.metrics, m])}
                    className={`rounded-full border px-2.5 py-1 text-xs ${on ? "border-[var(--pub-green)] bg-[var(--pub-green)] text-white" : "border-[var(--border)] text-[var(--muted-foreground)]"}`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold mb-1.5">Owners</p>
            <div className="space-y-1.5">
              {draft.owners.map((o, i) => (
                <div key={o.role} className="flex items-center gap-2">
                  <span className="w-[110px] text-xs text-[var(--muted-foreground)]">{o.role}</span>
                  <Input
                    aria-label={`${o.role} owner`}
                    className="h-8 text-xs"
                    value={o.name}
                    onChange={(e) => set("owners", draft.owners.map((x, k) => (k === i ? { ...x, name: e.target.value.slice(0, 80) } : x)))}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold">
            <CalendarRange className="h-3.5 w-3.5" aria-hidden /> Schedule
          </p>
          <ol className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            {SCHEDULE.map((s) => (
              <li key={s.day} className="rounded-md border border-[var(--border)] p-2">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--pub-green)]">Day {s.day}</p>
                <p className="text-xs font-semibold">{s.label}</p>
                <p className="text-[11px] tabular-nums text-[var(--muted-foreground)]">{Number.isNaN(start.getTime()) ? "—" : addDays(s.day, start)}</p>
                <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">{s.detail}</p>
              </li>
            ))}
          </ol>
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold">Measured vs assumed</p>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={pullMeasured}>
              <RefreshCw className="h-3.5 w-3.5" /> Pull results from disputes
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="rounded-md border border-[var(--border)] p-3">
              <p className="text-[11px] text-[var(--muted-foreground)]">Recovered dollars</p>
              <p className="flex items-center gap-1.5 text-sm">
                Assumed <span className="font-bold tabular-nums">{fmt.currency(pilot.assumedRecovered)}</span> <EvidenceTag tier="Hypothetical" />
              </p>
              <p className="flex items-center gap-1.5 text-sm">
                Measured{" "}
                {pilot.measuredRecovered == null ? (
                  <span className="text-[var(--muted-foreground)]">not yet</span>
                ) : (
                  <>
                    <span className="font-bold tabular-nums">{fmt.currency(pilot.measuredRecovered)}</span> <EvidenceTag tier="Realized" />
                  </>
                )}
              </p>
            </div>
            <div className="rounded-md border border-[var(--border)] p-3">
              <p className="text-[11px] text-[var(--muted-foreground)]">Dispute win rate</p>
              <p className="flex items-center gap-1.5 text-sm">
                Measured{" "}
                {pilot.measuredWinRate == null ? <span className="text-[var(--muted-foreground)]">not yet</span> : (
                  <>
                    <span className="font-bold tabular-nums">{fmt.pct(pilot.measuredWinRate * 100)}</span> <EvidenceTag tier="Observed" />
                  </>
                )}
              </p>
            </div>
            <div className="rounded-md border border-[var(--border)] p-3">
              <p className="text-[11px] text-[var(--muted-foreground)]">Days to recovery</p>
              <p className="flex items-center gap-1.5 text-sm">
                Measured{" "}
                {pilot.measuredDays == null ? <span className="text-[var(--muted-foreground)]">not yet</span> : (
                  <>
                    <span className="font-bold tabular-nums">{pilot.measuredDays} days</span> <EvidenceTag tier="Observed" />
                  </>
                )}
              </p>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">
            Measured results count only disputes for {pilot.treated} decided on or after the saved start date ({pilot.startDate}). Only confirmed
            recoveries count as Realized.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
