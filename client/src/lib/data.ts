// =============================================================================
// Pharmacy Intelligence — synthetic data engine (single source of truth)
//
// Everything is generated deterministically from a fixed seed, in memory, with
// no external calls. Headline figures are anchored to the demo storyline and
// every tab reads from this module so the numbers tie out.
//
//  ⚠️  Synthetic data for demonstration only. Not actual company results.
// =============================================================================

// ---- deterministic PRNG (mulberry32) ---------------------------------------
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);
const rng = (min: number, max: number) => min + rand() * (max - min);
const pick = <T>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];

// ---- headline figures (anchored) -------------------------------------------
export const HEADLINE = {
  grossProfit: 42.8e6,
  priorYearGrossProfit: 46.6e6,
  yoyPct: -8.2,
  netDecline: 3.8e6,
  reimbursementGap: 3.6e6,
  growthPotential: 8.4e6,
  totalScripts: 5.0e6,
  negativeMarginScripts: 186_000,
  totalCustomers: 100_000,
  retentionAtRiskCustomers: 10_000,
  retentionContributionAtRisk: 2.1e6,
} as const;

// Margin pressure bridge: sources sum to 8.7M, offset by +4.9M -> net -3.8M.
export const pressureSources = [
  { key: "pbm", label: "PBM reimbursement", value: -3.6e6 },
  { key: "fees", label: "Fees & adjustments", value: -1.8e6 },
  { key: "acq", label: "Drug acquisition", value: -1.2e6 },
  { key: "volume", label: "Lost volume", value: -2.1e6 },
] as const;
export const pressureTotal = -8.7e6;
export const mixVolumeGains = 4.9e6;

// ---- months (24, ending Dec 2026) ------------------------------------------
const MONTHS_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export type MonthPoint = { idx: number; key: string; label: string; year: number; monthNum: number };
export const months: MonthPoint[] = Array.from({ length: 24 }, (_, i) => {
  const d = new Date(2025, 0 + i, 1);
  const year = d.getFullYear();
  const monthNum = d.getMonth();
  return {
    idx: i,
    key: `${year}-${String(monthNum + 1).padStart(2, "0")}`,
    label: `${MONTHS_ABBR[monthNum]} ${String(year).slice(2)}`,
    year,
    monthNum,
  };
});
// Trailing-12-month window used for "annual" and point-in-time PBM figures.
const TTM_FIRST = months[months.length - 12];
const TTM_LAST = months[months.length - 1];
export const TTM_LABEL = `Trailing 12 months (${MONTHS_ABBR[TTM_FIRST.monthNum]} – ${MONTHS_ABBR[TTM_LAST.monthNum]} ${TTM_LAST.year})`;
// Year-over-year comparison: trailing 12 months vs the 12 months before.
const PRIOR_FIRST = months[months.length - 24];
const PRIOR_LAST = months[months.length - 13];
export const TTM_VS_PRIOR_LABEL = `${MONTHS_ABBR[TTM_FIRST.monthNum]} – ${MONTHS_ABBR[TTM_LAST.monthNum]} ${TTM_LAST.year} vs ${MONTHS_ABBR[PRIOR_FIRST.monthNum]} – ${MONTHS_ABBR[PRIOR_LAST.monthNum]} ${PRIOR_LAST.year}`;

export const MFP_START_IDX = months.findIndex((m) => m.year === 2026 && m.monthNum === 0); // Jan 2026
export const WORSE_WINDOW = 8; // PBM A worsening over last 8 months

// ---- PBMs -------------------------------------------------------------------
export type PbmStatus = "Negative" | "Low" | "Positive";
export type Pbm = {
  id: string;
  name: string;
  scripts: number;
  marginPerScript: number;
  contribution: number;
  status: PbmStatus;
  shareOfScripts: number;
  note: string;
};

