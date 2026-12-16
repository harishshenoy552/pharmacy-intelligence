import { RETENTION_AT_RISK } from "./data";
import type { Tier } from "./tiers";

// ---------------------------------------------------------------------------
// Value model — single source of truth for the quantified opportunity.
// Every driver is built from editable inputs. Each input is Known (locked,
// synthetic, needs real data), Unknown (a low/base/high range slider) or
// Validated (locked to a customer-supplied number). Changing any input
// recomputes the base total, the low/high band, tier split, readiness,
// tornado and ramp — consumed by the Value tab and the Executive Overview.
// ---------------------------------------------------------------------------

export type DriverKey = "rx" | "recovery" | "retention" | "services" | "efficiency";
export type Unit = "usd" | "pct" | "count" | "months" | "scriptUsd";
export type Scenario = "Conservative" | "Base" | "Stretch";

export type InputDef = {
  id: string;
  driver: DriverKey;
  kind: "known" | "unknown";
  label: string; // plain-language discovery question (unknown) or name (known)
  unit: Unit;
  known?: number; // known inputs
  source?: string; // source label for known / validated inputs
  min?: number;
  max?: number;
  low?: number;
  base?: number;
  high?: number;
  ticks?: number[];
  dataset: string; // Discovery Tracker dataset id that validates it
  note?: string;
};

export const DRIVERS: { key: DriverKey; title: string; formula: string; tier: Tier }[] = [
  { key: "rx", title: "Prescription margin improvement", formula: "scripts × addressable share × margin / script", tier: "Hypothetical" },
  { key: "recovery", title: "PBM discrepancy recovery", formula: "identified × (window ÷ 18mo) × share validated × recovery rate", tier: "Recoverable" },
  { key: "retention", title: "Customer retention", formula: "at-risk × retention rate × annual spend × incremental margin", tier: "Hypothetical" },
  { key: "services", title: "New healthcare services", formula: "stores × customers × revenue → × gross margin", tier: "Hypothetical" },
  { key: "efficiency", title: "Operational efficiency", formula: "hours saved × loaded hourly cost × conversion share", tier: "Hypothetical" },
];

