import { useMemo, useState } from "react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ToggleGroup,
  ToggleGroupItem,
} from "@databricks/appkit-ui/react";
import { MapPin } from "lucide-react";
import { DemoBanner, Illustrative, KpiTile, PageHeader, PriceTag, SectionTitle } from "../components/common";
import { fmt } from "../lib/format";
import { growthMarkets, HEADLINE, SERVICES, stores, type ServiceKey, type Store } from "../lib/data";
import { useActions } from "../lib/actionStore";
import { STATE_PATHS } from "../lib/statePaths";

const FOOTPRINT = new Set(["Florida", "Georgia", "Alabama", "South Carolina", "North Carolina", "Tennessee", "Virginia"]);

type MetricKey = ServiceKey | "overall";

// bounding box for the SE US footprint
const BOX = { minLng: -89, maxLng: -75, minLat: 24.5, maxLat: 38.5 };
const W = 560;
const H = 460;
const project = (lat: number, lng: number) => ({
  x: ((lng - BOX.minLng) / (BOX.maxLng - BOX.minLng)) * W,
  y: (1 - (lat - BOX.minLat) / (BOX.maxLat - BOX.minLat)) * H,
});

function scoreFor(s: Store, metric: MetricKey) {
  return metric === "overall" ? s.opportunityScore : s.serviceScores[metric];
}
function colorFor(score: number) {
  if (score >= 78) return "#1f5e2b";
  if (score >= 64) return "#3e8e3f";
  if (score >= 50) return "#8cc63f";
  return "#f28c28";
}

