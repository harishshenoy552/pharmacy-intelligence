import { useMemo, useRef, useState } from "react";
import {
  BarChart,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Input,
  LineChart,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  ToggleGroup,
  ToggleGroupItem,
} from "@databricks/appkit-ui/react";
import { ChevronDown, Lock, Printer, RotateCcw, Sparkles } from "lucide-react";
import { DemoBanner, InfoTip, PageHeader, PriceTag, SectionTitle } from "../components/common";
import { EvidenceTag, RangeSlider, TierLegend } from "../components/evidence";
import { fmt } from "../lib/format";
import { TIER_META, type Tier } from "../lib/tiers";
import { useValue } from "../lib/valueStore";
import {
  DRIVERS,
  INPUTS,
  inputById,
  inputImpact,
  monteCarlo,
  tornado,
  type DriverKey,
  type InputDef,
  type Scenario,
  type Unit,
} from "../lib/valueModel";

const SCENARIOS: Scenario[] = ["Conservative", "Base", "Stretch"];

function fmtUnit(unit: Unit, n: number): string {
  switch (unit) {
    case "usd":
      return fmt.currency(n);
    case "pct":
      return fmt.ratioPct(n);
    case "count":
      return fmt.count(n);
    case "months":
      return `${Math.round(n)} mo`;
    case "scriptUsd":
      return fmt.unit(n);
  }
}

function stepFor(def: InputDef): number {
  switch (def.unit) {
    case "pct":
      return 0.01;
    case "scriptUsd":
      return 0.01;
    case "months":
      return 1;
    case "usd":
      return (def.max ?? 1000) > 100000 ? 10000 : 50;
    case "count":
      return (def.max ?? 100) > 1000 ? 1000 : (def.max ?? 100) > 100 ? 25 : 5;
  }
}

/** Div-based stacked tier bar (lets us render the diagonal-hatch Hypothetical fill). */
function TierBar({ segments, height = 14 }: { segments: { tier: Tier; value: number }[]; height?: number }) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  return (
    <div className="flex w-full overflow-hidden rounded-full" style={{ height }} role="img" aria-label="Evidence tier split">
      {segments
        .filter((s) => s.value > 0)
        .map((s) => {
          const m = TIER_META[s.tier];
          return (
            <div
              key={s.tier}
              title={`${m.label}: ${fmt.currency(s.value)}`}
              style={{
                width: `${(s.value / total) * 100}%`,
                ...(m.hatch
                  ? { backgroundImage: `repeating-linear-gradient(45deg, ${m.color} 0 4px, ${m.color}55 4px 8px)` }
                  : { backgroundColor: m.color }),
              }}
            />
          );
        })}
    </div>
  );
}

/** Horizontal low–base–high band with a base marker. */
function RangeBand({ low, base, high, large = false }: { low: number; base: number; high: number; large?: boolean }) {
  const span = high - low || 1;
  const basePct = ((base - low) / span) * 100;
  return (
    <div className={large ? "" : "mt-1"}>
      <div className="relative w-full rounded-full bg-[var(--muted)]" style={{ height: large ? 12 : 8 }}>
        <div className="absolute inset-y-0 rounded-full bg-[var(--pub-lime)]/50" style={{ left: 0, right: 0 }} />
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full border-2 border-white bg-[var(--pub-deep)] shadow"
          style={{ left: `${basePct}%`, height: large ? 18 : 14, width: large ? 18 : 14 }}
          title={`base ${fmt.currency(base)}`}
        />
      </div>
      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-[var(--muted-foreground)]">
        <span>low {fmt.currency(low)}</span>
        <span className="font-semibold text-[var(--foreground)]">base {fmt.currency(base)}</span>
        <span>high {fmt.currency(high)}</span>
      </div>
    </div>
  );
}