export const INPUTS: InputDef[] = [
  // a. Prescription margin improvement
  { id: "rx_scripts", driver: "rx", kind: "known", label: "Annual scripts analyzed", unit: "count", known: 5_000_000, source: "Synthetic claims, 12 months", dataset: "claims" },
  { id: "rx_addressable", driver: "rx", kind: "unknown", label: "What share of scripts can we actually move through contract change or purchasing?", unit: "pct", min: 0.3, max: 1.0, low: 0.4, base: 1.0, high: 1.0, dataset: "contracts" },
  { id: "rx_margin", driver: "rx", kind: "unknown", label: "How much margin can we gain per addressable script?", unit: "scriptUsd", min: 0.05, max: 0.6, low: 0.1, base: 0.25, high: 0.5, ticks: [0.1, 0.25, 0.5], dataset: "acquisition" },
  { id: "rx_year1", driver: "rx", kind: "unknown", label: "How much is achievable in year 1 given contract renewal dates? (affects ramp only)", unit: "pct", min: 0.1, max: 1.0, low: 0.25, base: 0.5, high: 1.0, dataset: "contracts" },

  // b. PBM discrepancy recovery
  { id: "rec_identified", driver: "recovery", kind: "unknown", label: "How much in potential discrepancies can we identify?", unit: "usd", min: 0, max: 1_000_000, low: 250_000, base: 500_000, high: 1_000_000, dataset: "remittance" },
  { id: "rec_window", driver: "recovery", kind: "unknown", label: "How many months of lookback does the contract allow? (scales what we can claim)", unit: "months", min: 6, max: 36, low: 6, base: 18, high: 36, dataset: "contracts" },
  { id: "rec_shareValidated", driver: "recovery", kind: "unknown", label: "What share holds up after review?", unit: "pct", min: 0.3, max: 0.9, low: 0.5, base: 0.75, high: 0.9, dataset: "remittance" },
  { id: "rec_recoveryRate", driver: "recovery", kind: "unknown", label: "What share do we recover after dispute?", unit: "pct", min: 0.4, max: 0.95, low: 0.6, base: 0.8, high: 0.95, dataset: "contracts" },

  // c. Customer retention
  { id: "ret_atRisk", driver: "retention", kind: "known", label: "At-risk customers", unit: "count", known: RETENTION_AT_RISK, source: "Synthetic loyalty, de-identified", dataset: "customer" },
  { id: "ret_rate", driver: "retention", kind: "unknown", label: "What share of at-risk customers do interventions retain?", unit: "pct", min: 0.02, max: 0.25, low: 0.05, base: 0.1, high: 0.18, dataset: "customer" },
  { id: "ret_spend", driver: "retention", kind: "unknown", label: "Annual grocery + front-of-store spend per retained customer?", unit: "usd", min: 600, max: 2000, low: 800, base: 1000, high: 1500, dataset: "customer" },
  { id: "ret_margin", driver: "retention", kind: "unknown", label: "Incremental gross margin on that spend?", unit: "pct", min: 0.18, max: 0.32, low: 0.2, base: 0.25, high: 0.3, dataset: "profitability" },

  // d. New healthcare services
  { id: "svc_stores", driver: "services", kind: "unknown", label: "How many stores participate?", unit: "count", min: 10, max: 100, low: 25, base: 50, high: 100, dataset: "profitability" },
  { id: "svc_cust", driver: "services", kind: "unknown", label: "Customers per store per year?", unit: "count", min: 50, max: 400, low: 100, base: 200, high: 350, dataset: "volume" },
  { id: "svc_rev", driver: "services", kind: "unknown", label: "Annual revenue per customer?", unit: "usd", min: 100, max: 300, low: 140, base: 180, high: 260, dataset: "profitability" },
  { id: "svc_margin", driver: "services", kind: "unknown", label: "Gross margin on services?", unit: "pct", min: 0.25, max: 0.45, low: 0.28, base: 0.35, high: 0.42, dataset: "profitability" },

  // e. Operational efficiency
  { id: "eff_hours", driver: "efficiency", kind: "unknown", label: "Hours saved per year?", unit: "count", min: 2000, max: 20000, low: 5000, base: 10000, high: 16000, dataset: "labor" },
  { id: "eff_rate", driver: "efficiency", kind: "unknown", label: "Loaded hourly cost?", unit: "usd", min: 45, max: 95, low: 55, base: 75, high: 90, dataset: "labor" },
  { id: "eff_conversion", driver: "efficiency", kind: "unknown", label: "Share of saved hours that become real savings vs redeployed capacity?", unit: "pct", min: 0.2, max: 1.0, low: 0.4, base: 1.0, high: 1.0, dataset: "labor", note: "Base is generous — 100% assumes every saved hour converts to cash savings." },
];

export const inputById = (id: string) => INPUTS.find((i) => i.id === id)!;
export const SIMPLE_DRIVERS: DriverKey[] = ["rx", "recovery", "retention"];

export type InputState = { low: number; base: number; high: number; validated: boolean; validatedValue: number | null };
export type StateMap = Record<string, InputState>;

export function initialState(): StateMap {
  const s: StateMap = {};
  for (const i of INPUTS) {
    if (i.kind === "known") s[i.id] = { low: i.known!, base: i.known!, high: i.known!, validated: false, validatedValue: null };
    else s[i.id] = { low: i.low!, base: i.base!, high: i.high!, validated: false, validatedValue: null };
  }
  return s;
}

type Which = "low" | "base" | "high";
function v(state: StateMap, id: string, which: Which): number {
  const s = state[id];
  if (!s) return 0;
  if (s.validated && s.validatedValue != null) return s.validatedValue;
  return s[which];
}

export function driverValue(state: StateMap, driver: DriverKey, which: Which): number {
  const g = (id: string) => v(state, id, which);
  switch (driver) {
    case "rx":
      return g("rx_scripts") * g("rx_addressable") * g("rx_margin");
    case "recovery":
      return g("rec_identified") * (g("rec_window") / 18) * g("rec_shareValidated") * g("rec_recoveryRate");
    case "retention":
      return g("ret_atRisk") * g("ret_rate") * g("ret_spend") * g("ret_margin");
    case "services":
      return g("svc_stores") * g("svc_cust") * g("svc_rev") * g("svc_margin");
    case "efficiency":
      return g("eff_hours") * g("eff_rate") * g("eff_conversion");
  }
}

