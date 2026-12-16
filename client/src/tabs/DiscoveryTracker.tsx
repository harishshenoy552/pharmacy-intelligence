import { useMemo, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@databricks/appkit-ui/react";
import { CircleHelp, ListChecks } from "lucide-react";
import { DemoBanner, PageHeader, PriceTag, SectionTitle } from "../components/common";
import { DRIVERS, INPUTS } from "../lib/valueModel";
import { useValue } from "../lib/valueStore";
import { DataSlice } from "../components/dataSlice";
import { PilotPlanner } from "../components/pilotPlanner";

type ReqStatus = "Not requested" | "Requested" | "Received" | "Validated";
const STATUS_ORDER: ReqStatus[] = ["Not requested", "Requested", "Received", "Validated"];
type Sensitivity = "Standard" | "Sensitive" | "PHI" | "Needs legal review";

type Dataset = {
  id: string;
  name: string;
  why: string;
  system: string;
  owner: string;
  cadence: string;
  sensitivity: Sensitivity;
  starter: boolean;
};

const DATASETS: Dataset[] = [
  { id: "claims", name: "Prescription claims", why: "Counts, reimbursement, patient payments, reversals and final adjustments per script.", system: "Pharmacy system of record", owner: "Pharmacy Systems", cadence: "Daily", sensitivity: "PHI", starter: true },
  { id: "remittance", name: "PBM remittance & reconciliation", why: "Paid vs claimed and fee statements — the basis for discrepancy recovery.", system: "PBM EDI / 835 files", owner: "Pharmacy Finance", cadence: "Weekly", sensitivity: "Sensitive", starter: true },
  { id: "contracts", name: "PBM contracts", why: "Reimbursement formulas, dispensing/admin fees, deductions, MAC terms, renewal/termination dates, audit & dispute windows.", system: "Contract repository", owner: "Legal / Contracting", cadence: "On change", sensitivity: "Needs legal review", starter: true },
  { id: "acquisition", name: "Drug acquisition costs", why: "Cost per NDC, wholesaler invoices, manufacturer credits — needed for true per-script margin.", system: "Wholesaler / purchasing", owner: "Purchasing", cadence: "Weekly", sensitivity: "Sensitive", starter: true },
  { id: "profitability", name: "Historical pharmacy profitability", why: "Gross profit and operating cost by store, drug category and PBM, 24–36 months.", system: "Finance warehouse", owner: "FP&A", cadence: "Monthly", sensitivity: "Sensitive", starter: false },
  { id: "labor", name: "Pharmacist / tech / delivery labor", why: "Loaded hourly cost and hours — needed for the efficiency driver.", system: "HR / payroll", owner: "HR Analytics", cadence: "Monthly", sensitivity: "Sensitive", starter: false },
  { id: "exposure", name: "Medicare negotiated-drug exposure", why: "Scripts by NDC and refund timing for negotiated-price (MFP) drugs.", system: "Pharmacy + CMS files", owner: "Pharmacy Finance", cadence: "Monthly", sensitivity: "PHI", starter: false },
  { id: "volume", name: "Prescription volume & network participation", why: "Volume trends and which insurance networks each store participates in.", system: "Pharmacy system of record", owner: "Pharmacy Operations", cadence: "Weekly", sensitivity: "Standard", starter: true },
  { id: "customer", name: "De-identified customer & loyalty", why: "Visit and basket trends to size retention — de-identified or aggregated only.", system: "Loyalty platform", owner: "Privacy / CRM", cadence: "Weekly", sensitivity: "Needs legal review", starter: false },
];

const METRIC_DEFS = [
  { term: "Contribution", def: "Revenue minus directly attributable cost — which costs are in or out." },
  { term: "Gross margin", def: "Numerator and denominator: does it net patient payment and fees?" },
  { term: "Revenue per script", def: "Reimbursement only, or reimbursement plus patient payment?" },
  { term: "Treatment of patient payments", def: "Counted once in net revenue — not added on top of reimbursement." },
];

const KEY_QUESTIONS: { q: string; needs: string[] }[] = [
  { q: "How much revenue do we earn per script, and how much do we keep?", needs: ["claims", "remittance"] },
  { q: "Which PBMs have the lowest contribution margins?", needs: ["remittance", "contracts"] },
  { q: "Which drugs are consistently unprofitable?", needs: ["claims", "acquisition"] },
  { q: "How much are we losing to reimbursement discrepancies?", needs: ["remittance", "contracts"] },
  { q: "What happens if reimbursement improves by 10, 25 or 50 cents per script?", needs: ["claims", "acquisition"] },
  { q: "Which stores are most exposed?", needs: ["profitability", "volume"] },
  { q: "How much of the loss is structural vs specific to our contracts?", needs: ["contracts", "remittance", "acquisition"] },
];

const LOOP_STAGES: { name: string; what: string; needs: string[] }[] = [
  { name: "Detect", what: "Find payments below contract or cost", needs: ["remittance", "contracts", "acquisition"] },
  { name: "Dispute", what: "Build evidence bundles and submit", needs: ["remittance", "contracts", "claims"] },
  { name: "Recover", what: "Confirm what the PBM paid back", needs: ["remittance"] },
  { name: "Prevent", what: "Flag below-cost fills before filling", needs: ["claims", "acquisition", "contracts"] },
  { name: "Negotiate", what: "Bring leverage and walk-away math", needs: ["contracts", "volume", "profitability"] },
];

const sensTone = (s: Sensitivity) => (s === "PHI" || s === "Needs legal review" ? "negative" : s === "Sensitive" ? "warning" : "info");
const statusTone = (s: ReqStatus) => (s === "Validated" ? "positive" : s === "Received" ? "info" : s === "Requested" ? "warning" : "neutral");

export function DiscoveryTracker() {
  const { model } = useValue();
  const [statuses, setStatuses] = useState<Record<string, ReqStatus>>(() =>
    Object.fromEntries(DATASETS.map((d) => [d.id, d.starter ? "Requested" : "Not requested"])),
  );
  const [stagedOnly, setStagedOnly] = useState(true);

  const cycle = (id: string) =>
    setStatuses((s) => ({ ...s, [id]: STATUS_ORDER[(STATUS_ORDER.indexOf(s[id]) + 1) % STATUS_ORDER.length] }));

  const rows = stagedOnly ? DATASETS.filter((d) => d.starter) : DATASETS;
  const receivedShare = useMemo(() => {
    const vals = DATASETS.map((d) => statuses[d.id]);
    const score = vals.reduce((s, v) => s + (v === "Validated" ? 1 : v === "Received" ? 0.6 : v === "Requested" ? 0.2 : 0), 0);
    return score / DATASETS.length;
    }, [statuses]);

  const unlockedFor = (id: string) => {
    const keys = new Set(INPUTS.filter((i) => i.dataset === id).map((i) => i.driver));
    return DRIVERS.filter((d) => keys.has(d.key));
  };

  const answerStatus = (needs: string[]): { label: string; tone: "positive" | "warning" | "neutral" } => {
    const ok = needs.filter((n) => statuses[n] === "Received" || statuses[n] === "Validated").length;
    if (ok === needs.length) return { label: "Answerable", tone: "positive" };
    if (ok > 0) return { label: "Partially answerable", tone: "warning" };
    return { label: "Not answerable yet", tone: "neutral" };
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discovery Tracker"
        subtitle="What the pharmacy needs to provide to turn the modeled business case into validated numbers — and how each dataset firms up the Value tab."
        icon={<ListChecks className="h-5 w-5" />}
      >
        <label className="flex items-center gap-2 text-xs no-print">
          <input type="checkbox" checked={stagedOnly} onChange={(e) => setStagedOnly(e.target.checked)} className="h-4 w-4 accent-[var(--pub-green)]" />
          Show staged starter set only
        </label>
      </PageHeader>

      <DemoBanner>
        Source systems and owners are generic placeholders for this demo. Requesting data here is illustrative — it does not connect to
        any real system.
      </DemoBanner>

      {/* Progress linked to Value readiness */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Value-tab data readiness</p>
              <span className="text-sm font-bold tabular-nums">{Math.round(model.readiness * 100)}%</span>
            </div>
            <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-[var(--muted)]">
              <div className="h-full rounded-full bg-[var(--pub-green)] transition-all duration-500" style={{ width: `${model.readiness * 100}%` }} />
            </div>
            <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">Rises as you validate assumptions on the Value tab.</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Data request progress</p>
              <span className="text-sm font-bold tabular-nums">{Math.round(receivedShare * 100)}%</span>
            </div>
            <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-[var(--muted)]">
              <div className="h-full rounded-full bg-[var(--pub-blue)] transition-all duration-500" style={{ width: `${receivedShare * 100}%` }} />
            </div>
            <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">Weighted by Requested / Received / Validated status below.</p>
          </CardContent>
        </Card>
      </div>

      {/* Dataset table */}
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Data the pharmacy would provide</CardTitle>
          <CardDescription>{stagedOnly ? "Minimum starter set — 12 months of claims & remittances for 1–2 PBMs, acquisition costs, a handful of stores" : "Full set"} · click a status chip to advance it</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dataset</TableHead>
                <TableHead>Why it matters</TableHead>
                <TableHead>Source / owner</TableHead>
                <TableHead>Cadence</TableHead>
                <TableHead>Sensitivity</TableHead>
                <TableHead>Unlocks</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="align-top">
                    <p className="font-medium">{d.name}</p>
                    {d.starter && <span className="text-[10px] font-semibold text-[var(--pub-green)]">starter set</span>}
                  </TableCell>
                  <TableCell className="max-w-[260px] whitespace-normal align-top text-xs text-[var(--muted-foreground)]">{d.why}</TableCell>
                  <TableCell className="align-top text-xs">
                    {d.system}
                    <span className="block text-[var(--muted-foreground)]">{d.owner}</span>
                  </TableCell>
                  <TableCell className="align-top text-xs">{d.cadence}</TableCell>
                  <TableCell className="align-top"><PriceTag tone={sensTone(d.sensitivity)}>{d.sensitivity}</PriceTag></TableCell>
                  <TableCell className="align-top">
                    <div className="flex flex-wrap gap-1">
                      {unlockedFor(d.id).map((dr) => (
                        <span key={dr.key} className="rounded bg-[var(--muted)] px-1.5 py-0.5 text-[10px]">{dr.title.split(" ")[0]}</span>
                      ))}
                      {unlockedFor(d.id).length === 0 && <span className="text-[10px] text-[var(--muted-foreground)]">MFP view</span>}
                    </div>
                  </TableCell>
                  <TableCell className="align-top">
                    <button onClick={() => cycle(d.id)} title="Click to advance status">
                      <PriceTag tone={statusTone(statuses[d.id])}>{statuses[d.id]}</PriceTag>
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Metric definitions + key questions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Agree these definitions first</CardTitle>
            <CardDescription>Shared metric definitions prevent arguing about the number later</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {METRIC_DEFS.map((m) => (
                <li key={m.term} className="text-sm">
                  <span className="font-semibold">{m.term}:</span> <span className="text-[var(--muted-foreground)]">{m.def}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5"><CircleHelp className="h-4 w-4" /> Key questions the data should answer</CardTitle>
            <CardDescription>Status reflects which datasets are Received or Validated above</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5">
              {KEY_QUESTIONS.map((k) => {
                const a = answerStatus(k.needs);
                return (
                  <li key={k.q} className="flex items-start justify-between gap-3">
                    <span className="text-sm">{k.q}</span>
                    <PriceTag tone={a.tone} className="shrink-0">{a.label}</PriceTag>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Closed loop readiness */}
      <div>
        <SectionTitle tip="Each step of the recovery loop needs specific datasets. A step is ready once all of them are received or validated above.">
          Closed-loop readiness
        </SectionTitle>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-5 gap-2">
          {LOOP_STAGES.map((st) => {
            const ok = st.needs.filter((n) => statuses[n] === "Received" || statuses[n] === "Validated");
            const missing = st.needs.filter((n) => !ok.includes(n)).map((n) => DATASETS.find((d) => d.id === n)?.name ?? n);
            const label = missing.length === 0 ? "Ready" : ok.length > 0 ? "Partly ready" : "Blocked";
            return (
              <Card key={st.name} className="min-w-0">
                <CardContent className="pt-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-sm font-bold">{st.name}</p>
                    <PriceTag tone={missing.length === 0 ? "positive" : ok.length > 0 ? "warning" : "neutral"}>{label}</PriceTag>
                  </div>
                  <p className="text-[11px] text-[var(--muted-foreground)]">{st.what}</p>
                  <p className="text-[11px]">{missing.length === 0 ? "All data in hand." : `Needs: ${missing.join(", ")}`}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      <DataSlice />
      <PilotPlanner />
    </div>
  );
}