const pbmSeed = [
  { id: "A", name: "PBM A", scripts: 1_200_000, marginPerScript: -1.2, status: "Negative" as PbmStatus, note: "Highest-volume problem; reimbursement below acquisition on key generics." },
  { id: "B", name: "PBM B", scripts: 950_000, marginPerScript: 0.35, status: "Low" as PbmStatus, note: "Thin but positive; rising adjustment fees to watch." },
  { id: "C", name: "PBM C", scripts: 1_500_000, marginPerScript: 2.8, status: "Positive" as PbmStatus, note: "Healthiest contract economics in the book." },
  { id: "D", name: "PBM D", scripts: 750_000, marginPerScript: 1.9, status: "Positive" as PbmStatus, note: "Stable mid-tier economics." },
  { id: "CASH", name: "Cash / other", scripts: 600_000, marginPerScript: 3.5, status: "Positive" as PbmStatus, note: "Cash and non-PBM dispenses; strongest per-script contribution." },
];
export const pbms: Pbm[] = pbmSeed.map((p) => ({
  ...p,
  contribution: p.scripts * p.marginPerScript,
  shareOfScripts: p.scripts / HEADLINE.totalScripts,
}));
export const pbmById = (id: string) => pbms.find((p) => p.id === id);

// PBM A monthly reimbursement vs acquisition per script (worsening last 8 mo)
export const pbmaMonthly = months.map((m) => {
  const base = 10.6; // reimbursement $/script
  const drift = m.idx >= 24 - WORSE_WINDOW ? (m.idx - (24 - WORSE_WINDOW)) * 0.22 : 0;
  const reimbursement = base - m.idx * 0.03 - drift + rng(-0.08, 0.08);
  const acquisition = 10.9 + m.idx * 0.05 + rng(-0.06, 0.06);
  return {
    month: m.label,
    reimbursement: Number(reimbursement.toFixed(2)),
    acquisition: Number(acquisition.toFixed(2)),
    margin: Number((reimbursement - acquisition).toFixed(2)),
  };
});

// PBM A fee & adjustment breakdown ($ over the trailing 12 months, TTM_LABEL)
export const pbmaFees = [
  { label: "DIR / retro fees", amount: 720_000 },
  { label: "Claim adjustments", amount: 540_000 },
  { label: "Administrative fees", amount: 320_000 },
  { label: "Network access fees", amount: 220_000 },
];

// PBM A worst drug categories (average margin $/script over the trailing 12 months, TTM_LABEL)
export const pbmaWorstCategories = [
  { category: "Generic cardiovascular", margin: -2.9 },
  { category: "Generic antidiabetics", margin: -2.3 },
  { category: "Generic respiratory", margin: -1.7 },
  { category: "Generic mental health", margin: -1.1 },
  { category: "Generic antibiotics", margin: -0.6 },
];

// ---- drugs (40, 10 MFP) -----------------------------------------------------
export type DrugType = "Generic" | "Brand" | "Specialty";
export type Drug = {
  ndc: string;
  name: string;
  type: DrugType;
  isMFP: boolean;
  acquisitionCost: number;
  reimbursement: number;
  patientPay: number;
  fees: number;
  marginPerScript: number;
  annualScripts: number;
};

const GENERIC_NAMES = [
  "Atorvanil", "Metfora XR", "Lisinopraz", "Amlodiben", "Simvastor", "Losartil",
  "Omepradex", "Sertranil", "Gabapenyl", "Hydrochlorin", "Levothyra", "Pantopraz",
  "Furosemex", "Carvedilan", "Montelusin", "Escitapram", "Tamsulor", "Rosuvastil",
];
const BRAND_NAMES = [
  "Cardizyn", "Pulmacor", "Glucavance", "Neurotiva", "Dermaclear", "Rheumaled",
  "Osteolin", "Vascorin", "Thyronex", "Gastrivia", "Immunova", "Renacare",
];
const SPECIALTY_NAMES = [
  "Onclevia", "Hematosyn", "Immunoral XR", "Fibroclear", "Neuromax-S", "Rarivex",
  "Autologen", "Biovanta", "Celtrix", "Hemophilix",
];
const MFP_SET = new Set([0, 3, 6, 9, 18, 24, 28, 31, 34, 37]); // 10 flagged MFP

