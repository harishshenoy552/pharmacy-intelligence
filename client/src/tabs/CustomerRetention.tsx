import { useMemo, useState } from "react";
import {
  BarChart,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@databricks/appkit-ui/react";
import { ShieldAlert } from "lucide-react";
import { DemoBanner, Illustrative, InfoTip, KpiTile, PageHeader, PriceTag } from "../components/common";
import { fmt } from "../lib/format";
import { HEADLINE, interventions, retentionSegments, retentionTotals } from "../lib/data";
import { useActions } from "../lib/actionStore";

export function CustomerRetention() {
  const [selectedSeg, setSelectedSeg] = useState<string>(retentionSegments[0].id);
  const [chosen, setChosen] = useState<Record<string, boolean>>({ outreach: true });
  const { addItem } = useActions();

  const seg = retentionSegments.find((s) => s.id === selectedSeg)!;
  const segContribution = seg.pharmacyContribution + seg.groceryContribution + seg.frontStoreContribution;

  // Combined lift with diminishing returns (not additive beyond 1).
  const combinedLift = useMemo(() => {
    const active = interventions.filter((i) => chosen[i.key]);
    const retained = 1 - active.reduce((acc, i) => acc * (1 - i.liftPct), 1);
    return Math.min(0.55, retained);
  }, [chosen]);

  const estimatedRetained = segContribution * combinedLift;

  const contributionChart = retentionSegments.map((s) => ({
    segment: s.name,
    Pharmacy: s.pharmacyContribution,
    Grocery: s.groceryContribution,
    "Front-of-store": s.frontStoreContribution,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Retention"
        subtitle="Keep pharmacy customers who also shop the grocery aisles. Pseudonymous synthetic segments with risk drivers, cross-category contribution at risk, and interventions with estimated lift."
      />

      <DemoBanner>
        <strong>Demo uses pseudonymized synthetic data.</strong> Production use requires privacy, consent, and governance
        review. No PBM is implied to have caused any individual customer to leave — risk reflects observed fill and visit
        patterns only.
      </DemoBanner>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiTile label="At-risk customers" value={fmt.int(retentionTotals.customers)} comparison={`of ${fmt.count(HEADLINE.totalCustomers)} total`} accent="orange" />
        <KpiTile
          label="Contribution at risk"
          value={fmt.currency(retentionTotals.pharmacy + retentionTotals.grocery + retentionTotals.front)}
          comparison="pharmacy + grocery + front-of-store"
          accent="red"
          tooltip="Annual gross contribution tied to these customers across pharmacy, grocery and front-of-store — the amount in play if they fully lapse."
        />
        <KpiTile label="Pharmacy share" value={fmt.currency(retentionTotals.pharmacy)} accent="green" />
        <KpiTile label="Grocery + front share" value={fmt.currency(retentionTotals.grocery + retentionTotals.front)} accent="blue" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Contribution at risk chart */}
        <Card className="lg:col-span-3 min-w-0">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Contribution at risk by segment</CardTitle>
                <CardDescription>Annual $ · pharmacy + grocery + front-of-store</CardDescription>
              </div>
              <Illustrative />
            </div>
          </CardHeader>
          <CardContent>
            <BarChart
              data={contributionChart}
              xKey="segment"
              yKey={["Pharmacy", "Grocery", "Front-of-store"]}
              stacked
              orientation="horizontal"
              height={300}
              colors={["#3e8e3f", "#3a6ea5", "#8cc63f"]}
              valueFormatter={(v) => fmt.currency(Number(v))}
              ariaLabel="Contribution at risk by customer segment split across pharmacy, grocery and front-of-store"
            />
          </CardContent>
        </Card>

        {/* Segment table */}
        <Card className="lg:col-span-2 min-w-0">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Risk segments &amp; drivers</CardTitle>
                <CardDescription>Select a segment to plan interventions</CardDescription>
              </div>
              <Illustrative />
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Segment</TableHead>
                  <TableHead className="text-right">Customers</TableHead>
                  <TableHead className="text-right">Risk</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {retentionSegments.map((s) => (
                  <TableRow
                    key={s.id}
                    className={`cursor-pointer ${selectedSeg === s.id ? "bg-[var(--secondary)]" : ""}`}
                    onClick={() => setSelectedSeg(s.id)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedSeg(s.id);
                      }
                    }}
                  >
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt.int(s.customers)}</TableCell>
                    <TableCell className="text-right">
                      <PriceTag tone={s.riskScore >= 80 ? "negative" : s.riskScore >= 60 ? "warning" : "low"}>{s.riskScore}</PriceTag>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Drivers + intervention picker */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="min-w-0">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>{seg.name} — risk drivers</CardTitle>
                <CardDescription>What is pushing this segment’s risk score up</CardDescription>
              </div>
              <Illustrative />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <Driver label="Prescription fill frequency" value={seg.fillDeclinePct} />
            <Driver label="Store visit frequency" value={seg.visitDeclinePct} />
            <Driver label="Basket size / mix" value={seg.basketChangePct} />
            <div className="rounded-md bg-[var(--muted)] px-3 py-2 text-xs text-[var(--muted-foreground)]">
              {fmt.int(seg.customers)} customers · {fmt.currency(segContribution)} annual contribution at risk
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0 border-[var(--pub-green)]/40">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-1.5">
                  Retention intervention picker
                  <InfoTip>Combined lift uses diminishing returns (not additive) and is capped. Estimated retained value = segment contribution at risk × combined lift. Illustrative.</InfoTip>
                </CardTitle>
                <CardDescription>Pick interventions to estimate retained contribution</CardDescription>
              </div>
              <Illustrative />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {interventions.map((i) => (
              <label key={i.key} className="flex items-start gap-3 rounded-md border border-[var(--border)] p-3 cursor-pointer hover:bg-[var(--muted)]/50">
                <Checkbox checked={!!chosen[i.key]} onCheckedChange={(c) => setChosen((prev) => ({ ...prev, [i.key]: !!c }))} className="mt-0.5" />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{i.label}</span>
                    <PriceTag tone="positive">+{fmt.ratioPct(i.liftPct)} lift</PriceTag>
                  </div>
                  <p className="text-xs text-[var(--muted-foreground)]">{i.note}</p>
                </div>
              </label>
            ))}
            <div className="rounded-md bg-[var(--secondary)] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-[var(--muted-foreground)]">Combined lift {fmt.ratioPct(combinedLift)}</p>
                <p className="text-2xl font-extrabold tabular-nums text-[var(--pub-green)]">{fmt.currency(estimatedRetained)}</p>
                <p className="text-xs text-[var(--muted-foreground)]">estimated retained contribution</p>
              </div>
              <Button
                disabled={estimatedRetained <= 0}
                onClick={() =>
                  addItem({
                    title: `Retention program for ${seg.name} (${fmt.currency(estimatedRetained)})`,
                    source: "Customer Retention",
                    expectedValue: Math.round(estimatedRetained),
                    owner: "Clinical Services",
                  })
                }
              >
                Send to Action Center
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-[var(--pub-orange)]/40 bg-[var(--pub-orange)]/8 px-4 py-3 text-xs">
        <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--pub-orange)]" />
        <span>
          Customer IDs are pseudonymous and synthetic, with no names or health details beyond a risk segment. Any production
          program must pass privacy, consent, and governance review before use.
        </span>
      </div>
    </div>
  );
}

function Driver({ label, value }: { label: string; value: number }) {
  const pct = Math.min(100, Math.abs(value) * 3);
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span>{label}</span>
        <span className="font-semibold tabular-nums text-[var(--pub-red)]">{fmt.signedPct(value)}</span>
      </div>
      <div className="mt-1 h-2 w-full rounded-full bg-[var(--muted)]">
        <div className="h-2 rounded-full bg-[var(--pub-red)]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
