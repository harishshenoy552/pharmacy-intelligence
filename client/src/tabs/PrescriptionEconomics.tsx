import { useMemo, useState } from "react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@databricks/appkit-ui/react";
import { DemoBanner, Illustrative, InfoTip, PageHeader, PriceTag, ReceiptCard, ReceiptRow, SectionTitle } from "../components/common";
import { fmt } from "../lib/format";
import { drugs, mfpImpacts, pbms, riskPrescriptions } from "../lib/data";
import { useActions } from "../lib/actionStore";
import { PreventBelowCost } from "../components/preventFills";

const pbmOptions = pbms.map((p) => p.id);

function economics(drugIdx: number, pbmId: string) {
  const d = drugs[drugIdx];
  const pbm = pbms.find((p) => p.id === pbmId)!;
  // PBM contract tilts reimbursement around the drug baseline.
  const tilt = pbm.marginPerScript / 10; // small per-dollar tilt
  const expected = {
    acquisition: d.acquisitionCost,
    reimbursement: Number((d.reimbursement * (1 + tilt * 0.4)).toFixed(2)),
    patientPay: d.patientPay,
    fees: d.fees,
  };
  const expectedNetRevenue = Number((expected.reimbursement + expected.patientPay).toFixed(2));
  const expectedContribution = Number((expectedNetRevenue - expected.acquisition - expected.fees).toFixed(2));
  // Realized: reimbursement comes in a little lower, fees a little higher.
  const realized = {
    acquisition: expected.acquisition,
    reimbursement: Number((expected.reimbursement * 0.965).toFixed(2)),
    patientPay: expected.patientPay,
    fees: Number((expected.fees * 1.18).toFixed(2)),
  };
  const realizedNetRevenue = Number((realized.reimbursement + realized.patientPay).toFixed(2));
  const realizedContribution = Number((realizedNetRevenue - realized.acquisition - realized.fees).toFixed(2));
  return { d, pbm, expected, expectedNetRevenue, expectedContribution, realized, realizedNetRevenue, realizedContribution };
}