export const drugs: Drug[] = Array.from({ length: 40 }, (_, i) => {
  let type: DrugType;
  let name: string;
  if (i < 18) {
    type = "Generic";
    name = GENERIC_NAMES[i % GENERIC_NAMES.length];
  } else if (i < 30) {
    type = "Brand";
    name = BRAND_NAMES[(i - 18) % BRAND_NAMES.length];
  } else {
    type = "Specialty";
    name = SPECIALTY_NAMES[(i - 30) % SPECIALTY_NAMES.length];
  }
  const isMFP = MFP_SET.has(i);
  const strength = pick([5, 10, 20, 25, 40, 50, 75, 100, 250, 500]);
  const base =
    type === "Generic" ? rng(3, 45) : type === "Brand" ? rng(120, 620) : rng(1800, 9200);
  const acquisitionCost = Number(base.toFixed(2));
  // Generics with PBM-A exposure dip negative; specialty & brand stay positive.
  const marginRate = type === "Generic" ? rng(-0.14, 0.1) : type === "Brand" ? rng(0.04, 0.12) : rng(0.03, 0.08);
  const reimbursement = Number((acquisitionCost * (1 + marginRate)).toFixed(2));
  const patientPay = Number((acquisitionCost * rng(0.08, 0.25)).toFixed(2));
  const fees = Number((acquisitionCost * rng(0.01, 0.05) + rng(0.4, 2.2)).toFixed(2));
  const marginPerScript = Number((reimbursement + patientPay - acquisitionCost - fees).toFixed(2));
  const annualScripts = Math.round(
    type === "Generic" ? rng(40_000, 220_000) : type === "Brand" ? rng(8_000, 60_000) : rng(400, 4_000),
  );
  return {
    ndc: `${String(Math.floor(rng(10000, 99999))).padStart(5, "0")}-${String(Math.floor(rng(1000, 9999))).padStart(4, "0")}-${String(Math.floor(rng(10, 99))).padStart(2, "0")}`,
    name: `${name} ${strength}mg`,
    type,
    isMFP,
    acquisitionCost,
    reimbursement,
    patientPay,
    fees,
    marginPerScript,
    annualScripts,
  };
});
export const mfpDrugs = drugs.filter((d) => d.isMFP);

// MFP impact detail for the 10 flagged drugs
export type MfpImpact = {
  ndc: string;
  name: string;
  historicalCost: number;
  currentCost: number;
  negotiatedPrice: number;
  expectedReimbursement: number;
  refundLagDays: number;
  netContribution: number;
};
export const mfpImpacts: MfpImpact[] = mfpDrugs.map((d) => {
  const historicalCost = Number((d.acquisitionCost * rng(1.1, 1.4)).toFixed(2));
  const negotiatedPrice = Number((d.acquisitionCost * rng(0.55, 0.78)).toFixed(2));
  const expectedReimbursement = Number((negotiatedPrice * rng(1.0, 1.06)).toFixed(2));
  const refundLagDays = Math.round(rng(45, 135));
  const netContribution = Number((expectedReimbursement - negotiatedPrice + rng(-0.6, 0.4)).toFixed(2));
  return {
    ndc: d.ndc,
    name: d.name,
    historicalCost,
    currentCost: d.acquisitionCost,
    negotiatedPrice,
    expectedReimbursement,
    refundLagDays,
    netContribution,
  };
});

