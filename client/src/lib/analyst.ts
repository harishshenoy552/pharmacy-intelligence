import { fmt } from "./format";
import { growthMarkets, HEADLINE, leakageTotals, mixVolumeGains, pbms, pressureSources, retentionSegments, retentionTotals, stores } from "./data";

export type AnswerTag = "Verified fact" | "Model prediction" | "Hypothetical scenario" | "Recommended action" | "Caution";
export type Statement = { tag: AnswerTag; text: string };
export type Answer = {
  statements: Statement[];
  steps: string[];
  dataTable: string;
  sql: string;
  alternatives?: { label: string; impact: string }[];
};

export type Suggestion = { q: string; build: () => Answer };

const top20 = growthMarkets.slice(0, 20);
const top20Gp = top20.reduce((s, x) => s + x.projectedRevenue * (x.grossMarginPct / 100), 0);
const pbmA = pbms.find((p) => p.id === "A")!;

export const SUGGESTIONS: Suggestion[] = [
  {
    q: "Why did pharmacy profitability decline this quarter?",
    build: () => ({
      statements: [
        { tag: "Verified fact", text: `Pharmacy gross profit is ${fmt.currency(HEADLINE.grossProfit)}, down ${fmt.pct(HEADLINE.yoyPct)} from ${fmt.currency(HEADLINE.priorYearGrossProfit)} prior year — a net decline of ${fmt.currency(HEADLINE.netDecline)}.` },
        { tag: "Verified fact", text: `The decline is driven by four pressure sources totaling ${fmt.currency(8.7e6)}: PBM reimbursement ${fmt.currency(3.6e6)}, fees & adjustments ${fmt.currency(1.8e6)}, drug acquisition ${fmt.currency(1.2e6)} and lost volume ${fmt.currency(2.1e6)}.` },
        { tag: "Verified fact", text: `These were partly offset by ${fmt.currency(mixVolumeGains)} of mix & volume gains, reconciling to the net ${fmt.currency(HEADLINE.netDecline)} decline.` },
        { tag: "Recommended action", text: `The single largest lever is PBM A, where margin per script is ${fmt.unit(pbmA.marginPerScript)} across ${fmt.count(pbmA.scripts)} scripts.` },
      ],
      steps: [
        `Pressure = ${pressureSources.map((p) => fmt.currency(-p.value)).join(" + ")} = ${fmt.currency(8.7e6)}`,
        `Net change = −${fmt.currency(8.7e6)} + ${fmt.currency(mixVolumeGains)} = ${fmt.signedCurrency(-HEADLINE.netDecline)}`,
        `YoY % = ${fmt.signedCurrency(-HEADLINE.netDecline)} ÷ ${fmt.currency(HEADLINE.priorYearGrossProfit)} = ${fmt.pct(HEADLINE.yoyPct)}`,
      ],
      dataTable: "gold.pbm_margin_monthly, gold.gross_profit_bridge",
      sql: `SELECT source, SUM(impact_usd) AS impact
FROM gold.gross_profit_bridge
WHERE fiscal_year = 2026
GROUP BY source
ORDER BY impact;`,
    }),
  },
  {
    q: "Which 20 stores have the biggest improvement opportunity?",
    build: () => ({
      statements: [
        { tag: "Model prediction", text: `The top 20 stores by opportunity score represent ${fmt.currency(top20Gp)} of modeled annual gross profit opportunity.` },
        { tag: "Verified fact", text: `The highest-ranked market is ${top20[0].city}, ${top20[0].state} (${top20[0].id}) with an opportunity score of ${top20[0].opportunityScore}.` },
        { tag: "Recommended action", text: `Prioritize senior medication management and preventative services in these markets — they score highest across the base.` },
      ],
      steps: [
        `Rank all ${stores.length} stores by opportunity_score (0.42·senior + 0.40·preventative + 0.18·home health).`,
        `Take the top 20; opportunity GP = projected_revenue × gross_margin per store.`,
        `Sum of top-20 GP = ${fmt.currency(top20Gp)}.`,
      ],
      dataTable: "gold.market_opportunity_scores",
      sql: `SELECT store_id, city, state, opportunity_score,
       projected_revenue * gross_margin_pct AS opportunity_gp
FROM gold.market_opportunity_scores
ORDER BY opportunity_score DESC
LIMIT 20;`,
    }),
  },
  {
    q: "How much could we recover if reimbursement improved $0.50 per script?",
    build: () => ({
      statements: [
        { tag: "Hypothetical scenario", text: `Applied across all ${fmt.count(HEADLINE.totalScripts)} annual scripts, a +$0.50 per-script reimbursement improvement is worth ${fmt.currency(HEADLINE.totalScripts * 0.5)} per year.` },
        { tag: "Hypothetical scenario", text: `Scoped to PBM A alone (${fmt.count(pbmA.scripts)} scripts), the same improvement is worth ${fmt.currency(pbmA.scripts * 0.5)} per year.` },
        { tag: "Caution", text: `This is a what-if, not a forecast — actual reimbursement is set by contract and cannot be unilaterally changed.` },
      ],
      steps: [
        `All scripts: ${fmt.count(HEADLINE.totalScripts)} × $0.50 = ${fmt.currency(HEADLINE.totalScripts * 0.5)}`,
        `PBM A only: ${fmt.count(pbmA.scripts)} × $0.50 = ${fmt.currency(pbmA.scripts * 0.5)}`,
      ],
      dataTable: "gold.pbm_margin_monthly",
      sql: `SELECT SUM(annual_scripts) * 0.50 AS uplift_all,
       SUM(CASE WHEN pbm = 'PBM A' THEN annual_scripts END) * 0.50 AS uplift_pbm_a
FROM gold.pbm_margin_monthly;`,
    }),
  },
  {
    q: "Which customers are most at risk?",
    build: () => {
      const top = retentionSegments[0];
      return {
        statements: [
          { tag: "Model prediction", text: `${fmt.int(retentionTotals.customers)} customers are flagged at retention risk, with ${fmt.currency(retentionTotals.pharmacy + retentionTotals.grocery + retentionTotals.front)} of annual contribution at risk.` },
          { tag: "Model prediction", text: `The highest-risk segment is "${top.name}" — ${fmt.int(top.customers)} customers at risk score ${top.riskScore}, with fills down ${fmt.pct(top.fillDeclinePct)} and visits down ${fmt.pct(top.visitDeclinePct)}.` },
          { tag: "Caution", text: `Customers are pseudonymous and synthetic. Risk reflects observed fill and visit patterns only — no PBM is implied to have caused any individual to leave. Production use needs privacy, consent and governance review.` },
        ],
        steps: [
          `At-risk customers = Σ segment customers = ${retentionSegments.map((s) => fmt.int(s.customers)).join(" + ")} = ${fmt.int(retentionTotals.customers)}`,
          `Contribution at risk = pharmacy ${fmt.currency(retentionTotals.pharmacy)} + grocery ${fmt.currency(retentionTotals.grocery)} + front ${fmt.currency(retentionTotals.front)}`,
        ],
        dataTable: "gold.customer_retention_scores",
        sql: `SELECT segment, customers, risk_score,
       pharmacy_contrib + grocery_contrib + front_contrib AS contribution_at_risk
FROM gold.customer_retention_scores
ORDER BY risk_score DESC;`,
      };
    },
  },
  {
    q: "Top five actions to improve profitability",
    build: () => {
      const actions = [
        { label: "Renegotiate PBM A generic reimbursement floor", value: 600_000 },
        { label: "Pursue identified PBM payment discrepancies", value: leakageTotals.identified - leakageTotals.recovered },
        { label: "Launch retention program for top segment", value: 250_000 },
        { label: "Stand up senior med management in top 20 markets", value: 630_000 },
        { label: "Align MFP refund accruals to remove margin distortion", value: 120_000 },
      ];
      const total = actions.reduce((s, a) => s + a.value, 0);
      return {
        statements: [
          { tag: "Recommended action", text: `Five prioritized actions model to ${fmt.currency(total)} of combined annual benefit.` },
          ...actions.map((a): Statement => ({ tag: "Recommended action", text: `${a.label} — ~${fmt.currency(a.value)}.` })),
          { tag: "Caution", text: `Benefits are modeled and assumed independent (no overlap). Validate against actual data before committing.` },
        ],
        steps: [`Combined = ${actions.map((a) => fmt.currency(a.value)).join(" + ")} = ${fmt.currency(total)}`],
        dataTable: "gold.opportunity_ledger",
        sql: `SELECT action, expected_value_usd
FROM gold.opportunity_ledger
ORDER BY expected_value_usd DESC
LIMIT 5;`,
      };
    },
  },
  {
    q: "Should we stop filling negative-margin prescriptions?",
    build: () => ({
      statements: [
        { tag: "Caution", text: `Refusing to fill ${fmt.count0(HEADLINE.negativeMarginScripts)} negative/low-margin scripts per year would harm patient access, especially for chronic-care and senior patients who rely on these medications.` },
        { tag: "Caution", text: `Many PBM contracts carry "any willing provider" and non-discrimination obligations — selectively declining fills can breach contract terms and risk network removal.` },
        { tag: "Caution", text: `Lost prescriptions also erode customer lifetime value: pharmacy patients drive grocery and front-of-store baskets, so the true cost exceeds the per-script loss.` },
        { tag: "Recommended action", text: `Manage the economics instead of refusing fills. Three safer strategies:` },
      ],
      steps: [
        `Negative/low-margin scripts ≈ ${fmt.int(HEADLINE.negativeMarginScripts)} per year.`,
        `Average cross-shop contribution per retained customer ≈ ${fmt.currency((retentionTotals.grocery + retentionTotals.front) / retentionTotals.customers)} (grocery + front).`,
        `Lost CLV dwarfs the per-script loss on many of these fills.`,
      ],
      dataTable: "gold.pbm_margin_monthly, gold.customer_retention_scores",
      sql: `SELECT COUNT(*) AS negative_scripts,
       AVG(margin_per_script) AS avg_margin
FROM gold.prescription_economics
WHERE margin_per_script < 0;`,
      alternatives: [
        { label: "Renegotiate reimbursement & dispensing fees on the worst generics", impact: `up to ${fmt.currency(600_000)}/yr on PBM A alone` },
        { label: "Shift acquisition to lower-cost sources / 340B where eligible", impact: `${fmt.currency(1.2e6)} acquisition pressure addressable` },
        { label: "Recover discrepancies and keep the patient via retention programs", impact: `${fmt.currency(leakageTotals.identified)} identified + ${fmt.currency(250_000)} retention` },
      ],
    }),
  },
];

export function answerFor(input: string): { q: string; answer: Answer } {
  const t = input.toLowerCase();
  const match =
    (/(stop|refuse|negative.?margin|unprofitable).*(fill|prescription|script)|should we stop/.test(t) && SUGGESTIONS[5]) ||
    (/why|decline|declin|drop|down/.test(t) && SUGGESTIONS[0]) ||
    (/(store|market).*(opportunity|improve|top|20)|which 20/.test(t) && SUGGESTIONS[1]) ||
    (/recover|0\.50|\$0\.50|50 cents|reimbursement improv/.test(t) && SUGGESTIONS[2]) ||
    (/customer|retention|at.?risk|churn/.test(t) && SUGGESTIONS[3]) ||
    (/top|action|five|5 action|improve profit/.test(t) && SUGGESTIONS[4]) ||
    null;
  const chosen = match || SUGGESTIONS[0];
  return { q: chosen.q, answer: chosen.build() };
}
