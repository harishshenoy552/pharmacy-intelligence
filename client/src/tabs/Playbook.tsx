// Playbook: the key things that help the pharmacy, in order, each linked to where the work happens in the app.
import type { ComponentType, ReactNode } from "react";
import { NavLink } from "react-router";
import { Card, CardContent } from "@databricks/appkit-ui/react";
import { ArrowRight, BookOpenCheck, FlaskConical, Gavel, GraduationCap, Handshake, Microscope, ShieldCheck, Undo2, UserCheck } from "lucide-react";
import { DemoBanner, PageHeader, SectionTitle } from "../components/common";
import { LegalLabel } from "../components/rules";
import { fmt } from "../lib/format";
import { useActions } from "../lib/actionStore";
import { denialReasonCounts, disputeTotals, isOpen } from "../lib/disputes";
import { margin, PRE_FILL_CHECKS } from "../lib/prevention";
import { RULES } from "../lib/rules";

type Play = {
  n: number;
  title: string;
  body: string;
  icon: ComponentType<{ className?: string }>;
  status: ReactNode;
  links: { label: string; to: string }[];
  extra?: ReactNode;
};

function PlayCard({ p }: { p: Play }) {
  const Icon = p.icon;
  return (
    <Card className="min-w-0 h-full">
      <CardContent className="flex h-full flex-col gap-3 pt-5">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--pub-green)] text-sm font-black text-white">{p.n}</span>
          <div className="min-w-0">
            <h3 className="flex items-center gap-1.5 text-base font-extrabold">
              <Icon className="h-4 w-4 text-[var(--pub-green)]" aria-hidden /> {p.title}
            </h3>
            <p className="mt-1 text-sm text-[var(--foreground)]">{p.body}</p>
            {p.extra && <div className="mt-2">{p.extra}</div>}
          </div>
        </div>
        <div className="mt-auto rounded-md bg-[var(--muted)] px-3 py-2 text-xs">
          <span className="font-semibold text-[var(--muted-foreground)]">In this demo: </span>
          {p.status}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {p.links.map((l) => (
            <NavLink key={l.to + l.label} to={l.to} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--pub-green)] hover:underline">
              {l.label} <ArrowRight className="h-3 w-3" aria-hidden />
            </NavLink>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function Playbook() {
  const { disputes, items, pilot } = useActions();
  const totals = disputeTotals(disputes);
  const toSubmit = disputes.filter((d) => d.stage === "Identified" || d.stage === "Ready to submit").length;
  const openCount = disputes.filter(isOpen).length;
  const reasons = denialReasonCounts(disputes);
  const belowCost = PRE_FILL_CHECKS.filter((c) => margin(c) < 0).length;
  const owned = items.filter((t) => t.owner && t.owner !== "Unassigned").length;
  const withResult = items.filter((t) => t.actualResult != null).length;

  const foundation: Play[] = [
    {
      n: 1,
      title: "Measure at the claim level",
      icon: Microscope,
      body: "Compare what each PBM paid against acquisition cost, by drug, plan and contract. Without this, none of the other actions can be defended.",
      status: <>Margin per script by PBM and drug runs on synthetic claims. Real claims, remittances and acquisition costs are on the data request list.</>,
      links: [
        { label: "PBM margin by contract", to: "/pbm" },
        { label: "Per-script economics", to: "/economics" },
        { label: "Data request list", to: "/discovery" },
      ],
    },
  ];

  const act: Play[] = [
    {
      n: 2,
      title: "Recover what you're owed",
      icon: Undo2,
      body: "Find claims paid below the contract terms, tie each to the clause it breaks, and dispute them. Rank disputes by expected value and deadline, and track each one through to recovered or denied.",
      status: (
        <>
          {disputes.length} disputes, {openCount} still open ({toSubmit} not yet sent). {fmt.currency(totals.recovered)} confirmed recovered,
          win rate {totals.winRate == null ? "not yet known" : fmt.pct(totals.winRate * 100)}.
        </>
      ),
      links: [{ label: "Submit next queue", to: "/leakage" }],
    },
    {
      n: 3,
      title: "Learn from denials",
      icon: GraduationCap,
      body: "Record the denial reasons and add the missing checks to open disputes, so the same mistakes stop repeating.",
      status: reasons.length ? (
        <>
          {reasons.reduce((s, r) => s + r.count, 0)} denials recorded. Most common: {reasons[0].reason} ({fmt.currency(reasons[0].amount)}).
        </>
      ) : (
        <>No denials recorded yet.</>
      ),
      links: [{ label: "Learning from denials", to: "/leakage" }],
    },
    {
      n: 4,
      title: "Prevent losses before the fill",
      icon: ShieldCheck,
      body: "Flag prescriptions likely to reimburse below cost, and look at cheaper sourcing. A flag should prompt a review, never block a patient's fill.",
      status: (
        <>
          {belowCost} of {PRE_FILL_CHECKS.length} sample pre-fill checks would pay below cost. Each one is a prompt for review, not a refusal.
        </>
      ),
      links: [{ label: "Below-cost fill checks", to: "/economics" }],
    },
    {
      n: 5,
      title: "Negotiate with evidence",
      icon: Handshake,
      body: "Use the claim data and dispute history to set specific asks, and model what narrowing or leaving a network would cost. Treat that estimate as an assumption, not a prediction.",
      status: <>The negotiation workbench builds a brief from PBM margin and dispute history. Its walk-away figure depends on two assumptions you set.</>,
      links: [{ label: "Negotiation workbench", to: "/pbm" }],
    },
  ];

  const stick: Play[] = [
    {
      n: 6,
      title: "Use the rules",
      icon: Gavel,
      body: "Check claims against state reimbursement floors and the federal PBM reform timelines. Have legal review before relying on any of it.",
      status: <>{RULES.length} illustrative rules (state floors, appeal rights, any-willing-pharmacy, federal reform) are checked against disputes.</>,
      extra: <LegalLabel />,
      links: [
        { label: "Rules on Leakage", to: "/leakage" },
        { label: "Rules for negotiation", to: "/pbm" },
      ],
    },
    {
      n: 7,
      title: "Prove it with a pilot",
      icon: FlaskConical,
      body: "Compare a PBM or store group against a comparison group, so recovered dollars are measured instead of assumed.",
      status: (
        <>
          Plan: {pilot.treated} vs {pilot.comparison.toLowerCase()}, starting {pilot.startDate}. Measured recovery:{" "}
          {pilot.measuredRecovered == null ? "not yet" : fmt.currency(pilot.measuredRecovered)}.
        </>
      ),
      links: [{ label: "90-day pilot plan", to: "/discovery" }],
    },
    {
      n: 8,
      title: "Assign owners",
      icon: UserCheck,
      body: "Put each action in a task queue with an owner and a result, so the work doesn't depend on one person.",
      status: (
        <>
          {items.length} tasks across team queues: {owned} with a named owner, {withResult} with a recorded result.
        </>
      ),
      links: [{ label: "Action Center", to: "/actions" }],
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pharmacy Playbook"
        subtitle="The key things that help the pharmacy, in the order they build on each other. Each one links to where the work happens in this app."
        icon={<BookOpenCheck className="h-5 w-5" />}
      />

      <DemoBanner>Status lines are read live from this app&apos;s shared demo data, which is synthetic. Rules are illustrative and need legal review.</DemoBanner>

      <div>
        <SectionTitle>Start here: the foundation</SectionTitle>
        <div className="mt-3 grid grid-cols-1 gap-4">
          {foundation.map((p) => (
            <PlayCard key={p.n} p={p} />
          ))}
        </div>
      </div>

      <div>
        <SectionTitle>Act on money lost and money at risk</SectionTitle>
        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
          {act.map((p) => (
            <PlayCard key={p.n} p={p} />
          ))}
        </div>
      </div>

      <div>
        <SectionTitle>Make it defensible and make it stick</SectionTitle>
        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-4">
          {stick.map((p) => (
            <PlayCard key={p.n} p={p} />
          ))}
        </div>
      </div>
    </div>
  );
}