// ---- stores (100 across 7 states) ------------------------------------------
type City = { city: string; state: string; lat: number; lng: number; weight: number };
const CITIES: City[] = [
  { city: "Lakeland", state: "FL", lat: 28.04, lng: -81.95, weight: 4 },
  { city: "Orlando", state: "FL", lat: 28.54, lng: -81.38, weight: 4 },
  { city: "Tampa", state: "FL", lat: 27.95, lng: -82.46, weight: 4 },
  { city: "Miami", state: "FL", lat: 25.76, lng: -80.19, weight: 4 },
  { city: "Jacksonville", state: "FL", lat: 30.33, lng: -81.66, weight: 3 },
  { city: "Tallahassee", state: "FL", lat: 30.44, lng: -84.28, weight: 2 },
  { city: "St. Petersburg", state: "FL", lat: 27.77, lng: -82.64, weight: 2 },
  { city: "Fort Lauderdale", state: "FL", lat: 26.12, lng: -80.14, weight: 2 },
  { city: "Naples", state: "FL", lat: 26.14, lng: -81.79, weight: 2 },
  { city: "Gainesville", state: "FL", lat: 29.65, lng: -82.32, weight: 2 },
  { city: "Sarasota", state: "FL", lat: 27.34, lng: -82.53, weight: 2 },
  { city: "Ocala", state: "FL", lat: 29.19, lng: -82.13, weight: 2 },
  { city: "Atlanta", state: "GA", lat: 33.75, lng: -84.39, weight: 3 },
  { city: "Savannah", state: "GA", lat: 32.08, lng: -81.09, weight: 2 },
  { city: "Augusta", state: "GA", lat: 33.47, lng: -81.97, weight: 1 },
  { city: "Macon", state: "GA", lat: 32.84, lng: -83.63, weight: 1 },
  { city: "Columbus", state: "GA", lat: 32.46, lng: -84.99, weight: 1 },
  { city: "Birmingham", state: "AL", lat: 33.52, lng: -86.8, weight: 2 },
  { city: "Montgomery", state: "AL", lat: 32.37, lng: -86.3, weight: 1 },
  { city: "Huntsville", state: "AL", lat: 34.73, lng: -86.59, weight: 1 },
  { city: "Mobile", state: "AL", lat: 30.7, lng: -88.04, weight: 1 },
  { city: "Columbia", state: "SC", lat: 34.0, lng: -81.03, weight: 2 },
  { city: "Charleston", state: "SC", lat: 32.78, lng: -79.93, weight: 2 },
  { city: "Greenville", state: "SC", lat: 34.85, lng: -82.39, weight: 1 },
  { city: "Nashville", state: "TN", lat: 36.16, lng: -86.78, weight: 2 },
  { city: "Knoxville", state: "TN", lat: 35.96, lng: -83.92, weight: 1 },
  { city: "Chattanooga", state: "TN", lat: 35.05, lng: -85.31, weight: 1 },
  { city: "Charlotte", state: "NC", lat: 35.23, lng: -80.84, weight: 2 },
  { city: "Raleigh", state: "NC", lat: 35.78, lng: -78.64, weight: 2 },
  { city: "Asheville", state: "NC", lat: 35.6, lng: -82.55, weight: 1 },
  { city: "Richmond", state: "VA", lat: 37.54, lng: -77.44, weight: 2 },
  { city: "Virginia Beach", state: "VA", lat: 36.82, lng: -76.05, weight: 2 },
  { city: "Roanoke", state: "VA", lat: 37.27, lng: -79.94, weight: 1 },
];
export const STATES = ["FL", "GA", "AL", "SC", "TN", "NC", "VA"] as const;
export type StateCode = (typeof STATES)[number];

const cityPool: City[] = CITIES.flatMap((c) => Array<City>(c.weight).fill(c));

export type ServiceKey = "senior" | "preventative" | "homehealth";
export const SERVICES: { key: ServiceKey; label: string }[] = [
  { key: "senior", label: "Senior medication management" },
  { key: "preventative", label: "Preventative health services" },
  { key: "homehealth", label: "Home healthcare products" },
];

export type Store = {
  id: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  scripts: number;
  grossProfit: number;
  reimbursementDeclinePct: number; // negative = worse
  steepestDecline: boolean;
  opportunityScore: number;
  serviceScores: Record<ServiceKey, number>;
  seniorPopGrowthPct: number;
  competitorDensity: number; // per 10k residents
  projectedRevenue: number;
  grossMarginPct: number;
  staffingFte: number;
  capex: number;
  paybackMonths: number;
  medianIncome: number;
  pop65Pct: number;
};