export function servicesRevenue(state: StateMap, which: Which): number {
  const g = (id: string) => v(state, id, which);
  return g("svc_stores") * g("svc_cust") * g("svc_rev");
}

/** A driver is "validated" when every one of its unknown inputs is validated. */
export function driverValidated(state: StateMap, driver: DriverKey): boolean {
  const unknowns = INPUTS.filter((i) => i.driver === driver && i.kind === "unknown");
  return unknowns.length > 0 && unknowns.every((i) => state[i.id]?.validated);
}

export type DriverResult = {
  key: DriverKey;
  title: string;
  tier: Tier;
  low: number;
  base: number;
  high: number;
  validated: boolean;
  active: boolean; // in play given simple mode
};

export type ValueModel = {
  drivers: DriverResult[];
  low: number;
  base: number;
  high: number;
  tierSplit: { tier: Tier; value: number }[];
  readiness: number; // 0..1
  validatedOnly: number;
  fullModeled: number;
  realized: number;
};

export function computeModel(opts: {
  state: StateMap;
  overlap: number; // 0..0.3
  simpleMode: boolean;
  realizedFromActions: number;
}): ValueModel {
  const { state, overlap, simpleMode, realizedFromActions } = opts;
  const keep = 1 - overlap;
  const activeKeys = simpleMode ? SIMPLE_DRIVERS : DRIVERS.map((d) => d.key);

  const drivers: DriverResult[] = DRIVERS.map((d) => {
    const active = activeKeys.includes(d.key);
    return {
      key: d.key,
      title: d.title,
      tier: d.tier,
      low: driverValue(state, d.key, "low"),
      base: driverValue(state, d.key, "base"),
      high: driverValue(state, d.key, "high"),
      validated: driverValidated(state, d.key),
      active,
    };
  });

  const act = drivers.filter((d) => d.active);
  const low = act.reduce((s, d) => s + d.low, 0) * keep;
  const base = act.reduce((s, d) => s + d.base, 0) * keep;
  const high = act.reduce((s, d) => s + d.high, 0) * keep;

  // Tier split of the base total. Validated drivers become Observed; otherwise
  // their declared tier. Realized is carved out of Recoverable then Hypothetical.
  let observed = 0,
    recoverable = 0,
    hypothetical = 0;
  for (const d of act) {
    const val = d.base * keep;
    if (d.validated) observed += val;
    else if (d.tier === "Recoverable") recoverable += val;
    else hypothetical += val;
  }
  const realized = Math.min(realizedFromActions, recoverable + hypothetical);
  let rem = realized;
  const fromRec = Math.min(recoverable, rem);
  recoverable -= fromRec;
  rem -= fromRec;
  const fromHyp = Math.min(hypothetical, rem);
  hypothetical -= fromHyp;

  const tierSplit = [
    { tier: "Observed" as Tier, value: observed },
    { tier: "Recoverable" as Tier, value: recoverable },
    { tier: "Hypothetical" as Tier, value: hypothetical },
    { tier: "Realized" as Tier, value: realized },
  ];

  // Readiness: dollar-weighted share of assumptions validated. Weight each
  // input by its driver's base contribution split evenly across its inputs.
  let num = 0,
    den = 0;
  for (const d of act) {
    const inputs = INPUTS.filter((i) => i.driver === d.key);
    const perInput = inputs.length ? (d.base * keep) / inputs.length : 0;
    for (const i of inputs) {
      den += perInput;
      if (state[i.id]?.validated) num += perInput;
    }
  }
  const readiness = den > 0 ? num / den : 0;
  const validatedOnly = act.filter((d) => d.validated).reduce((s, d) => s + d.base, 0) * keep;

  return { drivers, low, base, high, tierSplit, readiness, validatedOnly, fullModeled: base, realized };
}

