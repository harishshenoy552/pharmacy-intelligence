// "Prevent below-cost fills": catch losses before the claim is filled instead of disputing them afterwards.
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@databricks/appkit-ui/react";
import { HeartPulse, ListPlus, ShieldCheck, Truck } from "lucide-react";
import { InfoTip, SectionTitle } from "./common";
import { EvidenceTag } from "./evidence";
import { LegalLabel } from "./rules";
import { fmt } from "../lib/format";
import { useActions } from "../lib/actionStore";
import { annualSavings, margin, PRE_FILL_CHECKS, SOURCING } from "../lib/prevention";
import type { Role } from "../lib/workflowTypes";

const SAFEGUARDS = [
  { title: "Patient access comes first", body: "A flag never blocks a fill on its own. The pharmacist decides, and the patient leaves with their medication." },
  { title: "Pharmacist override, always", body: "Every flag can be overridden at the counter with one click; overrides are counted, not questioned." },
  { title: "Losses route to recovery", body: "A below-cost fill that goes ahead becomes a dispute candidate instead of a silent loss." },
  { title: "No patient details", body: "Checks run on drug, PBM and price only. This app shows no patient-level information." },
];

function TaskButton({ title, source, role, value }: { title: string; source: string; role: Role; value: number }) {
  const { items, addItem } = useActions();
  const exists = items.some((t) => t.title === title);
  return (
    <Button size="sm" variant="outline" className="h-7 text-xs whitespace-nowrap" disabled={exists} onClick={() => addItem({ title, source, expectedValue: Math.round(value), role })}>
      <ListPlus className="h-3.5 w-3.5" /> {exists ? "Task created" : `Task for ${role}`}
    </Button>
  );
}

export function PreventBelowCost() {
  const weeklyLoss = PRE_FILL_CHECKS.filter((c) => margin(c) < 0).reduce((s, c) => s + -margin(c) * c.weeklyScripts, 0);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <SectionTitle>Prevent below-cost fills</SectionTitle>
          <p className="text-sm text-[var(--muted-foreground)]">
            Catch a loss before the claim is filled, not months later in a dispute. Synthetic examples; tasks go to the Action Center.
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-sm">
          <span className="text-[var(--muted-foreground)]">Below-cost exposure in these checks:</span>
          <span className="font-bold tabular-nums text-[var(--pub-red)]">{fmt.currency(weeklyLoss)}/week</span>
          <EvidenceTag tier="Hypothetical" />
        </div>
      </div>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--pub-green)]" aria-hidden /> Pre-adjudication check
            <InfoTip>Before filling, compare the contract-implied reimbursement with the latest acquisition cost and any applicable state floor.</InfoTip>
          </CardTitle>
          <CardDescription>Expected reimbursement vs acquisition cost per script, with a recommended next step</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Drug</TableHead>
                <TableHead>PBM</TableHead>
                <TableHead className="text-right">Expected reimb.</TableHead>
                <TableHead className="text-right">Acquisition cost</TableHead>
                <TableHead className="text-right">Margin / script</TableHead>
                <TableHead className="text-right">Scripts / week</TableHead>
                <TableHead>State floor</TableHead>
                <TableHead>Recommended step</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {PRE_FILL_CHECKS.map((c) => {
                const m = margin(c);
                return (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.drug}</TableCell>
                    <TableCell>{c.pbm}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      <div className="flex items-center justify-end gap-1">{fmt.money2(c.expectedReimb)} <EvidenceTag tier="Hypothetical" /></div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <div className="flex items-center justify-end gap-1">{fmt.money2(c.acquisitionCost)} <EvidenceTag tier="Observed" /></div>
                    </TableCell>
                    <TableCell className={`text-right tabular-nums font-semibold ${m < 0 ? "text-[var(--pub-red)]" : "text-[var(--pub-green)]"}`}>{fmt.money2(m)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt.int(c.weeklyScripts)}</TableCell>
                    <TableCell className="text-xs">
                      <div className="flex flex-col items-start gap-1">
                        <span className={c.floorCheck === "Below floor" ? "font-semibold text-[var(--pub-red)]" : ""}>{c.floorCheck}</span>
                        {c.floorCheck !== "No floor" && <LegalLabel />}
                      </div>
                    </TableCell>
                    <TableCell className="min-w-[200px] whitespace-normal text-xs">{c.action}</TableCell>
                    <TableCell>
                      {m < 0 ? (
                        <TaskButton title={`${c.drug} (${c.pbm}): ${c.action}`} source="Prescription Economics" role={c.role} value={-m * c.weeklyScripts * 52} />
                      ) : (
                        <span className="text-xs text-[var(--muted-foreground)]">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-[var(--pub-blue)]" aria-hidden /> Sourcing alternatives
            </CardTitle>
            <CardDescription>Lower the acquisition cost so the same reimbursement stops losing money</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Drug</TableHead>
                  <TableHead>Today</TableHead>
                  <TableHead>Alternative</TableHead>
                  <TableHead className="text-right">Cost today → alt.</TableHead>
                  <TableHead className="text-right">Annual savings</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {SOURCING.map((s) => (
                  <TableRow key={s.drug}>
                    <TableCell className="font-medium">{s.drug}</TableCell>
                    <TableCell className="text-xs">{s.current}</TableCell>
                    <TableCell className="min-w-[180px] whitespace-normal text-xs">{s.alternate}</TableCell>
                    <TableCell className="text-right tabular-nums text-xs">
                      {fmt.money2(s.currentCost)} → <span className="font-semibold text-[var(--pub-green)]">{fmt.money2(s.alternateCost)}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <span className="tabular-nums font-semibold">{fmt.currency(annualSavings(s))}</span>
                        <EvidenceTag tier="Hypothetical" />
                      </div>
                    </TableCell>
                    <TableCell>
                      <TaskButton title={`Evaluate ${s.alternate.toLowerCase()} for ${s.drug}`} source="Prescription Economics" role="Pharmacy Ops" value={annualSavings(s)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">Substitution must follow pharmacist judgment and product interchangeability rules.</p>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HeartPulse className="h-4 w-4 text-[var(--pub-red)]" aria-hidden /> Access safeguards
            </CardTitle>
            <CardDescription>Guardrails so margin checks never get in the way of care</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {SAFEGUARDS.map((g) => (
              <div key={g.title} className="border-l-2 border-[var(--pub-green)] pl-3">
                <p className="text-sm font-semibold">{g.title}</p>
                <p className="text-xs text-[var(--muted-foreground)]">{g.body}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