const COASTAL_CITIES = new Set(["Miami", "Tampa", "St. Petersburg", "Naples", "Savannah", "Virginia Beach"]);
export const stores: Store[] = Array.from({ length: 100 }, (_, i) => {
  const c = cityPool[Math.floor(rand() * cityPool.length)];
  const scripts = Math.round(rng(28_000, 78_000));
  const grossProfit = Math.round(scripts * rng(6.5, 11));
  const senior = Math.round(rng(38, 96));
  const preventative = Math.round(rng(34, 92));
  const homehealth = Math.round(rng(28, 80));
  const opportunityScore = Math.round(senior * 0.42 + preventative * 0.4 + homehealth * 0.18);
  return {
    id: `PBX-${String(1000 + i)}`,
    city: c.city,
    state: c.state,
    // Coastal cities get a tighter spread so stores don't land offshore; same rng calls keep other values unchanged.
    lat: c.lat + rng(-0.12, 0.12) * (COASTAL_CITIES.has(c.city) ? 0.15 : 1),
    lng: c.lng + rng(-0.12, 0.12) * (COASTAL_CITIES.has(c.city) ? 0.15 : 1),
    scripts,
    grossProfit,
    reimbursementDeclinePct: Number(rng(-1.5, -14.5).toFixed(1)),
    steepestDecline: false,
    opportunityScore,
    serviceScores: { senior, preventative, homehealth },
    seniorPopGrowthPct: Number(rng(2.5, 11.5).toFixed(1)),
    competitorDensity: Number(rng(0.6, 4.2).toFixed(1)),
    projectedRevenue: Math.round(rng(180_000, 940_000)),
    grossMarginPct: Number(rng(28, 41).toFixed(1)),
    staffingFte: Number(rng(0.5, 3).toFixed(1)),
    capex: Math.round(rng(60_000, 320_000)),
    paybackMonths: Math.round(rng(9, 34)),
    medianIncome: Math.round(rng(44_000, 96_000)),
    pop65Pct: Number(rng(12, 31).toFixed(1)),
  };
});
// flag the 14 steepest reimbursement-to-cost declines
[...stores]
  .sort((a, b) => a.reimbursementDeclinePct - b.reimbursementDeclinePct)
  .slice(0, 14)
  .forEach((s) => (s.steepestDecline = true));

export const growthMarkets = [...stores].sort((a, b) => b.opportunityScore - a.opportunityScore);

// ---- revenue leakage --------------------------------------------------------
export type LeakageStatus = "Identified" | "Under review" | "Submitted" | "Recovered";
export type LeakageItem = {
  id: string;
  pbm: string;
  type: string;
  clause: string;
  claimCount: number;
  eligible: number;
  submitted: number;
  recovered: number;
  status: LeakageStatus;
};
const LEAK_TYPES = [
  "Underpayment vs contract MAC",
  "Incorrect retro adjustment",
  "Dispensing fee error",
  "Duplicate fee assessment",
  "Below-contract reimbursement",
];
const CLAUSES = ["§4.2(a) MAC floor", "§6.1 fee schedule", "§5.3 adjustment window", "§3.4 brand rate", "§7.2 generic rate"];
const LEAK_PBMS = ["PBM A", "PBM B", "PBM C", "PBM D"];
// Seed ~$500K identified, $300K validated + recovered.
const leakRaw: Omit<LeakageItem, "id">[] = [];
{
  let recoveredTotal = 0;
  let total = 0;
  for (let i = 0; i < 16; i++) {
    const eligible = Math.round(rng(8_000, 58_000));
    total += eligible;
    let status: LeakageStatus = pick(["Identified", "Under review", "Submitted", "Recovered"]);
    // Force ~$300K into the recovered bucket.
    if (recoveredTotal < 300_000 && (status === "Recovered" || i % 2 === 0)) {
      status = "Recovered";
      recoveredTotal += eligible;
    }
    const submitted = status === "Submitted" || status === "Recovered" ? eligible : status === "Under review" ? Math.round(eligible * 0.6) : 0;
    const recovered = status === "Recovered" ? eligible : 0;
    leakRaw.push({
      pbm: pick(LEAK_PBMS),
      type: LEAK_TYPES[i % LEAK_TYPES.length],
      clause: CLAUSES[i % CLAUSES.length],
      claimCount: Math.round(rng(120, 4200)),
      eligible,
      submitted,
      recovered,
      status,
    });
  }
}
export const leakageItems: LeakageItem[] = leakRaw.map((l, i) => ({ id: `DISC-${2100 + i}`, ...l }));
export const leakageTotals = {
  identified: leakageItems.reduce((s, l) => s + l.eligible, 0),
  submitted: leakageItems.reduce((s, l) => s + l.submitted, 0),
  recovered: leakageItems.reduce((s, l) => s + l.recovered, 0),
};