export function ValueTab() {
  const v = useValue();
  const { state, model, scenario, simpleMode, overlap, timeToRealize } = v;
  const scrollTo = (id: string) => document.getElementById(`drv-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });

  const activeDrivers = model.drivers.filter((d) => d.active);
  const tornadoRows = useMemo(() => tornado({ state, overlap, simpleMode }), [state, overlap, simpleMode]);

  // Waterfall of base contributions -> total
  const waterfall = useMemo(() => {
    const rows: { name: string; base: number; step: number; total: number; display: number }[] = [];
    let running = 0;
    for (const d of activeDrivers) {
      rows.push({ name: d.title.split(" ")[0], base: running, step: d.base * (1 - overlap), total: 0, display: d.base * (1 - overlap) });
      running += d.base * (1 - overlap);
    }
    rows.push({ name: "Total", base: 0, step: 0, total: running, display: running });
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, overlap, simpleMode]);

  // Three-year ramp using time-to-realize (+ Rx year-1 input)
  const ramp = useMemo(() => {
    const monthRamp = (yearEndMonth: number) => {
      let acc = 0;
      for (let m = yearEndMonth - 11; m <= yearEndMonth; m++) acc += Math.min(1, Math.max(0, m) / Math.max(1, timeToRealize));
      return acc / 12;
    };
    const year1Share = state["rx_year1"]?.base ?? 0.5;
    const rxBase = activeDrivers.find((d) => d.key === "rx")?.base ?? 0;
    const nonRx = model.base - rxBase * (1 - overlap);
    const rxKeep = rxBase * (1 - overlap);
    let cum = 0;
    return [1, 2, 3].map((y) => {
      const f = monthRamp(y * 12);
      const rxF = y === 1 ? Math.min(f, year1Share) : f;
      const annual = nonRx * f + rxKeep * rxF;
      cum += annual;
      return { year: `Year ${y}`, Annual: Math.round(annual), Cumulative: Math.round(cum) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, state, overlap, timeToRealize, simpleMode]);

  // Monte Carlo (only computed when the probabilistic view is open)
  const mc = useMemo(() => {
    if (!v.probabilistic) return null;
    const { totals, p10, p50, p90 } = monteCarlo({ state, overlap, simpleMode });
    const min = Math.min(...totals),
      max = Math.max(...totals);
    const bins = 24;
    const width = (max - min) / bins || 1;
    const hist = Array.from({ length: bins }, (_, i) => ({ x: min + i * width, count: 0 }));
    for (const t of totals) hist[Math.min(bins - 1, Math.floor((t - min) / width))].count++;
    return { hist: hist.map((h) => ({ bucket: fmt.currency(h.x), count: h.count })), p10, p50, p90 };
  }, [v.probabilistic, state, overlap, simpleMode]);

  const impl = Number(v.implCost) || 0;
  const run = Number(v.runCost) || 0;
  const netAnnual = model.base - run;
  const payback = impl > 0 && netAnnual > 0 ? impl / (netAnnual / 12) : null;
  const roi = impl > 0 ? (netAnnual - impl) / impl : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Value"
        subtitle="Quantify the opportunity for the CFO conversation. Unknowns are answered with sliders; validating an assumption with real data narrows the range. Hypothetical — not a forecast."
      >
        <div className="flex flex-wrap items-center gap-2 no-print">
          <label className="flex items-center gap-1.5 text-xs">
            <Switch checked={simpleMode} onCheckedChange={v.setSimpleMode} /> Simple mode
          </label>
          <Button variant="outline" size="sm" onClick={v.loadSample}>
            <Sparkles className="h-3.5 w-3.5" /> Load sample data
          </Button>
          <Button variant="ghost" size="sm" onClick={v.reset}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Export value summary
          </Button>
        </div>
      </PageHeader>

      {/* ============ SCREEN VIEW ============ */}
      <div className="print:hidden space-y-6">
        {/* Headline */}
        <Card className="border-[var(--pub-green)]/40 bg-[var(--secondary)]/40">
          <CardContent className="py-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-6">
              <div className="min-w-[280px] flex-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] flex items-center gap-1">
                  Modeled annual benefit — base case
                  <InfoTip>Base case under the current slider positions. The band shows the low–high range across every unknown. Benefits assumed independent unless you set an overlap haircut below.</InfoTip>
                </p>
                <p className="mt-1 text-5xl font-extrabold tabular-nums text-[var(--pub-deep)]">{fmt.currency(model.base)}</p>
                <div className="mt-3 max-w-md">
                  <RangeBand low={model.low} base={model.base} high={model.high} large />
                </div>
                <div className="mt-2">
                  <PriceTag tone="warning">Hypothetical — not a forecast</PriceTag>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] mb-1">Scenario preset</label>
                  <ToggleGroup type="single" value={scenario} onValueChange={(s) => s && v.setScenario(s as Scenario)} variant="outline">
                    {SCENARIOS.map((s) => (
                      <ToggleGroupItem key={s} value={s}>{s}</ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                  <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">Sets all unknown sliders to preset positions (per-script margin $0.10 / $0.25 / $0.50).</p>
                </div>
              </div>
            </div>

            {/* Tier split + readiness */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Base total by evidence tier</p>
                <TierBar segments={model.tierSplit} height={16} />
                <div className="mt-2">
                  <TierLegend />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Data readiness</p>
                  <span className="text-sm font-bold tabular-nums">{Math.round(model.readiness * 100)}%</span>
                </div>
                <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-[var(--muted)]">
                  <div className="h-full rounded-full bg-[var(--pub-green)] transition-all duration-500" style={{ width: `${model.readiness * 100}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">Share of assumptions validated, weighted by dollar impact.</p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="rounded-md border border-[var(--border)] p-2">
                    <p className="text-[10px] uppercase tracking-wide text-[var(--muted-foreground)]">Validated-only value</p>
                    <p className="text-lg font-extrabold tabular-nums text-[var(--pub-green)]">{fmt.currency(model.validatedOnly)}</p>
                  </div>
                  <div className="rounded-md border border-[var(--border)] p-2">
                    <p className="text-[10px] uppercase tracking-wide text-[var(--muted-foreground)]">Full modeled value</p>
                    <p className="text-lg font-extrabold tabular-nums">{fmt.currency(model.fullModeled)}</p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <DemoBanner>
          Hypothetical, not a forecast. Benefits assumed independent unless the overlap setting below is adjusted. Implementation
          costs, operating expenses and taxes are excluded from the headline unless entered below.
        </DemoBanner>

        {/* Cross-cutting controls */}
        <Collapsible>
          <Card>
            <CardHeader>
              <CollapsibleTrigger className="flex w-full items-center justify-between">
                <CardTitle className="flex items-center gap-1.5 text-left">Adjust the model</CardTitle>
                <ChevronDown className="h-4 w-4" />
              </CollapsibleTrigger>
              <CardDescription className="text-left">Overlap, timing and costs that apply across all drivers</CardDescription>
            </CardHeader>
            <CollapsibleContent>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] mb-1">
                    Overlap haircut — {fmt.ratioPct(overlap)} <InfoTip>Reduces the total to account for benefits that may double-count across drivers.</InfoTip>
                  </label>
                  <RangeSlider low={overlap} base={overlap} high={overlap} min={0} max={0.3} step={0.01} ariaLabel="Overlap haircut" format={(n) => fmt.ratioPct(n)} onChange={({ base }) => v.setOverlap(base)} />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] mb-1">
                    Time to run-rate — {timeToRealize} months <InfoTip>Shifts the three-year ramp. Longer means less benefit in year 1.</InfoTip>
                  </label>
                  <RangeSlider low={timeToRealize} base={timeToRealize} high={timeToRealize} min={0} max={24} step={1} ariaLabel="Time to realize" format={(n) => `${Math.round(n)} mo`} onChange={({ base }) => v.setTimeToRealize(base)} />
                </div>
                <div className="flex flex-wrap items-end gap-4 md:col-span-2">
                  <div className="w-[180px]">
                    <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] mb-1">Implementation cost ($)</label>
                    <Input type="number" value={v.implCost} onChange={(e) => v.setImplCost(e.target.value)} placeholder="blank" />
                  </div>
                  <div className="w-[180px]">
                    <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] mb-1">Annual run cost ($)</label>
                    <Input type="number" value={v.runCost} onChange={(e) => v.setRunCost(e.target.value)} placeholder="blank" />
                  </div>
                  <div className="flex flex-wrap gap-6 pt-2">
                    <Metric label="Net annual benefit" value={impl || run ? fmt.currency(netAnnual) : "—"} />
                    <Metric label="Payback" value={payback ? `${payback.toFixed(1)} mo` : "—"} />
                    <Metric label="Year-1 ROI" value={roi !== null ? fmt.pct(roi * 100) : "—"} />
                  </div>
                </div>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>

        {/* Driver cards */}
        <div>
          <SectionTitle tip="Each unknown is a discovery question. Drag the low/base/high handles, or enter a real value to validate it.">Value drivers</SectionTitle>
          <div className="mt-3 grid grid-cols-1 xl:grid-cols-2 gap-4">
            {activeDrivers.map((d) => (
              <DriverCard key={d.key} driverKey={d.key} />
            ))}
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Value drivers to total</CardTitle>
              <CardDescription>{simpleMode ? "3 fastest levers" : "Five drivers"} → base {fmt.currency(model.base)} · range {fmt.currency(model.low)}–{fmt.currency(model.high)}</CardDescription>
            </CardHeader>
            <CardContent>
              <BarChart
                data={waterfall}
                xKey="name"
                yKey={["base", "step", "total"]}
                stacked
                height={300}
                showLegend={false}
                colors={["rgba(0,0,0,0)", "#3e8e3f", "#1f5e2b"]}
                valueFormatter={(n) => fmt.currency(Number(n))}
                ariaLabel="Waterfall of value drivers to the base total"
                options={{
                  tooltip: {
                    trigger: "axis",
                    formatter: (p: Array<{ dataIndex: number }>) => {
                      const i = Array.isArray(p) ? p[0]?.dataIndex : 0;
                      const row = waterfall[i];
                      return row ? `<strong>${row.name}</strong><br/>${fmt.currency(row.display)}` : "";
                    },
                  },
                }}
              />
            </CardContent>
          </Card>

          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Where better data helps most</CardTitle>
              <CardDescription>Each unknown ranked by how much it moves the total — click to jump to its slider</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-1.5">
                {tornadoRows.length === 0 && <p className="text-sm text-[var(--muted-foreground)]">All assumptions validated — no open unknowns.</p>}
                {tornadoRows.slice(0, 8).map((r) => {
                  const maxSwing = tornadoRows[0]?.swing || 1;
                  return (
                    <button
                      key={r.id}
                      onClick={() => scrollTo(r.id)}
                      className="group flex w-full items-center gap-2 text-left"
                      title="Jump to this slider"
                    >
                      <span className="w-[42%] shrink-0 truncate text-xs text-[var(--foreground)] group-hover:text-[var(--pub-green)]">{shortLabel(r.id)}</span>
                      <span className="relative h-4 flex-1 rounded bg-[var(--muted)]">
                        <span className="absolute inset-y-0 left-0 rounded bg-[var(--pub-blue)]" style={{ width: `${(r.swing / maxSwing) * 100}%` }} />
                      </span>
                      <span className="w-16 shrink-0 text-right text-[11px] tabular-nums text-[var(--muted-foreground)]">{fmt.currency(r.swing)}</span>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Three-year ramp</CardTitle>
              <CardDescription>Annual and cumulative benefit at {timeToRealize}-month time-to-run-rate</CardDescription>
            </CardHeader>
            <CardContent>
              <LineChart data={ramp} xKey="year" yKey={["Annual", "Cumulative"]} height={300} colors={["#8cc63f", "#1f5e2b"]} valueFormatter={(n) => fmt.currency(Number(n))} ariaLabel="Three-year benefit ramp" />
            </CardContent>
          </Card>

          <Card className="min-w-0">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle>Probabilistic view</CardTitle>
                  <CardDescription>2,000 triangular draws across the unknowns · P10 / P50 / P90</CardDescription>
                </div>
                <label className="flex items-center gap-1.5 text-xs">
                  <Switch checked={v.probabilistic} onCheckedChange={v.setProbabilistic} /> Run simulation
                </label>
              </div>
            </CardHeader>
            <CardContent>
              {mc ? (
                <>
                  <BarChart data={mc.hist} xKey="bucket" yKey="count" height={240} colors={["#3a6ea5"]} showLegend={false} ariaLabel="Distribution of simulated totals" />
                  <div className="mt-2 flex justify-around text-sm">
                    <Metric label="P10" value={fmt.currency(mc.p10)} />
                    <Metric label="P50" value={fmt.currency(mc.p50)} />
                    <Metric label="P90" value={fmt.currency(mc.p90)} />
                  </div>
                </>
              ) : (
                <div className="flex h-[240px] items-center justify-center text-sm text-[var(--muted-foreground)]">Toggle “Run simulation” to see the distribution.</div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Assumptions table */}
        <AssumptionsTable />
      </div>

      {/* ============ PRINT SUMMARY ============ */}
      <PrintSummary tornadoRows={tornadoRows} />
    </div>
  );
}

// ---------------------------------------------------------------------------

function shortLabel(id: string): string {
  const map: Record<string, string> = {
    rx_addressable: "Rx: addressable share",
    rx_margin: "Rx: margin / script",
    rx_year1: "Rx: year-1 achievable",
    rec_identified: "Recovery: identified $",
    rec_window: "Recovery: lookback window",
    rec_shareValidated: "Recovery: share validated",
    rec_recoveryRate: "Recovery: recovery rate",
    ret_rate: "Retention: retention rate",
    ret_spend: "Retention: annual spend",
    ret_margin: "Retention: incremental margin",
    svc_stores: "Services: stores",
    svc_cust: "Services: customers / store",
    svc_rev: "Services: revenue / customer",
    svc_margin: "Services: gross margin",
    eff_hours: "Efficiency: hours saved",
    eff_rate: "Efficiency: hourly cost",
    eff_conversion: "Efficiency: conversion share",
  };
  return map[id] ?? id;
}

function DriverCard({ driverKey }: { driverKey: DriverKey }) {
  const v = useValue();
  const d = v.model.drivers.find((x) => x.key === driverKey)!;
  const def = DRIVERS.find((x) => x.key === driverKey)!;
  const inputs = INPUTS.filter((i) => i.driver === driverKey);
  const tier: Tier = d.validated ? "Observed" : def.tier;

  return (
    <Card className="min-w-0" id={`drv-${driverKey}`}>
      <CardContent className="pt-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-bold">{def.title}</p>
            <p className="text-xs text-[var(--muted-foreground)]">{def.formula}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-extrabold tabular-nums text-[var(--pub-green)]">{fmt.currency(d.base)}</p>
            <EvidenceTag tier={tier} />
          </div>
        </div>

        <div className="rounded-md bg-[var(--muted)]/40 p-2">
          <TierBar segments={[{ tier, value: 1 }]} height={10} />
          <div className="mt-2">
            <RangeBand low={d.low} base={d.base} high={d.high} />
          </div>
        </div>

        {driverKey === "services" && (
          <p className="text-xs text-[var(--muted-foreground)]">
            Revenue {fmt.currency(v.model.drivers.find((x) => x.key === "services")!.base / (inputById("svc_margin").base ?? 0.35))} · Gross profit {fmt.currency(d.base)} (gross profit is what counts toward the total)
          </p>
        )}
        {driverKey === "retention" && (
          <div className="rounded-md border border-[var(--pub-orange)]/40 bg-[var(--pub-orange)]/10 p-2 text-xs text-[var(--pub-charcoal)]">
            Requires de-identified or aggregated customer data approved by privacy and legal.
          </div>
        )}
        {driverKey === "efficiency" && (
          <p className="text-xs text-[var(--muted-foreground)]">Note: saved hours are not assumed to equal payroll savings — see the conversion-share slider.</p>
        )}

        <div className="space-y-2.5">
          {inputs.map((i) => (
            <InputRow key={i.id} def={i} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function InputRow({ def }: { def: InputDef }) {
  const v = useValue();
  const s = v.state[def.id];
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const impact = useMemo(() => inputImpact(v.state, def.id, v.overlap, v.simpleMode), [v.state, def.id, v.overlap, v.simpleMode]);

  const commit = () => {
    const n = parseFloat(draft);
    if (Number.isFinite(n)) v.validateInput(def.id, n);
    setEditing(false);
    setDraft("");
  };

  // Known & validated → locked display
  if (def.kind === "known" || s.validated) {
    const value = s.validated ? s.validatedValue! : def.known!;
    return (
      <div className="rounded-md border border-[var(--border)] bg-[var(--secondary)]/30 px-2.5 py-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-xs font-medium">
            <Lock className="h-3 w-3 text-[var(--muted-foreground)]" /> {def.label}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-sm font-bold tabular-nums">{fmtUnit(def.unit, value)}</span>
            {s.validated ? <EvidenceTag tier="Observed" /> : <PriceTag tone="info">Known</PriceTag>}
          </span>
        </div>
        <div className="mt-0.5 flex items-center justify-between">
          <span className="text-[10px] text-[var(--muted-foreground)]">{s.validated ? "Validated — real value entered" : def.source}</span>
          {s.validated ? (
            <button className="text-[10px] font-semibold text-[var(--pub-green)]" onClick={() => v.unvalidateInput(def.id)}>Undo</button>
          ) : (
            <EnterValue def={def} onValidate={(n) => v.validateInput(def.id, n)} />
          )}
        </div>
      </div>
    );
  }

  // Unknown → range slider
  return (
    <div className="rounded-md border border-[var(--border)] px-2.5 py-2">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium leading-snug">{def.label}</span>
        <PriceTag tone="warning" className="shrink-0">Needs data</PriceTag>
      </div>
      <div className="mt-2">
        <RangeSlider
          low={s.low}
          base={s.base}
          high={s.high}
          min={def.min!}
          max={def.max!}
          step={stepFor(def)}
          ticks={def.ticks}
          ariaLabel={def.label}
          format={(n) => fmtUnit(def.unit, n)}
          onChange={(next) => v.setInput(def.id, next)}
        />
      </div>
      <div className="mt-2 flex items-center justify-between">
        <span className="text-[10px] text-[var(--muted-foreground)]">
          moves total ± <span className="font-semibold text-[var(--foreground)]">{fmt.currency(Math.abs(impact))}</span>
        </span>
        {editing ? (
          <span className="flex items-center gap-1">
            <Input
              ref={inputRef}
              type="number"
              autoFocus
              className="h-7 w-24 text-xs"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && commit()}
              aria-label={`Enter real value for ${def.label}`}
            />
            <Button size="sm" className="h-7" onClick={commit}>Save</Button>
            <Button size="sm" variant="ghost" className="h-7" onClick={() => setEditing(false)}>×</Button>
          </span>
        ) : (
          <button className="text-[11px] font-semibold text-[var(--pub-green)]" onClick={() => { setEditing(true); setDraft(String(s.base)); }}>
            Enter real value
          </button>
        )}
      </div>
      {def.note && <p className="mt-1 text-[10px] text-[var(--muted-foreground)]">{def.note}</p>}
    </div>
  );
}

function EnterValue({ def, onValidate }: { def: InputDef; onValidate: (n: number) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  if (!editing)
    return (
      <button className="text-[10px] font-semibold text-[var(--pub-green)]" onClick={() => setEditing(true)}>
        Enter real value
      </button>
    );
  return (
    <span className="flex items-center gap-1">
      <Input type="number" autoFocus className="h-6 w-20 text-xs" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && Number.isFinite(parseFloat(draft)) && onValidate(parseFloat(draft))} aria-label={`Enter real value for ${def.label}`} />
      <Button size="sm" variant="ghost" className="h-6 px-2 text-[10px]" onClick={() => Number.isFinite(parseFloat(draft)) && onValidate(parseFloat(draft))}>Save</Button>
    </span>
  );
}

function AssumptionsTable() {
  const v = useValue();
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Assumptions</CardTitle>
        <CardDescription>Every input with its status, tier, source, owner and the dataset that would validate it</CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Input</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Tier</TableHead>
              <TableHead>Base</TableHead>
              <TableHead>Source / owner</TableHead>
              <TableHead>Validating dataset</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {INPUTS.map((i) => {
              const s = v.state[i.id];
              const status = s.validated ? "Validated" : i.kind === "known" ? "Known" : "Needs data";
              const tier: Tier = s.validated ? "Observed" : i.kind === "known" ? "Observed" : DRIVERS.find((d) => d.key === i.driver)!.tier;
              const base = s.validated ? s.validatedValue! : i.kind === "known" ? i.known! : s.base;
              return (
                <TableRow key={i.id}>
                  <TableCell className="max-w-[260px] whitespace-normal align-top text-xs">{i.label}</TableCell>
                  <TableCell>
                    <PriceTag tone={status === "Validated" ? "positive" : status === "Known" ? "info" : "warning"}>{status}</PriceTag>
                  </TableCell>
                  <TableCell><EvidenceTag tier={tier} /></TableCell>
                  <TableCell className="tabular-nums text-xs">{fmtUnit(i.unit, base)}</TableCell>
                  <TableCell className="text-xs text-[var(--muted-foreground)]">{i.source ?? "Needs real data"}</TableCell>
                  <TableCell className="font-mono text-[11px]">{i.dataset}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function PrintSummary({ tornadoRows }: { tornadoRows: { id: string; swing: number }[] }) {
  const v = useValue();
  const { model } = v;
  return (
    <div className="hidden print:block space-y-4 text-sm">
      <h1 className="text-2xl font-extrabold">Pharmacy Intelligence — Value Summary</h1>
      <p className="text-[var(--muted-foreground)]">Hypothetical, not a forecast. Synthetic data for demonstration only.</p>

      <div>
        <p className="font-bold">Modeled annual benefit</p>
        <p className="text-3xl font-extrabold">{fmt.currency(model.base)}</p>
        <p>Range {fmt.currency(model.low)} – {fmt.currency(model.high)} · Data readiness {Math.round(model.readiness * 100)}%</p>
        <p>Validated-only {fmt.currency(model.validatedOnly)} · Full modeled {fmt.currency(model.fullModeled)}</p>
      </div>

      <div>
        <p className="font-bold">Evidence tier split</p>
        <TierBar segments={model.tierSplit} height={16} />
        <ul>
          {model.tierSplit.map((t) => (
            <li key={t.tier}>{t.tier}: {fmt.currency(t.value)}</li>
          ))}
        </ul>
      </div>

      <div>
        <p className="font-bold">Top 5 sensitivities (where better data helps most)</p>
        <ol className="list-decimal pl-5">
          {tornadoRows.slice(0, 5).map((r) => (
            <li key={r.id}>{shortLabel(r.id)} — ± {fmt.currency(r.swing / 2)}</li>
          ))}
        </ol>
      </div>

      <div>
        <p className="font-bold">Assumptions</p>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b text-left">
              <th>Input</th><th>Status</th><th>Tier</th><th>Base</th><th>Dataset</th>
            </tr>
          </thead>
          <tbody>
            {INPUTS.map((i) => {
              const s = v.state[i.id];
              const status = s.validated ? "Validated" : i.kind === "known" ? "Known" : "Needs data";
              const tier = s.validated ? "Observed" : i.kind === "known" ? "Observed" : DRIVERS.find((d) => d.key === i.driver)!.tier;
              const base = s.validated ? s.validatedValue! : i.kind === "known" ? i.known! : s.base;
              return (
                <tr key={i.id} className="border-b">
                  <td>{i.label}</td><td>{status}</td><td>{tier}</td><td>{fmtUnit(i.unit, base)}</td><td>{i.dataset}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">{label}</p>
      <p className="text-xl font-extrabold tabular-nums">{value}</p>
    </div>
  );
}