/** Tornado: how much each unknown input moves the base total across its range. */
export function tornado(opts: { state: StateMap; overlap: number; simpleMode: boolean }): { id: string; label: string; driver: DriverKey; swing: number }[] {
  const { state, overlap, simpleMode } = opts;
  const activeKeys = simpleMode ? SIMPLE_DRIVERS : DRIVERS.map((d) => d.key);
  const baseTotal = (st: StateMap) => computeModel({ state: st, overlap, simpleMode, realizedFromActions: 0 }).base;

  const rows: { id: string; label: string; driver: DriverKey; swing: number }[] = [];
  for (const i of INPUTS) {
    if (i.kind !== "unknown" || !activeKeys.includes(i.driver)) continue;
    if (state[i.id]?.validated) continue;
    const lo: StateMap = { ...state, [i.id]: { ...state[i.id], base: state[i.id].low } };
    const hi: StateMap = { ...state, [i.id]: { ...state[i.id], base: state[i.id].high } };
    rows.push({ id: i.id, label: i.label, driver: i.driver, swing: Math.abs(baseTotal(hi) - baseTotal(lo)) });
  }
  return rows.sort((a, b) => b.swing - a.swing);
}

/** Impact of a single unknown input on the total (+/-), used for the slider readout. */
export function inputImpact(state: StateMap, id: string, overlap: number, simpleMode: boolean): number {
  const def = inputById(id);
  if (def.kind !== "unknown") return 0;
  const baseTotal = (st: StateMap) => computeModel({ state: st, overlap, simpleMode, realizedFromActions: 0 }).base;
  const lo: StateMap = { ...state, [id]: { ...state[id], base: state[id].low } };
  const hi: StateMap = { ...state, [id]: { ...state[id], base: state[id].high } };
  return (baseTotal(hi) - baseTotal(lo)) / 2;
}

// Triangular-distribution Monte Carlo over the unknown inputs.
function triangular(low: number, mode: number, high: number, u: number): number {
  if (high <= low) return low;
  const c = (mode - low) / (high - low);
  if (u < c) return low + Math.sqrt(u * (high - low) * (mode - low));
  return high - Math.sqrt((1 - u) * (high - low) * (high - mode));
}

export function monteCarlo(opts: { state: StateMap; overlap: number; simpleMode: boolean; draws?: number }): { totals: number[]; p10: number; p50: number; p90: number } {
  const { state, overlap, simpleMode } = opts;
  const draws = opts.draws ?? 2000;
  const activeKeys = simpleMode ? SIMPLE_DRIVERS : DRIVERS.map((d) => d.key);
  const unknowns = INPUTS.filter((i) => i.kind === "unknown" && activeKeys.includes(i.driver) && !state[i.id]?.validated);

  // seeded PRNG for reproducibility
  let seed = 1337;
  const rnd = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const totals: number[] = [];
  for (let n = 0; n < draws; n++) {
    const st: StateMap = { ...state };
    for (const i of unknowns) {
      const s = state[i.id];
      st[i.id] = { ...s, base: triangular(s.low, s.base, s.high, rnd()) };
    }
    totals.push(computeModel({ state: st, overlap, simpleMode, realizedFromActions: 0 }).base);
  }
  const sorted = [...totals].sort((a, b) => a - b);
  const pct = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  return { totals, p10: pct(0.1), p50: pct(0.5), p90: pct(0.9) };
}

// Scenario presets: set every unknown's base handle to its low / base / high.
export function applyScenario(state: StateMap, scenario: Scenario): StateMap {
  const which: Which = scenario === "Conservative" ? "low" : scenario === "Stretch" ? "high" : "base";
  const next: StateMap = {};
  for (const i of INPUTS) {
    const cur = state[i.id];
    if (i.kind === "unknown" && !cur.validated) {
      const def = inputById(i.id);
      next[i.id] = { ...cur, base: def[which]! };
    } else {
      next[i.id] = cur;
    }
  }
  return next;
}

// Demo-only: flip assumptions to Validated with synthetic sample values.
// The whole PBM-recovery driver is validated so "Validated-only value" is
// non-zero (recovery becomes Observed), plus a few inputs on other drivers.
export const SAMPLE_VALIDATED: Record<string, number> = {
  rx_scripts: 5_000_000,
  rx_margin: 0.22,
  rec_identified: 540_000,
  rec_window: 18,
  rec_shareValidated: 0.78,
  rec_recoveryRate: 0.82,
  ret_atRisk: 10_000,
  ret_spend: 1_050,
};

export function applySample(state: StateMap): StateMap {
  const next: StateMap = { ...state };
  for (const [id, value] of Object.entries(SAMPLE_VALIDATED)) {
    if (next[id]) next[id] = { ...next[id], validated: true, validatedValue: value, low: value, base: value, high: value };
  }
  return next;
}
