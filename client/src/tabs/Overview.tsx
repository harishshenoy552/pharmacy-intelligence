import { useMemo, useState } from "react";
import { Alert, AlertDescription, AlertTitle, BarChart, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@databricks/appkit-ui/react";
import { ArrowRight, Bell, Check, TriangleAlert } from "lucide-react";
import { DemoBanner, InfoTip, KpiTile, PageHeader, PriceTag, SectionTitle } from "../components/common";
import { EvidenceTag, TierLegend } from "../components/evidence";
import { fmt } from "../lib/format";
import { alerts, HEADLINE, mixVolumeGains, pressureSources, whatChanged, type Severity } from "../lib/data";
import { useActions } from "../lib/actionStore";
import { useValue } from "../lib/valueStore";

const sevTone: Record<Severity, "negative" | "warning" | "info"> = { high: "negative", medium: "warning", low: "info" };
const sevLabel: Record<Severity, string> = { high: "High", medium: "Medium", low: "Low" };

type WRow = { name: string; base: number; level: number; pressure: number; gain: number; display: number };
// Build the waterfall as cumulative floating bars. Separate stacked columns
// (level / pressure / gain) give each step its own color while keeping the
// AppKit data binding intact.
function useWaterfall(): WRow[] {
  return useMemo(() => {
    const rows: WRow[] = [];
    const push = (name: string, base: number, level = 0, pressure = 0, gain = 0, display = 0) =>
      rows.push({ name, base, level, pressure, gain, display });
    let running: number = HEADLINE.priorYearGrossProfit;
    push("Prior year GP", 0, running, 0, 0, running);
    for (const p of pressureSources) {
      const next = running + p.value; // p.value is negative
      push(p.label, next, 0, -p.value, 0, p.value);
      running = next;
    }
    push("Mix & volume gains", running, 0, 0, mixVolumeGains, mixVolumeGains);
    running += mixVolumeGains;
    push("Current year GP", 0, running, 0, 0, running);
    return rows;
  }, []);
}

export function Overview() {
  const { addItem, items } = useActions();
  const { model } = useValue();
  const [taken, setTaken] = useState<Record<string, boolean>>({});
  const waterfall = useWaterfall();

  const takeAction = (id: string, title: string, source: string, expectedValue: number) => {
    addItem({ title, source, expectedValue });
    setTaken((t) => ({ ...t, [id]: true }));
  };

  const existingTitles = new Set(items.map((i) => i.title));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Overview"
        subtitle="From reporting pharmacy profitability to managing it. You can't control what PBMs reimburse — but you can control how intelligently you manage the business."
      >
        <span className="text-xs text-[var(--muted-foreground)]">Trailing 24 months · through Dec 2026</span>
      </PageHeader>

      {/* KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiTile
          label="Pharmacy gross profit"
          value={fmt.currency(HEADLINE.grossProfit)}
          delta={fmt.pct(HEADLINE.yoyPct)}
          deltaDir="down"
          comparison={`vs ${fmt.currency(HEADLINE.priorYearGrossProfit)} PY`}
          accent="green"
          tier="Observed"
          tooltip={
            <>
              <strong>Gross profit</strong> = reimbursement + patient payment − drug acquisition − fees, summed across all scripts. It is a total dollar measure, not the per-script <strong>contribution</strong> shown in Prescription Economics.
            </>
          }
        />
        <KpiTile label="PBM reimbursement gap" value={fmt.currency(HEADLINE.reimbursementGap)} comparison="below contract-implied economics" accent="red" tier="Recoverable" />
        <KpiTile label="Identified growth potential" value={fmt.currency(HEADLINE.growthPotential)} comparison="ranked healthcare services" accent="blue" tier="Hypothetical" />
        <KpiTile label="Negative / low-margin scripts" value={`${fmt.count0(HEADLINE.negativeMarginScripts)} / yr`} comparison={`of ${fmt.count(HEADLINE.totalScripts)} total`} accent="orange" tier="Observed" />
        <KpiTile
          label="Modeled annual benefit"
          value={fmt.currency(model.base)}
          comparison={`range ${fmt.currency(model.low)}–${fmt.currency(model.high)}`}
          accent="green"
          tier="Hypothetical"
          tooltip={<>Live from the <strong>Value</strong> tab sliders. Updates as you change assumptions or validate them with real data.</>}
        />
      </div>

      <DemoBanner>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>Numbers are modeled to tell the demo storyline and tie out across tabs from a single source of truth. Each figure carries an evidence tier:</span>
          <TierLegend />
        </div>
      </DemoBanner>

      {/* Waterfall */}
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-1.5">
                Where is profit deteriorating?
                <InfoTip>Bridge from prior-year gross profit to current year: four pressure sources total −{fmt.currency(8.7e6)}, offset by +{fmt.currency(mixVolumeGains)} of mix &amp; volume gains, for a net −{fmt.currency(HEADLINE.netDecline)} change.</InfoTip>
              </CardTitle>
              <CardDescription>
                Gross profit bridge · prior year {fmt.currency(HEADLINE.priorYearGrossProfit)} → current {fmt.currency(HEADLINE.grossProfit)} (net {fmt.signedCurrency(-HEADLINE.netDecline)})
              </CardDescription>
            </div>
            <EvidenceTag tier="Observed" />
          </div>
        </CardHeader>
        <CardContent>
          <BarChart
            data={waterfall}
            xKey="name"
            yKey={["base", "level", "pressure", "gain"]}
            stacked
            height={340}
            showLegend={false}
            colors={["rgba(0,0,0,0)", "#1f5e2b", "#d64545", "#8cc63f"]}
            valueFormatter={(v) => fmt.currency(Number(v))}
            ariaLabel="Gross profit bridge waterfall showing PBM reimbursement, fees, acquisition and lost volume pressures offset by mix and volume gains"
            options={{
              tooltip: {
                trigger: "axis",
                formatter: (params: Array<{ dataIndex: number }>) => {
                  const i = Array.isArray(params) ? params[0]?.dataIndex : 0;
                  const row = waterfall[i];
                  if (!row) return "";
                  return `<strong>${row.name}</strong><br/>${fmt.signedCurrency(row.display)}`;
                },
              },
            }}
          />
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-[var(--muted-foreground)]">
            <LegendSwatch color="#1f5e2b" label="Gross profit level" />
            <LegendSwatch color="#d64545" label="Margin pressure" />
            <LegendSwatch color="#8cc63f" label="Offsetting gains" />
          </div>
          <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">
            These are <strong>Observed</strong> (measured) movements — actual gross-profit changes, not projected improvements. Of the PBM
            reimbursement pressure, the portion tied to specific contract terms is tracked as <strong>Recoverable</strong> on the
            Revenue Leakage tab.
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Alerts feed */}
        <div className="lg:col-span-2 space-y-3">
          <SectionTitle tip="Alerts are generated from the app's computed data. Each carries a severity, a suggested action, and a one-click way to add it to the Action Center.">
            <span className="inline-flex items-center gap-1.5"><Bell className="h-4 w-4" /> AI-generated alerts</span>
          </SectionTitle>
          {alerts.map((a) => {
            const already = taken[a.id] || existingTitles.has(a.suggestedAction);
            return (
              <Card key={a.id} className="min-w-0">
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <TriangleAlert className={`mt-0.5 h-4 w-4 ${a.severity === "high" ? "text-[var(--pub-red)]" : a.severity === "medium" ? "text-[var(--pub-orange)]" : "text-[var(--pub-blue)]"}`} />
                      <div>
                        <p className="font-bold text-sm text-[var(--foreground)]">{a.title}</p>
                        <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{a.detail}</p>
                      </div>
                    </div>
                    <PriceTag tone={sevTone[a.severity]}>{sevLabel[a.severity]}</PriceTag>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-[var(--muted)] px-3 py-2">
                    <p className="text-xs text-[var(--foreground)]">
                      <span className="font-semibold">Suggested action:</span> {a.suggestedAction}
                      <span className="ml-2 text-[var(--muted-foreground)]">Est. value {fmt.currency(a.expectedValue)}</span>
                    </p>
                    <Button
                      size="sm"
                      disabled={already}
                      onClick={() => takeAction(a.id, a.suggestedAction, "Executive Overview", a.expectedValue)}
                    >
                      {already ? <><Check className="h-3.5 w-3.5" /> Added</> : <>Take action <ArrowRight className="h-3.5 w-3.5" /></>}
                    </Button>
                  </div>
                  <p className="mt-1.5 text-[10px] text-[var(--muted-foreground)]">Source: <code>{a.source}</code></p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* What changed this week */}
        <div className="space-y-3">
          <SectionTitle>What changed this week</SectionTitle>
          <Card>
            <CardContent className="pt-4 divide-y divide-[var(--border)]">
              {whatChanged.map((w) => (
                <div key={w.label} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                  <span className="text-xs text-[var(--muted-foreground)]">{w.label}</span>
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-bold tabular-nums">{w.value}</span>
                    <span className={`text-xs font-semibold ${w.dir === "up" ? "text-[var(--pub-green)]" : "text-[var(--pub-red)]"}`}>{w.delta}</span>
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
          <Alert>
            <TriangleAlert className="h-4 w-4" />
            <AlertTitle>Digest</AlertTitle>
            <AlertDescription>
              PBM A continues to erode generic margin while recovery and retention programs are offsetting part of the decline. Prioritize the high-severity alerts.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    </div>
  );
}

function LegendSwatch({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}