// ---- customer retention -----------------------------------------------------
export type RetentionSegment = {
  id: string;
  name: string;
  customers: number;
  riskScore: number; // 0..100
  fillDeclinePct: number;
  visitDeclinePct: number;
  basketChangePct: number;
  pharmacyContribution: number;
  groceryContribution: number;
  frontStoreContribution: number;
};
// Single shared source for the at-risk customer count (used by Customer Retention and the Value tab).
export const RETENTION_AT_RISK = 10_000;
export const RETENTION_CONTRIBUTION_AT_RISK = 2.1e6;

export const retentionSegments: RetentionSegment[] = [
  { id: "SEG-1", name: "Lapsing chronic-care households", customers: 3800, riskScore: 86, fillDeclinePct: -31, visitDeclinePct: -24, basketChangePct: -18 },
  { id: "SEG-2", name: "Switched-to-mail-order risk", customers: 2500, riskScore: 78, fillDeclinePct: -27, visitDeclinePct: -12, basketChangePct: -9 },
  { id: "SEG-3", name: "Price-sensitive generics", customers: 2100, riskScore: 64, fillDeclinePct: -15, visitDeclinePct: -19, basketChangePct: -22 },
  { id: "SEG-4", name: "New-mover, low engagement", customers: 1600, riskScore: 57, fillDeclinePct: -11, visitDeclinePct: -14, basketChangePct: -7 },
].map((s) => {
  // Annual contribution AT RISK per customer ($210) so the book totals ~$2.1M (10,000 × $210).
  const annualPerCustomer = RETENTION_CONTRIBUTION_AT_RISK / RETENTION_AT_RISK;
  const pharmacy = Math.round(s.customers * annualPerCustomer * 0.45);
  const grocery = Math.round(s.customers * annualPerCustomer * 0.4);
  const front = Math.round(s.customers * annualPerCustomer * 0.15);
  return { ...s, pharmacyContribution: pharmacy, groceryContribution: grocery, frontStoreContribution: front };
});
export const retentionTotals = {
  customers: retentionSegments.reduce((s, x) => s + x.customers, 0), // 10,000
  pharmacy: retentionSegments.reduce((s, x) => s + x.pharmacyContribution, 0),
  grocery: retentionSegments.reduce((s, x) => s + x.groceryContribution, 0),
  front: retentionSegments.reduce((s, x) => s + x.frontStoreContribution, 0),
};

export type Intervention = { key: string; label: string; liftPct: number; note: string };
export const interventions: Intervention[] = [
  { key: "refill", label: "Refill synchronization", liftPct: 0.18, note: "Align refills to one monthly pickup." },
  { key: "delivery", label: "Delivery or curbside pickup", liftPct: 0.14, note: "Remove trip friction for chronic-care fills." },
  { key: "outreach", label: "Pharmacist outreach", liftPct: 0.22, note: "Proactive adherence call for high-risk fills." },
  { key: "loyalty", label: "Consented loyalty offer", liftPct: 0.11, note: "Opt-in grocery + pharmacy reward bundle." },
];

