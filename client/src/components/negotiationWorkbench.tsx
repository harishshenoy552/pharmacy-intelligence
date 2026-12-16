// Negotiation workbench: what leverage we hold with a PBM, what walking away would cost, and a brief to take into the room.
import { useState } from "react";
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
  Slider,
} from "@databricks/appkit-ui/react";
import { AlertTriangle, Download, FileText, Handshake, ListPlus } from "lucide-react";
import { InfoTip, SectionTitle } from "./common";
import { EvidenceTag } from "./evidence";
import { LegalLabel, RulesPanel } from "./rules";
import type { Tier } from "../lib/tiers";
import { fmt } from "../lib/format";
import type { Pbm } from "../lib/data";
import { useActions } from "../lib/actionStore";
import { winRateBy } from "../lib/disputes";
import { LEVERAGE, walkAway } from "../lib/negotiation";
import { LEGAL_LABEL } from "../lib/rules";

function Fact({ label, value, tier, note }: { label: string; value: string; tier: Tier; note: string }) {
  return (
    <div className="rounded-md border border-[var(--border)] p-3">
      <p className="text-[11px] uppercase tracking-wide text-[var(--muted-foreground)]">{label}</p>
      <p className="mt-1 flex items-center gap-1.5 text-lg font-extrabold tabular-nums">
        {value} <EvidenceTag tier={tier} />
      </p>
      <p className="text-xs text-[var(--muted-foreground)]">{note}</p>
    </div>
  );
}

function Assumption({ id, label, value, onChange, hint }: { id: string; label: string; value: number; onChange: (v: number) => void; hint: string }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-xs font-semibold">{label}</label>
        <span className="text-xs font-bold tabular-nums">{value}%</span>
      </div>
      <Slider id={id} className="mt-2" value={[value]} min={0} max={100} step={5} onValueChange={(v) => onChange(v[0])} aria-label={label} />
      <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">{hint}</p>
    </div>
  );
}