export function GrowthOpportunities() {
  const [metric, setMetric] = useState<MetricKey>("overall");
  const [selectedId, setSelectedId] = useState<string>(growthMarkets[0].id);
  const { addItem } = useActions();

  const ranked = useMemo(() => [...stores].sort((a, b) => scoreFor(b, metric) - scoreFor(a, metric)), [metric]);
  const selected = stores.find((s) => s.id === selectedId)!;

  // State label anchors (approx centroids)
  const stateAnchors: { code: string; lat: number; lng: number }[] = [
    { code: "FL", lat: 28.2, lng: -81.7 },
    { code: "GA", lat: 32.9, lng: -83.4 },
    { code: "AL", lat: 32.8, lng: -86.8 },
    { code: "SC", lat: 34.0, lng: -80.9 },
    { code: "NC", lat: 35.6, lng: -79.4 },
    { code: "TN", lat: 35.8, lng: -86.0 },
    { code: "VA", lat: 37.5, lng: -78.5 },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Growth Opportunities"
        subtitle="Find new healthcare revenue. Stores scored by opportunity, filterable by service line, with market-level demographics, economics and payback."
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiTile label="Identified growth potential" value={fmt.currency(HEADLINE.growthPotential)} comparison="across ranked markets" accent="green" />
        <KpiTile label="Stores scored" value={fmt.int(stores.length)} comparison="7 states" accent="blue" />
        <KpiTile label="Top service line" value="Senior med mgmt" comparison="highest opportunity score" accent="green" />
      </div>

      <DemoBanner>
        Map positions are approximate city-level coordinates for synthetic stores. Scores and economics are <strong>Illustrative</strong>.
      </DemoBanner>

      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Color by</span>
        <ToggleGroup type="single" value={metric} onValueChange={(v) => v && setMetric(v as MetricKey)} variant="outline">
          <ToggleGroupItem value="overall">Overall</ToggleGroupItem>
          {SERVICES.map((s) => (
            <ToggleGroupItem key={s.key} value={s.key}>{s.label}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Map */}
        <Card className="lg:col-span-3 min-w-0">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Store opportunity map</CardTitle>
                <CardDescription>Dot color = opportunity score · size = projected revenue · click a store</CardDescription>
              </div>
              <Illustrative />
            </div>
          </CardHeader>
          <CardContent>
            <div className="w-full overflow-x-auto">
              <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto rounded-lg bg-[var(--secondary)]/60" role="img" aria-label="Map of stores colored by opportunity score">
                {STATE_PATHS.map((st) => (
                  <path
                    key={st.name}
                    d={st.d}
                    className={FOOTPRINT.has(st.name) ? "fill-[var(--card)] stroke-[var(--muted-foreground)]" : "fill-[var(--muted)] stroke-[var(--border)]"}
                    strokeWidth={FOOTPRINT.has(st.name) ? 1 : 0.75}
                    strokeLinejoin="round"
                    opacity={FOOTPRINT.has(st.name) ? 1 : 0.6}
                  >
                    <title>{st.name}</title>
                  </path>
                ))}
                {stateAnchors.map((a) => {
                  const p = project(a.lat, a.lng);
                  return (
                    <text key={a.code} x={p.x} y={p.y} className="fill-[var(--muted-foreground)]" fontSize="18" fontWeight="800" opacity="0.35" textAnchor="middle" pointerEvents="none">
                      {a.code}
                    </text>
                  );
                })}
                {ranked.map((s) => {
                  const p = project(s.lat, s.lng);
                  const score = scoreFor(s, metric);
                  const r = 4 + (s.projectedRevenue / 940_000) * 7;
                  const active = s.id === selectedId;
                  return (
                    <circle
                      key={s.id}
                      cx={p.x}
                      cy={p.y}
                      r={active ? r + 3 : r}
                      fill={colorFor(score)}
                      stroke={active ? "#23302a" : "white"}
                      strokeWidth={active ? 2 : 0.8}
                      opacity={0.85}
                      className="cursor-pointer"
                      onClick={() => setSelectedId(s.id)}
                    >
                      <title>{`${s.id} · ${s.city}, ${s.state} — score ${score}`}</title>
                    </circle>
                  );
                })}
              </svg>
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-xs text-[var(--muted-foreground)]">
              <Legend color="#1f5e2b" label="78+" />
              <Legend color="#3e8e3f" label="64–77" />
              <Legend color="#8cc63f" label="50–63" />
              <Legend color="#f28c28" label="< 50" />
            </div>
          </CardContent>
        </Card>

        {/* Market detail */}
        <Card className="lg:col-span-2 min-w-0">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[var(--pub-green)]" /> {selected.id} · {selected.city}, {selected.state}
                </CardTitle>
                <CardDescription>Market detail &amp; projected economics</CardDescription>
              </div>
              <PriceTag tone={colorFor(scoreFor(selected, metric)) === "#f28c28" ? "warning" : "positive"}>Score {scoreFor(selected, metric)}</PriceTag>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Median income" value={fmt.currency(selected.medianIncome)} />
              <Stat label="Pop. 65+" value={fmt.pct(selected.pop65Pct)} />
              <Stat label="Senior pop. growth" value={fmt.signedPct(selected.seniorPopGrowthPct)} />
              <Stat label="Competitor density" value={`${selected.competitorDensity}/10k`} />
              <Stat label="Projected revenue" value={fmt.currency(selected.projectedRevenue)} />
              <Stat label="Gross margin" value={fmt.pct(selected.grossMarginPct)} />
              <Stat label="Staffing" value={`${selected.staffingFte} FTE`} />
              <Stat label="Capex" value={fmt.currency(selected.capex)} />
              <Stat label="Payback" value={`${selected.paybackMonths} mo`} />
              <Stat label="Projected gross profit" value={fmt.currency(selected.projectedRevenue * (selected.grossMarginPct / 100))} />
            </div>
            <div className="pt-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] mb-1.5">Service scores</p>
              {SERVICES.map((svc) => (
                <div key={svc.key} className="mb-1.5">
                  <div className="flex justify-between text-xs">
                    <span>{svc.label}</span>
                    <span className="font-semibold tabular-nums">{selected.serviceScores[svc.key]}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--muted)]">
                    <div className="h-1.5 rounded-full bg-[var(--pub-green)]" style={{ width: `${selected.serviceScores[svc.key]}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <Button
              className="w-full"
              onClick={() =>
                addItem({
                  title: `Launch services in ${selected.city}, ${selected.state} (${selected.id})`,
                  source: "Growth Opportunities",
                  expectedValue: Math.round(selected.projectedRevenue * (selected.grossMarginPct / 100)),
                  owner: "Retail Operations",
                })
              }
            >
              Add market to Action Center
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Ranked list */}
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <SectionTitle>Ranked markets</SectionTitle>
          </div>
          <CardDescription>Top 20 by {metric === "overall" ? "overall opportunity" : SERVICES.find((s) => s.key === metric)!.label} score</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {ranked.slice(0, 20).map((s, i) => (
              <button
                key={s.id}
                onClick={() => setSelectedId(s.id)}
                className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-left transition-colors ${
                  s.id === selectedId ? "border-[var(--pub-green)] bg-[var(--secondary)]" : "border-[var(--border)] hover:bg-[var(--muted)]/50"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-bold text-[var(--muted-foreground)] w-5">{i + 1}</span>
                  <span className="truncate">
                    <span className="font-semibold">{s.city}, {s.state}</span>
                    <span className="ml-1 text-xs text-[var(--muted-foreground)]">{s.id}</span>
                  </span>
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-[var(--muted-foreground)]">{fmt.currency(s.projectedRevenue)}</span>
                  <PriceTag tone={colorFor(scoreFor(s, metric)) === "#f28c28" ? "warning" : "positive"}>{scoreFor(s, metric)}</PriceTag>
                </span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-[var(--muted)]/50 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">{label}</p>
      <p className="text-sm font-bold tabular-nums">{value}</p>
    </div>
  );
}
function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}
