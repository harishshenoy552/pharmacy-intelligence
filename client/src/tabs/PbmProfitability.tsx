import { useMemo, useState } from "react";
import {
  BarChart,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LineChart,
  Slider,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@databricks/appkit-ui/react";
import { ChevronRight, RotateCcw, Save, Send, TrendingDown } from "lucide-react";
import { DemoBanner, Illustrative, InfoTip, PageHeader, PriceTag, SectionTitle, statusTone } from "../components/common";
import { fmt } from "../lib/format";
import { months, pbmaFees, pbmaMonthly, pbmaWorstCategories, pbms, stores, TTM_LABEL, TTM_VS_PRIOR_LABEL, WORSE_WINDOW, type Pbm } from "../lib/data";
import { useActions } from "../lib/actionStore";
import { NegotiationWorkbench } from "../components/negotiationWorkbench";

// Monthly reimbursement vs acquisition per script for any PBM (A uses the planted series).
function monthlyFor(pbm: Pbm) {
  if (pbm.id === "A") return pbmaMonthly;
  const acqBase = 9 + Math.abs(pbm.marginPerScript);
  return months.map((m) => {
    const acquisition = acqBase + m.idx * 0.015;
    const reimbursement = acquisition + pbm.marginPerScript + (m.idx - 12) * 0.004;
    return {
      month: m.label,
      reimbursement: Number(reimbursement.toFixed(2)),
      acquisition: Number(acquisition.toFixed(2)),
      margin: Number((reimbursement - acquisition).toFixed(2)),
    };
  });
}

type Saved = { id: number; reimb: number; dispensing: number; admin: number; projected: number };

export function PbmProfitability() {
  const [selected, setSelected] = useState<string>("A");
  const pbm = pbms.find((p) => p.id === selected)!;
  const monthly = useMemo(() => monthlyFor(pbm), [pbm]);

  // Contract simulator state (per-script dollar levers)
  const DISP_DEFAULT = 1.5;
  const ADMIN_DEFAULT = 0.8;
  const [reimb, setReimb] = useState(0);
  const [dispensing, setDispensing] = useState(DISP_DEFAULT);
  const [admin, setAdmin] = useState(ADMIN_DEFAULT);
  const [saved, setSaved] = useState<Saved[]>([]);
  const { addItem } = useActions();

  const leverDelta = reimb + (dispensing - DISP_DEFAULT) - (admin - ADMIN_DEFAULT);
  const projectedMargin = pbm.marginPerScript + leverDelta;
  const currentProfit = pbm.scripts * pbm.marginPerScript;
  const projectedProfit = pbm.scripts * projectedMargin;
  const profitDelta = projectedProfit - currentProfit;
  const reimbImpact = pbm.scripts * reimb;
  const dispImpact = pbm.scripts * (dispensing - DISP_DEFAULT);
  const adminImpact = -pbm.scripts * (admin - ADMIN_DEFAULT);

  // One-click starting points. "Break even" appears only for a loss-making PBM.
  const breakEvenReimb = Math.round(Math.ceil(-pbm.marginPerScript / 0.05 - 1e-9) * 5) / 100;
  const presets = [
    ...(pbm.marginPerScript < 0
      ? [{ label: `Break even (+${fmt.unit(breakEvenReimb)} reimbursement)`, reimb: breakEvenReimb, dispensing: DISP_DEFAULT, admin: ADMIN_DEFAULT }]
      : []),
    { label: "Ask for +$0.50 reimbursement", reimb: 0.5, dispensing: DISP_DEFAULT, admin: ADMIN_DEFAULT },
    { label: "Raise dispensing fee to $2.00", reimb: 0, dispensing: 2, admin: ADMIN_DEFAULT },
    { label: "Cut admin fee to $0.50", reimb: 0, dispensing: DISP_DEFAULT, admin: 0.5 },
    { label: "Combined ask", reimb: 0.5, dispensing: 2, admin: 0.5 },
  ];

  const resetSim = () => {
    setReimb(0);
    setDispensing(DISP_DEFAULT);
    setAdmin(ADMIN_DEFAULT);
  };
  const saveScenario = () =>
    setSaved((s) => [...s, { id: Date.now(), reimb, dispensing, admin, projected: projectedProfit }]);

  const declineStores = useMemo(
    () =>
      [...stores]
        .filter((s) => s.steepestDecline)
        .sort((a, b) => a.reimbursementDeclinePct - b.reimbursementDeclinePct)
        .slice(0, 12)
        .map((s) => ({ store: `${s.id} · ${s.city}`, decline: s.reimbursementDeclinePct })),
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="PBM Profitability"
        subtitle="Compare contract economics across pharmacy benefit managers, drill into the worst performer, and simulate contract changes before you negotiate."
      />

      <DemoBanner>
        PBMs are named PBM A–D plus a cash / other group — no real PBM names. All economics are synthetic and <strong>Illustrative</strong>.
      </DemoBanner>

      {/* Comparison table */}
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle>PBM comparison</CardTitle>
              <CardDescription>Annual scripts, margin per script and contribution · select a row to drill in</CardDescription>
            </div>
            <Illustrative />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>PBM</TableHead>
                <TableHead className="text-right">Annual scripts</TableHead>
                <TableHead className="text-right">Share</TableHead>
                <TableHead className="text-right">Margin / script</TableHead>
                <TableHead className="text-right">Contribution</TableHead>
                <TableHead>Status</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pbms.map((p) => (
                <TableRow
                  key={p.id}
                  className={`cursor-pointer ${selected === p.id ? "bg-[var(--secondary)]" : ""}`}
                  onClick={() => p.id !== "CASH" && setSelected(p.id)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === " ") && p.id !== "CASH") {
                      e.preventDefault();
                      setSelected(p.id);
                    }
                  }}
                >
                  <TableCell className="font-semibold">{p.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt.count(p.scripts)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt.ratioPct(p.shareOfScripts)}</TableCell>
                  <TableCell className={`text-right tabular-nums font-semibold ${p.marginPerScript < 0 ? "text-[var(--pub-red)]" : "text-[var(--foreground)]"}`}>
                    {fmt.unit(p.marginPerScript)}
                  </TableCell>
                  <TableCell className={`text-right tabular-nums ${p.contribution < 0 ? "text-[var(--pub-red)]" : ""}`}>{fmt.signedCurrency(p.contribution)}</TableCell>
                  <TableCell>
                    <PriceTag tone={statusTone(p.status)}>{p.status}</PriceTag>
                  </TableCell>
                  <TableCell>
                    {p.id !== "CASH" && (
                      <span className="inline-flex items-center text-xs text-[var(--pub-green)] font-semibold">
                        Drill in <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Drill-down */}
      <div className="rounded-lg border border-[var(--border)] bg-[var(--secondary)]/40 p-4 md:p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[var(--foreground)]">
            {pbm.name} drill-down <span className="text-sm font-normal text-[var(--muted-foreground)]">· {pbm.note}</span>
          </h2>
          <PriceTag tone={statusTone(pbm.status)}>{pbm.status}</PriceTag>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* reimbursement vs acquisition trend */}
          <Card className="min-w-0">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle>Reimbursement vs acquisition cost</CardTitle>
                  <CardDescription>$ per script · trailing 24 months{pbm.id === "A" ? ` · worsening last ${WORSE_WINDOW} months` : ""}</CardDescription>
                </div>
                <Illustrative />
              </div>
            </CardHeader>
            <CardContent>
              <LineChart
                data={monthly}
                xKey="month"
                yKey={["reimbursement", "acquisition"]}
                height={260}
                smooth={false}
                colors={["#3e8e3f", "#d64545"]}
                valueFormatter={(v) => fmt.unit(Number(v))}
                ariaLabel={`${pbm.name} reimbursement versus acquisition cost per script over 24 months`}
              />
            </CardContent>
          </Card>

          {/* getting worse — margin trend */}
          <Card className="min-w-0">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-1.5">
                    <TrendingDown className="h-4 w-4 text-[var(--pub-red)]" /> Margin per script — is it getting worse?
                  </CardTitle>
                  <CardDescription>Net $ per script by month</CardDescription>
                </div>
                <Illustrative />
              </div>
            </CardHeader>
            <CardContent>
              <LineChart
                data={monthly}
                xKey="month"
                yKey="margin"
                height={260}
                smooth={false}
                colorPalette="categorical"
                colors={[pbm.marginPerScript < 0 ? "#d64545" : "#3e8e3f"]}
                valueFormatter={(v) => fmt.unit(Number(v))}
                ariaLabel={`${pbm.name} net margin per script trend`}
              />
            </CardContent>
          </Card>

          {/* fee & adjustment breakdown */}
          <Card className="min-w-0">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle>Fee &amp; adjustment breakdown</CardTitle>
                  <CardDescription>$ eroding {pbm.name} margin · {TTM_LABEL}</CardDescription>
                </div>
                <Illustrative />
              </div>
            </CardHeader>
            <CardContent>
              <BarChart
                data={pbmaFees.map((f) => ({ ...f, amount: pbm.id === "A" ? f.amount : Math.round(f.amount * 0.5) }))}
                xKey="label"
                yKey="amount"
                orientation="horizontal"
                height={240}
                colorPalette="categorical"
                colors={["#f28c28"]}
                valueFormatter={(v) => fmt.currency(Number(v))}
                ariaLabel={`${pbm.name} fee and adjustment breakdown`}
              />
            </CardContent>
          </Card>

          {/* worst drug categories */}
          <Card className="min-w-0">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle>Worst drug categories</CardTitle>
                  <CardDescription>Average margin $ per script · {TTM_LABEL} · most negative first</CardDescription>
                </div>
                <Illustrative />
              </div>
            </CardHeader>
            <CardContent>
              <BarChart
                data={pbmaWorstCategories.map((c) => ({ ...c, margin: pbm.id === "A" ? c.margin : c.margin + 2.6 }))}
                xKey="category"
                yKey="margin"
                orientation="horizontal"
                height={240}
                colorPalette="categorical"
                colors={["#d64545"]}
                valueFormatter={(v) => fmt.unit(Number(v))}
                ariaLabel={`${pbm.name} worst drug categories by margin`}
              />
            </CardContent>
          </Card>
        </div>

        {/* store variation */}
        <Card className="min-w-0">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Store variation — steepest reimbursement-to-cost decline</CardTitle>
                <CardDescription>14 stores flagged; 12 deepest shown · % change in reimbursement vs cost · {TTM_VS_PRIOR_LABEL}</CardDescription>
              </div>
              <Illustrative />
            </div>
          </CardHeader>
          <CardContent>
            <BarChart
              data={declineStores}
              xKey="store"
              yKey="decline"
              orientation="horizontal"
              height={320}
              colorPalette="categorical"
              colors={["#d64545"]}
              valueFormatter={(v) => fmt.pct(Number(v))}
              ariaLabel="Stores with the steepest reimbursement-to-cost decline"
            />
          </CardContent>
        </Card>
      </div>

      {/* Contract simulator */}
      <Card className="min-w-0 border-[var(--pub-green)]/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5">
            {pbm.name} contract simulator
            <InfoTip>Projected annual profit = annual scripts × projected margin per script. Synthetic data — a planning aid for negotiations, not a forecast.</InfoTip>
          </CardTitle>
          <CardDescription>
            Test contract terms before you negotiate. Annual figures use {pbm.name}’s {fmt.count(pbm.scripts)} scripts over the {TTM_LABEL.toLowerCase()}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* How to use */}
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { t: "Pick a starting point", d: "Choose a quick scenario below, or select a different PBM in the comparison table above." },
              { t: "Move the levers", d: "Each lever starts at today's contract (the ▲ marker). Drag it to the terms you'd propose." },
              { t: "Read the result, then save", d: "See the margin and annual profit change. Save scenarios to compare, and send the best to the Action Center." },
            ].map((s, i) => (
              <li key={s.t} className="flex gap-3 rounded-lg bg-[var(--secondary)]/60 p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--pub-green)] text-xs font-bold text-white">{i + 1}</span>
                <span>
                  <span className="block text-sm font-semibold">{s.t}</span>
                  <span className="block text-xs text-[var(--muted-foreground)]">{s.d}</span>
                </span>
              </li>
            ))}
          </ol>

          {/* Quick scenarios */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Quick scenarios</p>
            <div className="flex flex-wrap gap-2">
              {presets.map((p) => {
                const on = p.reimb === reimb && p.dispensing === dispensing && p.admin === admin;
                return (
                  <Button
                    key={p.label}
                    size="sm"
                    variant={on ? "default" : "outline"}
                    onClick={() => {
                      setReimb(p.reimb);
                      setDispensing(p.dispensing);
                      setAdmin(p.admin);
                    }}
                  >
                    {p.label}
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Levers */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <LeverControl
              label="Reimbursement per script"
              help="Extra the PBM pays per script versus today — e.g. a higher generic floor or MAC rate."
              direction="paid"
              value={reimb}
              current={0}
              min={-1}
              max={2}
              step={0.05}
              onChange={setReimb}
              impact={reimbImpact}
              showAsChange
            />
            <LeverControl
              label="Dispensing fee"
              help="Fee the PBM pays us for filling each script."
              direction="paid"
              value={dispensing}
              current={DISP_DEFAULT}
              min={0}
              max={3}
              step={0.05}
              onChange={setDispensing}
              impact={dispImpact}
            />
            <LeverControl
              label="Administrative fee"
              help="Fee the PBM charges us per script for network and claim administration."
              direction="charged"
              value={admin}
              current={ADMIN_DEFAULT}
              min={0}
              max={2}
              step={0.05}
              onChange={setAdmin}
              impact={adminImpact}
            />
          </div>

          {/* Result as an equation */}
          <div className="rounded-lg border border-[var(--border)] bg-card p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">How the result is calculated</p>
            <div className="flex flex-wrap items-stretch gap-2 text-sm">
              <EqBox label="Today's margin / script" value={fmt.unit(pbm.marginPerScript)} />
              <EqOp>+</EqOp>
              <EqBox label="Lever changes / script" value={`${leverDelta >= 0 ? "+" : "-"}${fmt.unit(Math.abs(leverDelta))}`} tone={leverDelta > 0 ? "positive" : leverDelta < 0 ? "negative" : undefined} />
              <EqOp>=</EqOp>
              <EqBox label="Projected margin / script" value={fmt.unit(projectedMargin)} tone={projectedMargin >= 0 ? "positive" : "negative"} />
              <EqOp>×</EqOp>
              <EqBox label="Scripts / year" value={fmt.count(pbm.scripts)} />
              <EqOp>=</EqOp>
              <EqBox label="Projected annual profit" value={fmt.signedCurrency(projectedProfit)} tone={projectedProfit >= 0 ? "positive" : "negative"} strong />
            </div>
            <p className="mt-3 text-sm">
              {projectedMargin < 0 ? (
                <>
                  <span className="font-semibold text-[var(--pub-red)]">Still below break-even:</span> each script loses {fmt.unit(-projectedMargin)}. Closing the gap
                  needs another {fmt.unit(-projectedMargin)} per script (≈ {fmt.currency(-projectedMargin * pbm.scripts)} a year).
                </>
              ) : pbm.marginPerScript < 0 ? (
                <>
                  <span className="font-semibold text-[var(--pub-green)]">This scenario gets {pbm.name} to break-even or better.</span>
                </>
              ) : (
                <>Today’s contract is already profitable; levers show how much more a renegotiation could add.</>
              )}
            </p>
          </div>

          <div className="rounded-md bg-[var(--muted)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">
              Change vs today’s contract:{" "}
              <span className={`text-lg font-bold tabular-nums ${profitDelta >= 0 ? "text-[var(--pub-green)]" : "text-[var(--pub-red)]"}`}>{fmt.signedCurrency(profitDelta)}</span>
              <span className="text-[var(--muted-foreground)]"> a year</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={resetSim}>
                <RotateCcw className="h-3.5 w-3.5" /> Back to today’s contract
              </Button>
              <Button size="sm" onClick={saveScenario}>
                <Save className="h-3.5 w-3.5" /> Save scenario
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={profitDelta <= 0}
                title={profitDelta <= 0 ? "Move a lever to a scenario that improves profit first" : undefined}
                onClick={() =>
                  addItem({
                    title: `Negotiate ${pbm.name}: ${fmt.signedCurrency(profitDelta)} modeled profit change`,
                    source: "PBM Profitability",
                    expectedValue: Math.max(0, Math.round(profitDelta)),
                  })
                }
              >
                <Send className="h-3.5 w-3.5" /> Send to Action Center
              </Button>
            </div>
          </div>

          {saved.length > 0 && (
            <div>
              <SectionTitle>Saved scenario comparison</SectionTitle>
              <div className="mt-3 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Scenario</TableHead>
                      <TableHead className="text-right">Reimb. adj.</TableHead>
                      <TableHead className="text-right">Dispensing</TableHead>
                      <TableHead className="text-right">Admin</TableHead>
                      <TableHead className="text-right">Projected profit</TableHead>
                      <TableHead className="text-right">vs current</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {saved.map((s, i) => (
                      <TableRow key={s.id}>
                        <TableCell className="font-semibold">Scenario {i + 1}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmt.unit(s.reimb)}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmt.unit(s.dispensing)}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmt.unit(s.admin)}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmt.signedCurrency(s.projected)}</TableCell>
                        <TableCell className={`text-right tabular-nums ${s.projected - currentProfit >= 0 ? "text-[var(--pub-green)]" : "text-[var(--pub-red)]"}`}>
                          {fmt.signedCurrency(s.projected - currentProfit)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <NegotiationWorkbench pbm={pbm} />
    </div>
  );
}

const signedUnit = (n: number) => `${n >= 0 ? "+" : "-"}${fmt.unit(Math.abs(n))}`;

// The slider's round handle is 16px wide and is kept inside the track, so its
// centre sits half a handle in from each end. Markers apply the same offset.
const THUMB_HALF_PX = 8;

function LeverControl({
  label,
  help,
  direction,
  value,
  current,
  min,
  max,
  step,
  onChange,
  impact,
  showAsChange = false,
}: {
  label: string;
  help: string;
  direction: "paid" | "charged";
  value: number;
  current: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  impact: number;
  showAsChange?: boolean;
}) {
  const change = value - current;
  const atCurrent = Math.abs(change) < 1e-9;
  const markerPct = ((current - min) / (max - min)) * 100;
  const sliderId = `lever-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className="rounded-lg border border-[var(--border)] bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <label htmlFor={sliderId} className="text-sm font-bold">{label}</label>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
            direction === "paid" ? "bg-[var(--pub-green)]/12 text-[var(--pub-green)]" : "bg-[var(--pub-orange)]/15 text-[var(--pub-orange)]"
          }`}
        >
          {direction === "paid" ? "Paid to us · higher helps" : "Charged to us · lower helps"}
        </span>
      </div>
      <p className="mt-1 text-xs text-[var(--muted-foreground)]">{help}</p>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-extrabold tabular-nums">
          {showAsChange ? signedUnit(value) : fmt.unit(value)}
          <span className="ml-1 text-xs font-normal text-[var(--muted-foreground)]">/ script</span>
        </span>
        <span className="text-xs tabular-nums text-[var(--muted-foreground)]">
          {atCurrent ? "Today's contract" : showAsChange ? "vs today" : `${signedUnit(change)} vs today (${fmt.unit(current)})`}
        </span>
      </div>

      <Slider id={sliderId} className="mt-3" value={[value]} min={min} max={max} step={step} onValueChange={(v) => onChange(v[0])} aria-label={label} />
      <div className="relative mt-1 h-8 text-[10px] text-[var(--muted-foreground)]">
        <span className="absolute left-0 top-3.5">{showAsChange ? signedUnit(min) : fmt.unit(min)}</span>
        <span
          className="absolute top-0 flex -translate-x-1/2 flex-col items-center font-semibold leading-none text-[var(--pub-deep)]"
          style={{ left: `calc(${markerPct}% + ${THUMB_HALF_PX * (1 - markerPct / 50)}px)` }}
        >
          <span aria-hidden className="text-[11px]">▲</span>
          <span className="mt-0.5">today</span>
        </span>
        <span className="absolute right-0 top-3.5">{showAsChange ? signedUnit(max) : fmt.unit(max)}</span>
      </div>

      <div className="mt-3 flex items-center justify-between rounded-md bg-[var(--muted)]/60 px-3 py-1.5 text-xs">
        <span className="text-[var(--muted-foreground)]">Annual impact</span>
        <span
          className={`font-bold tabular-nums ${impact > 0 ? "text-[var(--pub-green)]" : impact < 0 ? "text-[var(--pub-red)]" : "text-[var(--muted-foreground)]"}`}
        >
          {Math.abs(impact) < 1 ? "No change" : fmt.signedCurrency(impact)}
        </span>
      </div>
    </div>
  );
}

function EqBox({ label, value, tone, strong = false }: { label: string; value: string; tone?: "positive" | "negative"; strong?: boolean }) {
  const color = tone === "positive" ? "text-[var(--pub-green)]" : tone === "negative" ? "text-[var(--pub-red)]" : "text-[var(--foreground)]";
  return (
    <div className={`min-w-[120px] flex-1 rounded-md border px-3 py-2 ${strong ? "border-[var(--pub-green)]/50 bg-[var(--secondary)]/50" : "border-[var(--border)]"}`}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">{label}</p>
      <p className={`mt-0.5 font-extrabold tabular-nums ${strong ? "text-xl" : "text-base"} ${color}`}>{value}</p>
    </div>
  );
}

function EqOp({ children }: { children: React.ReactNode }) {
  return <span className="flex items-center px-0.5 text-lg font-bold text-[var(--muted-foreground)]" aria-hidden>{children}</span>;
}