export function NegotiationWorkbench({ pbm }: { pbm: Pbm }) {
  const { disputes, items, addItem } = useActions();
  const [retained, setRetained] = useState(20);
  const [churn, setChurn] = useState(35);
  const [briefOpen, setBriefOpen] = useState(false);
  const lev = LEVERAGE[pbm.id];
  if (!lev) {
    return (
      <Card>
        <CardContent className="py-6 text-sm text-[var(--muted-foreground)]">
          {pbm.name} isn&apos;t a PBM contract, so there&apos;s nothing to negotiate. Pick PBM A to D in the table above.
        </CardContent>
      </Card>
    );
  }

  const wa = walkAway(pbm, lev, retained / 100, churn / 100);
  const record = winRateBy(disputes.filter((d) => d.pbm === pbm.name), () => pbm.name)[0];
  const open = disputes.filter((d) => d.pbm === pbm.name && (d.stage === "Submitted" || d.stage === "Under PBM review")).reduce((s, d) => s + d.submitted, 0);
  const taskTitle = `Prepare ${pbm.name} negotiation using the workbench brief`;
  const taskExists = items.some((t) => t.title === taskTitle);

  const brief = `NEGOTIATION BRIEF: ${pbm.name}
Synthetic demonstration data. Internal preparation only; not shared with the PBM by this app.

Where we stand
- Scripts: ${fmt.int(pbm.scripts)} a year, ${fmt.unit(pbm.marginPerScript)} margin per script (observed)
- Annual pharmacy contribution: ${fmt.currency(pbm.contribution)} (observed)

Our leverage
- ${fmt.int(lev.households)} households fill under ${pbm.name}; their grocery and front-store contribution is about ${fmt.currency(lev.households * lev.basketPerHousehold)} a year (modeled)
- We are ${fmt.pct(lev.networkShare * 100)} of ${pbm.name}'s in-network pharmacies in ${lev.networkCounties} counties (observed)
- Dispute record with ${pbm.name}: ${record ? `${record.won} of ${record.decided} won, ${fmt.currency(record.recovered)} recovered` : "no decided disputes yet"}; ${fmt.currency(open)} currently with the PBM

Walk-away analysis (hypothetical)
- Assumes ${retained}% of members keep filling with us and ${churn}% of the rest stop shopping the store
- Pharmacy effect: ${fmt.signedCurrency(wa.pharmacyEffect)}; basket effect: ${fmt.signedCurrency(wa.basketEffect)}
- Net effect of leaving the network: ${fmt.signedCurrency(wa.net)}

Rules to raise (${LEGAL_LABEL})
- Applicable state reimbursement floors and any-willing-pharmacy rules in our operating states
- Federal PBM reform proposals on transparency and contract terms

Asks
- Reimbursement floor at or above acquisition cost on generics
- Dispensing fee and adjustment terms in line with our healthiest contract
- Faster dispute response times`;

  const download = () => {
    const url = URL.createObjectURL(new Blob([brief], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `negotiation-brief-${pbm.id.toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <SectionTitle>Negotiation workbench: {pbm.name}</SectionTitle>
          <p className="text-sm text-[var(--muted-foreground)]">What we bring to the table, what walking away would really cost, and a brief to take into the meeting.</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={taskExists} onClick={() => addItem({ title: taskTitle, source: "PBM Profitability", expectedValue: Math.max(0, -pbm.contribution), role: "Contracting" })}>
            <ListPlus className="h-3.5 w-3.5" /> {taskExists ? "Task created" : "Task for Contracting"}
          </Button>
          <Button size="sm" onClick={() => setBriefOpen(true)}>
            <FileText className="h-3.5 w-3.5" /> Export negotiation brief
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
        <Card className="min-w-0 xl:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Handshake className="h-4 w-4 text-[var(--pub-green)]" aria-hidden /> Leverage
            </CardTitle>
            <CardDescription>Facts that make us hard to replace. Households are anonymous counts, never individuals.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Fact label="Households filling here" value={fmt.count(lev.households)} tier="Observed" note={`${fmt.pct(pbm.shareOfScripts * 100)} of our scripts`} />
            <Fact label="Their basket contribution" value={`${fmt.currency(lev.households * lev.basketPerHousehold)}/yr`} tier="Hypothetical" note="Grocery + front store, modeled per household" />
            <Fact label="Network presence" value={fmt.pct(lev.networkShare * 100)} tier="Observed" note={`of ${pbm.name}'s in-network pharmacies in ${lev.networkCounties} counties`} />
            <Fact
              label="Dispute record"
              value={record ? `${record.won}/${record.decided} won` : "None decided"}
              tier="Observed"
              note={`${fmt.currency(record?.recovered ?? 0)} recovered · ${fmt.currency(open)} with the PBM now`}
            />
            <div className="sm:col-span-2 flex flex-wrap items-center gap-2 rounded-md bg-[var(--muted)] p-3 text-xs">
              <span>Any-willing-pharmacy and reimbursement-floor rules may strengthen our position in some states.</span>
              <LegalLabel />
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0 xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Walk-away analysis <EvidenceTag tier="Hypothetical" />
              <InfoTip>If we left {pbm.name}&apos;s network: pharmacy effect = margin per script × scripts we lose (a gain when the margin is negative); basket effect = lost households × share who stop shopping × their basket contribution.</InfoTip>
            </CardTitle>
            <CardDescription>Annual effect of leaving the network, under your assumptions</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Assumption id="wa-retained" label="Members who keep filling with us" value={retained} onChange={setRetained} hint="Pay cash or switch plans to stay" />
            <Assumption id="wa-churn" label="Lost households who stop shopping" value={churn} onChange={setChurn} hint="Of the households that move their prescriptions elsewhere" />
            <div className="space-y-1 rounded-md border border-[var(--border)] p-3 text-sm">
              <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Scripts lost</span><span className="tabular-nums">{fmt.count(wa.scriptsLost)}</span></div>
              <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Pharmacy effect</span><span className={`tabular-nums ${wa.pharmacyEffect < 0 ? "text-[var(--pub-red)]" : "text-[var(--pub-green)]"}`}>{fmt.signedCurrency(wa.pharmacyEffect)}</span></div>
              <div className="flex justify-between"><span className="text-[var(--muted-foreground)]">Basket effect</span><span className={`tabular-nums ${wa.basketEffect < 0 ? "text-[var(--pub-red)]" : "text-[var(--pub-green)]"}`}>{fmt.signedCurrency(wa.basketEffect)}</span></div>
              <div className="flex justify-between border-t border-dashed border-[var(--border)] pt-1 font-bold"><span>Net effect of walking away</span><span className={`tabular-nums ${wa.net < 0 ? "text-[var(--pub-red)]" : "text-[var(--pub-green)]"}`}>{fmt.signedCurrency(wa.net)}</span></div>
            </div>
            <ul className="space-y-1.5 text-xs">
              <li className="flex gap-1.5"><AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--pub-orange)]" aria-hidden /> Members in {lev.networkCounties} counties could lose a nearby in-network pharmacy. Weigh patient access before treating exit as an option.</li>
              <li className="flex gap-1.5"><AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--pub-orange)]" aria-hidden /> {wa.net < 0 ? "Walking away costs more than it saves: use it as leverage, not a plan." : "Leaving would remove a loss, but re-entry terms may be worse."}</li>
              <li className="flex gap-1.5"><AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--pub-orange)]" aria-hidden /> Both assumptions are guesses until tested; treat the result as a range, not a forecast.</li>
            </ul>
          </CardContent>
        </Card>
      </div>

      <RulesPanel kinds={["Any willing pharmacy", "Reimbursement floor", "Federal reform"]} title="Rules that affect this negotiation" />

      <Dialog open={briefOpen} onOpenChange={setBriefOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Negotiation brief: {pbm.name}</DialogTitle>
            <DialogDescription>Built from the figures on this page. Download it to share; this app doesn&apos;t send it anywhere.</DialogDescription>
          </DialogHeader>
          <pre className="max-h-[55vh] overflow-auto whitespace-pre-wrap rounded-md bg-[var(--muted)] p-4 text-xs leading-relaxed">{brief}</pre>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBriefOpen(false)}>Close</Button>
            <Button onClick={download}>
              <Download className="h-4 w-4" /> Download brief
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