export function PrescriptionEconomics() {
  const [drugIdx, setDrugIdx] = useState(0);
  const [pbmId, setPbmId] = useState("A");
  const e = useMemo(() => economics(drugIdx, pbmId), [drugIdx, pbmId]);
  const { addItem } = useActions();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prescription Economics"
        subtitle="Unit economics for any drug and PBM combination, expected vs realized, the prescriptions most likely to turn unprofitable, and the Medicare negotiated-price (MFP) impact."
      />

      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] mb-1">Drug</label>
          <Select value={String(drugIdx)} onValueChange={(v) => setDrugIdx(Number(v))}>
            <SelectTrigger className="w-[260px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {drugs.map((d, i) => (
                <SelectItem key={d.ndc} value={String(i)}>
                  {d.name} · {d.type}
                  {d.isMFP ? " · MFP" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] mb-1">PBM</label>
          <Select value={pbmId} onValueChange={setPbmId}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pbmOptions.map((id) => (
                <SelectItem key={id} value={id}>
                  {pbms.find((p) => p.id === id)!.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <span>NDC {e.d.ndc}</span>
          {e.d.isMFP && <PriceTag tone="info">MFP drug</PriceTag>}
        </div>
      </div>

      {/* Receipt + expected vs realized */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <SectionTitle>Unit economics receipt</SectionTitle>
          </div>
          <ReceiptCard>
            <div className="text-center mb-3">
              <p className="text-sm font-bold">PHARMACY INTELLIGENCE</p>
              <p className="text-[11px] text-[var(--muted-foreground)]">{e.d.name}</p>
              <p className="text-[11px] text-[var(--muted-foreground)]">{e.pbm.name} · per script · realized</p>
            </div>
            <ReceiptRow label="PBM reimbursement" value={fmt.money2(e.realized.reimbursement)} />
            <ReceiptRow label="Patient payment" value={fmt.money2(e.realized.patientPay)} />
            <ReceiptRow label="Net revenue" value={fmt.money2(e.realizedNetRevenue)} strong />
            <ReceiptRow label="Drug acquisition" value={`(${fmt.money2(e.realized.acquisition).replace("$", "$")})`} tone="negative" />
            <ReceiptRow label="Fees & adjustments" value={`(${fmt.money2(e.realized.fees)})`} tone="negative" />
            <ReceiptRow
              label="Contribution / script"
              value={fmt.money2(e.realizedContribution)}
              strong
              tone={e.realizedContribution < 0 ? "negative" : "positive"}
            />
            <p className="mt-3 text-[10px] leading-snug text-[var(--muted-foreground)]">
              ⚠ Illustrative. Footnote: patient payment is counted once, as part of net revenue — it is not added again on top of
              reimbursement, to avoid double counting.
            </p>
          </ReceiptCard>
        </div>

        <Card className="lg:col-span-2 min-w-0">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-1.5">
                  Expected vs realized
                  <InfoTip>Expected is the contract-implied economics at fill time. Realized reflects reimbursement that came in lower and fees that came in higher. The gap is the leakage opportunity.</InfoTip>
                </CardTitle>
                <CardDescription>Per-script economics · {e.d.name} · {e.pbm.name}</CardDescription>
              </div>
              <Illustrative />
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Line item</TableHead>
                  <TableHead className="text-right">Expected</TableHead>
                  <TableHead className="text-right">Realized</TableHead>
                  <TableHead className="text-right">Variance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  { k: "PBM reimbursement", ex: e.expected.reimbursement, re: e.realized.reimbursement },
                  { k: "Patient payment", ex: e.expected.patientPay, re: e.realized.patientPay },
                  { k: "Drug acquisition", ex: -e.expected.acquisition, re: -e.realized.acquisition },
                  { k: "Fees & adjustments", ex: -e.expected.fees, re: -e.realized.fees },
                  { k: "Contribution / script", ex: e.expectedContribution, re: e.realizedContribution, strong: true },
                ].map((row) => {
                  const variance = row.re - row.ex;
                  return (
                    <TableRow key={row.k} className={row.strong ? "font-bold" : ""}>
                      <TableCell>{row.k}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmt.money2(row.ex)}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmt.money2(row.re)}</TableCell>
                      <TableCell className={`text-right tabular-nums ${variance < -0.001 ? "text-[var(--pub-red)]" : variance > 0.001 ? "text-[var(--pub-green)]" : "text-[var(--muted-foreground)]"}`}>
                        {Math.abs(variance) < 0.005 ? "—" : fmt.money2(variance)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <p className="mt-3 text-xs text-[var(--muted-foreground)]">
              Annual scripts for this drug: <strong>{fmt.int(e.d.annualScripts)}</strong>. Realized contribution gap ×
              volume ≈ <strong>{fmt.currency((e.realizedContribution - e.expectedContribution) * e.d.annualScripts)}</strong>.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Risk list */}
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle>Prescriptions likely to turn unprofitable</CardTitle>
              <CardDescription>Model-flagged by projected margin · confidence shown per row</CardDescription>
            </div>
            <Illustrative />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rx ID</TableHead>
                <TableHead>Drug</TableHead>
                <TableHead>PBM</TableHead>
                <TableHead className="text-right">Current margin</TableHead>
                <TableHead className="text-right">Projected margin</TableHead>
                <TableHead className="text-right">Annual scripts</TableHead>
                <TableHead>Confidence</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {riskPrescriptions.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">{r.id}</TableCell>
                  <TableCell>{r.drug}</TableCell>
                  <TableCell>{r.pbm}</TableCell>
                  <TableCell className={`text-right tabular-nums ${r.currentMargin < 0 ? "text-[var(--pub-red)]" : ""}`}>{fmt.unit(r.currentMargin)}</TableCell>
                  <TableCell className="text-right tabular-nums text-[var(--pub-red)] font-semibold">{fmt.unit(r.projectedMargin)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt.int(r.annualScripts)}</TableCell>
                  <TableCell>
                    <PriceTag tone={r.confidence >= 85 ? "negative" : "warning"}>{r.confidence}% model</PriceTag>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        addItem({
                          title: `Review at-risk Rx ${r.id} (${r.drug})`,
                          source: "Prescription Economics",
                          expectedValue: Math.round(Math.abs(r.projectedMargin) * r.annualScripts),
                        })
                      }
                    >
                      Add action
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* MFP simulator */}
      <Card className="min-w-0 border-[var(--pub-blue)]/40">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-1.5">
                MFP Impact Simulator
                <InfoTip>Medicare negotiated maximum fair price (MFP) for the 10 flagged drugs. Negotiated prices reduce sales dollars from January 2026; refund timing lag distorts monthly margin until accruals catch up.</InfoTip>
              </CardTitle>
              <CardDescription>10 flagged Medicare negotiated-price drugs · per script</CardDescription>
            </div>
            <Illustrative />
          </div>
        </CardHeader>
        <CardContent>
          <DemoBanner>
            Negotiated prices take effect from <strong>January 2026</strong>. Refund timing lag (shown per drug) means monthly
            margin looks distorted until manufacturer refunds settle.
          </DemoBanner>
          <div className="mt-4 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Drug</TableHead>
                  <TableHead className="text-right">Historical cost</TableHead>
                  <TableHead className="text-right">Current cost</TableHead>
                  <TableHead className="text-right">Negotiated price</TableHead>
                  <TableHead className="text-right">Expected reimbursement</TableHead>
                  <TableHead className="text-right">Refund lag</TableHead>
                  <TableHead className="text-right">Net contribution</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {mfpImpacts.map((m) => (
                  <TableRow key={m.ndc}>
                    <TableCell className="font-medium">{m.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt.money2(m.historicalCost)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt.money2(m.currentCost)}</TableCell>
                    <TableCell className="text-right tabular-nums text-[var(--pub-blue)] font-semibold">{fmt.money2(m.negotiatedPrice)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt.money2(m.expectedReimbursement)}</TableCell>
                    <TableCell className="text-right tabular-nums">{m.refundLagDays}d</TableCell>
                    <TableCell className={`text-right tabular-nums font-semibold ${m.netContribution < 0 ? "text-[var(--pub-red)]" : "text-[var(--pub-green)]"}`}>
                      {fmt.money2(m.netContribution)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <PreventBelowCost />
    </div>
  );
}