// ---- alerts (overview) ------------------------------------------------------
export type Severity = "high" | "medium" | "low";
export type Alert = {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  suggestedAction: string;
  expectedValue: number;
  source: string;
};
export const alerts: Alert[] = [
  {
    id: "ALRT-01",
    severity: "high",
    title: "PBM A generic reimbursement fell below acquisition cost",
    detail: "Margin per script reached -$1.20 across 1.2M scripts; the last 8 months are accelerating the decline.",
    suggestedAction: "Open PBM A contract simulator and model a +$0.50 reimbursement floor.",
    expectedValue: 600_000,
    source: "gold.pbm_margin_monthly",
  },
  {
    id: "ALRT-02",
    severity: "high",
    title: "$500K of PBM payment discrepancies identified",
    detail: "16 discrepancy clusters flagged against contract terms; $300K already validated and recovered.",
    suggestedAction: "Review AI-drafted dispute packages in Revenue Leakage Recovery.",
    expectedValue: 200_000,
    source: "gold.claims_reconciliation",
  },
  {
    id: "ALRT-03",
    severity: "medium",
    title: "10,000 pharmacy customers show retention risk",
    detail: "Falling fill frequency and store visits put ~$2.1M annual contribution at risk across 4 segments.",
    suggestedAction: "Launch refill sync + pharmacist outreach for the top segment.",
    expectedValue: 250_000,
    source: "gold.customer_retention_scores",
  },
  {
    id: "ALRT-04",
    severity: "medium",
    title: "MFP negotiated prices begin reducing sales dollars",
    detail: "10 flagged drugs lower sales from Jan 2026; refund timing lag distorts monthly margin.",
    suggestedAction: "Review the MFP Impact Simulator and align refund accruals.",
    expectedValue: 120_000,
    source: "gold.mfp_drug_economics",
  },
  {
    id: "ALRT-05",
    severity: "low",
    title: "$8.4M of ranked healthcare growth identified",
    detail: "Senior medication management and preventative services score highest across 100 stores.",
    suggestedAction: "Prioritize the top 20 markets in Growth Opportunities.",
    expectedValue: 630_000,
    source: "gold.market_opportunity_scores",
  },
];

// ---- "what changed this week" digest ---------------------------------------
export const whatChanged = [
  { label: "PBM A margin / script", value: "-$1.20", delta: "-$0.08 WoW", dir: "down" as const },
  { label: "Discrepancies recovered", value: "$300K", delta: "+$45K WoW", dir: "up" as const },
  { label: "At-risk customers", value: "10,000", delta: "+310 WoW", dir: "down" as const },
  { label: "Negative-margin scripts", value: "186K / yr", delta: "+2.1K WoW", dir: "down" as const },
];

// ---- prescription risk list -------------------------------------------------
export type RiskRx = {
  id: string;
  drug: string;
  pbm: string;
  currentMargin: number;
  projectedMargin: number;
  confidence: number;
  annualScripts: number;
};
export const riskPrescriptions: RiskRx[] = Array.from({ length: 12 }, (_, i) => {
  const d = pick(drugs.filter((x) => x.type === "Generic"));
  const currentMargin = Number(rng(-0.2, 0.6).toFixed(2));
  const projectedMargin = Number((currentMargin - rng(0.6, 1.8)).toFixed(2));
  return {
    id: `RX-${7100 + i}`,
    drug: d.name,
    pbm: pick(["PBM A", "PBM A", "PBM B"]),
    currentMargin,
    projectedMargin,
    confidence: Math.round(rng(72, 96)),
    annualScripts: Math.round(rng(4_000, 42_000)),
  };
}).sort((a, b) => a.projectedMargin - b.projectedMargin);

// ---- value tab defaults -----------------------------------------------------
export const valueDefaults = {
  rx: { scripts: 5_000_000, perScript: { Conservative: 0.1, Base: 0.25, Stretch: 0.5 } },
  recovery: { identified: 500_000, validated: 300_000, recoveryRate: { Conservative: 0.4, Base: 0.6, Stretch: 0.8 } },
  retention: { atRisk: 10_000, retentionRate: { Conservative: 0.06, Base: 0.1, Stretch: 0.16 }, annualSpend: 1_000, margin: 0.25 },
  services: { stores: 50, customersPerStore: 200, revenuePerCustomer: 180, margin: 0.35 },
  efficiency: { total: { Conservative: 450_000, Base: 750_000, Stretch: 1_100_000 } },
} as const;
export type Scenario = "Conservative" | "Base" | "Stretch";
