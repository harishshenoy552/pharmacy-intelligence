import { useEffect, useState } from "react";
import { NavLink } from "react-router";
import {
  Button,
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
  ToggleGroup,
  ToggleGroupItem,
} from "@databricks/appkit-ui/react";
import { ArrowRight, Database, Pause, Play, ShieldCheck, SkipBack, SkipForward } from "lucide-react";
import { DemoBanner, PageHeader, SectionTitle } from "../components/common";
import { GenieIcon, TierLegend } from "../components/evidence";
import { TIER_META, TIER_ORDER } from "../lib/tiers";
import { COMPONENT_MAP, EDGES, FLOWS, GOLD_FEEDS, NODES, PROTO_TO_PROD, WRITEBACK_TABLES, type ArchNode } from "../lib/architecture";

const STEP_MS = 2800;

const accentClass: Record<NonNullable<ArchNode["accent"]>, string> = {
  bronze: "fill-[var(--chart-div-2)]",
  silver: "fill-[var(--muted-foreground)]",
  gold: "fill-[var(--chart-div-3)]",
};

export function UnderTheHood() {
  const [flowId, setFlowId] = useState(FLOWS[0].id);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);

  const flow = FLOWS.find((f) => f.id === flowId) ?? FLOWS[0];
  const current = flow.steps[Math.min(step, flow.steps.length - 1)];

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setStep((s) => (s + 1) % flow.steps.length), STEP_MS);
    return () => clearInterval(t);
  }, [playing, flow.steps.length]);

  const activeNodes = new Set(current.nodes);
  const activeEdges = new Set(current.edges);
  const reverseEdges = new Set(current.reverse ?? []);
  const selectedNode = NODES.find((n) => n.id === selected) ?? null;

  const chooseFlow = (id: string) => {
    setFlowId(id);
    setStep(0);
    setPlaying(true);
  };
  const go = (delta: number) => {
    setPlaying(false);
    setStep((s) => (s + delta + flow.steps.length) % flow.steps.length);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pharmacy Intelligence: Databricks Architecture"
        subtitle="Every layer of the app maps to a Databricks capability. Pick a flow to watch data move through the platform, or click any component for detail."
        icon={<Database className="h-5 w-5" />}
      />

      <Card>
        <CardContent className="py-4 text-sm leading-relaxed text-[var(--foreground)]">
          Delta Lake and Unity Catalog hold and govern the data, Lakeflow builds the medallion pipeline, a Databricks App serves the
          experience, Lakebase handles transactional write-back, and Genie plus Mosaic AI power the assistant. The demo runs on synthetic
          data, and the same design carries over to real data without rework.
        </CardContent>
      </Card>

      {/* ============ LIVE DIAGRAM ============ */}
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Live architecture</CardTitle>
              <CardDescription>
                Step {step + 1} of {flow.steps.length} · <span className="font-semibold text-[var(--foreground)]">{current.title}</span>
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => go(-1)} aria-label="Previous step">
                  <SkipBack className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" className="h-8" onClick={() => setPlaying((p) => !p)}>
                  {playing ? <><Pause className="h-3.5 w-3.5" /> Pause</> : <><Play className="h-3.5 w-3.5" /> Play</>}
                </Button>
                <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => go(1)} aria-label="Next step">
                  <SkipForward className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
          <div className="pt-2">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Choose a flow</p>
            <ToggleGroup type="single" value={flowId} onValueChange={(v) => v && chooseFlow(v)} variant="outline" size="sm" className="flex-wrap justify-start">
              {FLOWS.map((f) => (
                <ToggleGroupItem key={f.id} value={f.id} className="px-3 text-xs">
                  {f.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg bg-[var(--secondary)]/30">
            <svg viewBox="0 0 1200 640" className="w-full min-w-[900px]" role="img" aria-label={`Architecture diagram — ${flow.label}: ${current.title}`}>
              <defs>
                <marker id="arch-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 Z" className="fill-[var(--muted-foreground)]" />
                </marker>
                <marker id="arch-arrow-on" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 Z" className="fill-[var(--pub-green)]" />
                </marker>
              </defs>

              {/* Delta Lake frame around the medallion */}
              <rect x={365} y={110} width={440} height={380} rx={14} className="fill-[var(--card)]/40 stroke-[var(--pub-green)]" strokeWidth={1.5} strokeDasharray="6 5" />
              <text x={381} y={134} className="fill-[var(--pub-deep)] text-[12px] font-bold">Delta Lake · Lakeflow Spark Declarative Pipelines</text>
              <text x={381} y={152} className="fill-[var(--muted-foreground)] text-[10px]">medallion pipeline with data-quality expectations</text>
              <text x={585} y={385} textAnchor="middle" className="fill-[var(--muted-foreground)] text-[10px]">expectations → quarantine</text>

              {/* "governs" ticks from Unity Catalog */}
              {[268, 585, 915, 1100].map((x) => (
                <line key={x} x1={x} y1={70} x2={x} y2={108} className="stroke-[var(--pub-blue)]" strokeWidth={1.2} strokeDasharray="2 4" opacity={activeNodes.has("uc") ? 0.9 : 0.35} />
              ))}

              {/* Edges */}
              {EDGES.map((e) => {
                const on = activeEdges.has(e.id);
                const rev = reverseEdges.has(e.id);
                return (
                  <path
                    key={e.id}
                    d={e.d}
                    fill="none"
                    strokeWidth={on ? 3 : 1.6}
                    className={on ? `stroke-[var(--pub-green)] arch-edge-active ${rev ? "arch-edge-rev" : ""}` : "stroke-[var(--muted-foreground)]"}
                    opacity={on ? 1 : 0.3}
                    markerEnd={rev ? undefined : `url(#${on ? "arch-arrow-on" : "arch-arrow"})`}
                    markerStart={rev ? `url(#${on ? "arch-arrow-on" : "arch-arrow"})` : undefined}
                    strokeDasharray={e.id === "gold-share" && !on ? "4 4" : undefined}
                  />
                );
              })}

              {/* Nodes */}
              {NODES.map((n) => (
                <DiagramNode
                  key={n.id}
                  node={n}
                  active={activeNodes.has(n.id)}
                  pulsing={activeNodes.has(n.id) && playing}
                  selected={selected === n.id}
                  onSelect={() => setSelected((s) => (s === n.id ? null : n.id))}
                />
              ))}
            </svg>
          </div>

          <div className="mt-4 grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4">
            {/* Narration */}
            <ol className="space-y-1.5">
              {flow.steps.map((s, i) => (
                <li key={s.title}>
                  <button
                    onClick={() => {
                      setPlaying(false);
                      setStep(i);
                    }}
                    className={`flex w-full items-start gap-3 rounded-md px-3 py-2 text-left transition-colors ${
                      i === step ? "bg-[var(--secondary)] ring-1 ring-[var(--pub-green)]/40" : "hover:bg-[var(--muted)]/60"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        i === step ? "bg-[var(--pub-green)] text-white" : "bg-[var(--muted)] text-[var(--muted-foreground)]"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span>
                      <span className="block text-sm font-semibold">{s.title}</span>
                      {i === step && <span className="block text-xs text-[var(--muted-foreground)]">{s.text}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ol>

            {/* Component detail */}
            <div className="rounded-lg border border-[var(--border)] bg-card p-4">
              {selectedNode ? (
                <div className="space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Component</p>
                  <p className="text-base font-bold">{selectedNode.capability}</p>
                  <p className="text-sm text-[var(--foreground)]">{selectedNode.role}</p>
                  <ul className="space-y-1 pt-1">
                    {selectedNode.details.map((d) => (
                      <li key={d} className="flex gap-1.5 text-xs text-[var(--muted-foreground)]">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--pub-lime)]" />
                        <span className={selectedNode.id === "bronze" || selectedNode.id === "gold" ? "font-mono" : ""}>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="flex h-full min-h-[120px] flex-col items-center justify-center text-center text-sm text-[var(--muted-foreground)]">
                  <p className="font-semibold text-[var(--foreground)]">Click any component</p>
                  <p>to see the Databricks capability, its role, and the tables it holds.</p>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ============ COMPONENT MAP ============ */}
      <div>
        <SectionTitle>Component map</SectionTitle>
        <Card className="mt-3 min-w-0">
          <CardContent className="overflow-x-auto pt-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Layer</TableHead>
                  <TableHead>Databricks capability</TableHead>
                  <TableHead>Role in the app</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {COMPONENT_MAP.map((r) => (
                  <TableRow key={r.layer}>
                    <TableCell className="font-semibold align-top">{r.layer}</TableCell>
                    <TableCell className="whitespace-normal align-top">
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        {r.capability}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-normal align-top text-sm text-[var(--muted-foreground)]">{r.role}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* ============ MEDALLION ============ */}
      <div>
        <SectionTitle>Data architecture (medallion)</SectionTitle>
        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-4">
          <LayerCard tone="bronze" title="Bronze" subtitle="raw, append-only">
            <p className="font-mono text-xs leading-relaxed">claims_raw · remittance_835_raw · contracts_raw · acquisition_cost_raw · store_master_raw · customer_basket_raw</p>
            <p className="mt-2 text-xs text-[var(--muted-foreground)]">Loaded with Auto Loader or Lakeflow Connect. Source files are kept as received for auditability.</p>
          </LayerCard>
          <LayerCard tone="silver" title="Silver" subtitle="cleansed and conformed">
            <ul className="space-y-1 text-xs text-[var(--muted-foreground)]">
              <li>Claims matched to remittances by claim ID, NDC standardized, PBM and plan keys conformed.</li>
              <li>Contract terms parsed into structured clauses (floors, dispensing fees, effective dates).</li>
              <li>Customer data de-identified and consent-filtered before it reaches Silver.</li>
              <li>Data quality expectations quarantine bad records rather than dropping them.</li>
            </ul>
          </LayerCard>
          <LayerCard tone="gold" title="Gold" subtitle="business marts">
            <div className="space-y-1">
              {GOLD_FEEDS.map((g) => (
                <NavLink key={g.table} to={g.path} className="group flex items-start justify-between gap-2 rounded px-1 py-0.5 hover:bg-[var(--muted)]/60">
                  <span>
                    <span className="block font-mono text-[11px] font-semibold">{g.table}</span>
                    <span className="block text-[11px] text-[var(--muted-foreground)]">{g.feeds}</span>
                  </span>
                  <ArrowRight className="mt-1 h-3 w-3 shrink-0 text-[var(--muted-foreground)] group-hover:text-[var(--pub-green)]" />
                </NavLink>
              ))}
            </div>
          </LayerCard>
        </div>
      </div>

      {/* ============ WRITE-BACK ============ */}
      <Card className="min-w-0 border-[var(--pub-green)]/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Write-back tables in Lakebase
            <span className="rounded-full bg-[var(--pub-green)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Live</span>
          </CardTitle>
          <CardDescription>
            Connected today and shared by everyone using the app. Contents are synthetic demo records. Syncing confirmed outcomes back to Delta isn&apos;t set up yet.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {WRITEBACK_TABLES.map((t) => (
            <NavLink key={t.table} to={t.path} className="group rounded-md border border-[var(--border)] p-2.5 hover:border-[var(--pub-green)]">
              <span className="block font-mono text-[11px] font-semibold">{t.table}</span>
              <span className="mt-1 block text-[11px] text-[var(--muted-foreground)]">{t.holds}</span>
              <span className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-[var(--pub-green)]">
                {t.usedBy} <ArrowRight className="h-3 w-3" />
              </span>
            </NavLink>
          ))}
        </CardContent>
      </Card>

      {/* ============ GOVERNANCE ============ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" /> Governance and the evidence-tier model</CardTitle>
            <CardDescription>Tiers are data, assigned in the pipeline — not labels added in the UI</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <TierLegend />
            <ul className="space-y-2 text-[var(--foreground)]">
              <li><strong>Evidence tier as data:</strong> every Gold record carries an <code className="text-xs">evidence_tier</code> column. The app, Genie, and dashboards all read the same tag.</li>
              <li><strong>Tier transitions:</strong> Recoverable becomes Realized only when an outcome is recorded in Lakebase and synced back to Delta. Hypothetical items are never promoted automatically.</li>
              <li><strong>Unity Catalog controls:</strong> tags for PHI and contract confidentiality, column masks on sensitive fields, and row filters by role.</li>
              <li><strong>Lineage:</strong> column-level lineage from source to each KPI supports the “show your work” principle.</li>
              <li><strong>Audit:</strong> system tables log queries, Genie questions, and access.</li>
            </ul>
            <div className="flex items-center gap-2 rounded-md bg-[var(--muted)]/50 px-3 py-2 text-xs">
              <span className="font-semibold">Tier flow:</span>
              {TIER_ORDER.map((t, i) => (
                <span key={t} className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: TIER_META[t].color }} />
                  {t}
                  {i < TIER_ORDER.length - 1 && <span className="text-[var(--muted-foreground)]">·</span>}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5"><GenieIcon className="h-4 w-4 text-[var(--pub-green)]" /> Pharmacy Genie</CardTitle>
            <CardDescription>Governed answers that show their work</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="list-decimal space-y-2 pl-5 text-sm">
              <li>The question goes to a Genie space configured on Gold tables and Metric Views, with curated instructions, example SQL, and certified queries.</li>
              <li>Genie generates governed SQL, which runs under the user’s Unity Catalog permissions.</li>
              <li>A post-processing step tags each statement with its evidence tier and adds the cautions (patient access, any-willing-provider obligations, customer lifetime value) and safer alternatives.</li>
              <li>The response shows the calculation steps, the source table, and the SQL.</li>
              <li>
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  AI Gateway provides rate limits, guardrails, and usage logging for any model calls beyond Genie.
                </span>
              </li>
            </ol>
          </CardContent>
        </Card>
      </div>

      {/* ============ APP & OPERATIONAL ============ */}
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Application and operational layer</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div>
            <p className="font-semibold">Databricks App</p>
            <p className="mt-1 text-[var(--muted-foreground)]">Hosts the front end and queries Gold tables through a SQL warehouse using the signed-in user’s permissions.</p>
          </div>
          <div>
            <p className="font-semibold">Simulators</p>
            <p className="mt-1 text-[var(--muted-foreground)]">The contract, MFP, retention, and value-model simulators run as app logic or Model Serving endpoints over Gold inputs. Slider changes recompute without touching source data.</p>
          </div>
          <div>
            <p className="font-semibold">Lakebase (Action Center)</p>
            <ul className="mt-1 space-y-1 text-[var(--muted-foreground)]">
              <li>Tables for actions, owners, status, expected value, approvals, and recorded results.</li>
              <li>Dispute packages are drafted by the app, then approved by a human before they are saved as actions.</li>
              <li>Realized outcomes sync back to Delta (for example via synced tables) so the Value tab always reflects booked results.</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* ============ PROTOTYPE → PRODUCTION ============ */}
      <div>
        <SectionTitle>Prototype to production</SectionTitle>
        <Card className="mt-3 min-w-0">
          <CardContent className="overflow-x-auto pt-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Aspect</TableHead>
                  <TableHead>This prototype</TableHead>
                  <TableHead>Production on Databricks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {PROTO_TO_PROD.map((r) => (
                  <TableRow key={r.aspect}>
                    <TableCell className="font-semibold">{r.aspect}</TableCell>
                    <TableCell className="whitespace-normal text-sm text-[var(--muted-foreground)]">{r.prototype}</TableCell>
                    <TableCell className="whitespace-normal text-sm">{r.production}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <DemoBanner>
        <strong>Conceptual.</strong> This is a reference architecture for how the app would run on Databricks. It does not describe any
        current system, and no real data is shown.
      </DemoBanner>
    </div>
  );
}

function DiagramNode({
  node: n,
  active,
  pulsing,
  selected,
  onSelect,
}: {
  node: ArchNode;
  active: boolean;
  pulsing: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const band = n.kind === "band";
  const optional = n.kind === "optional";
  const rectClass = selected
    ? "fill-[var(--card)] stroke-[var(--pub-deep)]"
    : active
      ? "fill-[var(--card)] stroke-[var(--pub-green)]"
      : "fill-[var(--card)] stroke-[var(--border)]";
  const bandClass = n.id === "uc" ? "fill-[var(--pub-blue)]" : "fill-[var(--pub-deep)]";

  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${n.label}: ${n.role}`}
      aria-pressed={selected}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className="cursor-pointer outline-none focus-visible:[&>rect:first-of-type]:stroke-[var(--pub-lime)]"
      style={{ opacity: active || selected ? 1 : 0.62, transition: "opacity 400ms ease" }}
    >
      {pulsing && !band && (
        <rect x={n.x - 5} y={n.y - 5} width={n.w + 10} height={n.h + 10} rx={14} className="arch-pulse fill-none stroke-[var(--pub-lime)]" strokeWidth={3} />
      )}

      {band ? (
        <>
          <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={10} className={`${bandClass} ${selected ? "stroke-[var(--pub-lime)]" : ""}`} strokeWidth={selected ? 3 : 0} opacity={active ? 1 : 0.75} />
          <text x={n.x + 16} y={n.y + n.h / 2 - 2} className="fill-white text-[13px] font-bold">{n.label}</text>
          <text x={n.x + 16} y={n.y + n.h / 2 + 13} className="fill-white/80 text-[10px]">{n.sub[0]}</text>
        </>
      ) : (
        <>
          <rect
            x={n.x}
            y={n.y}
            width={n.w}
            height={n.h}
            rx={10}
            className={rectClass}
            strokeWidth={selected ? 3 : active ? 2.5 : 1.5}
            strokeDasharray={optional ? "5 4" : undefined}
          />
          {n.accent && <rect x={n.x} y={n.y} width={n.w} height={6} rx={3} className={accentClass[n.accent]} />}
          <text x={n.x + 12} y={n.y + 26} className="fill-[var(--foreground)] text-[13px] font-bold">{n.label}</text>
          {n.sub.map((s, i) => (
            <text key={s} x={n.x + 12} y={n.y + 45 + i * 16} className="fill-[var(--muted-foreground)] text-[10.5px]">
              {s}
            </text>
          ))}
          {n.id === "gold" &&
            TIER_ORDER.map((t, i) => (
              <rect key={t} x={n.x + 12 + i * 16} y={n.y + n.h - 22} width={11} height={11} rx={2} style={{ fill: TIER_META[t].color }}>
                <title>{t}</title>
              </rect>
            ))}
        </>
      )}
    </g>
  );
}

function LayerCard({ tone, title, subtitle, children }: { tone: "bronze" | "silver" | "gold"; title: string; subtitle: string; children: React.ReactNode }) {
  const bar = tone === "bronze" ? "bg-[var(--chart-div-2)]" : tone === "silver" ? "bg-[var(--muted-foreground)]" : "bg-[var(--chart-div-3)]";
  return (
    <Card className="relative min-w-0 overflow-hidden">
      <div className={`absolute inset-x-0 top-0 h-1.5 ${bar}`} aria-hidden />
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
