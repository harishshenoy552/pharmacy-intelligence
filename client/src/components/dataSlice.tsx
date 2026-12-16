// "Try it on a real data slice": upload a small remittance sample, see discrepancies, turn clusters into disputes.
import { useState } from "react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@databricks/appkit-ui/react";
import { Download, FileUp, Lock, Trash2 } from "lucide-react";
import { EvidenceTag } from "./evidence";
import { fmt } from "../lib/format";
import { useActions } from "../lib/actionStore";
import { addDays, BASE_CHECKLIST, draftPackage, isoDay, newDisputeId } from "../lib/disputes";
import { analyseCsv, clearUploadedSlice, MAX_BYTES, rejectFile, REQUIRED_COLUMNS, TEMPLATE_CSV, useUploadSlice, type Cluster } from "../lib/uploadSlice";
import type { Dispute } from "../lib/workflowTypes";

type Mode = "synthetic" | "upload";

export function DataSlice() {
  const [mode, setMode] = useState<Mode>("synthetic");
  const { result, error } = useUploadSlice();
  const { disputes, saveDispute } = useActions();

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BYTES) return rejectFile("That file is over 2 MB. Upload a smaller slice (a few PBMs, one or two months).");
    file
      .text()
      .then((text) => analyseCsv(file.name, text))
      .catch(() => rejectFile("The file couldn't be read."));
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([TEMPLATE_CSV], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "remittance-sample-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const already = (c: Cluster) => disputes.some((d) => d.source === "Uploaded sample" && d.pbm === c.pbm && d.drug === c.drug && d.clause === c.issue);

  const createDispute = (c: Cluster) => {
    const base: Omit<Dispute, "draft"> = {
      id: newDisputeId("U"),
      pbm: c.pbm,
      clause: c.issue,
      clauseRef: c.issue.startsWith("Under") ? "§4.2(a) MAC floor" : "§7.2 generic rate",
      drug: c.drug,
      claimIds: c.claimIds.length ? c.claimIds : ["(from uploaded sample)"],
      acqRefs: ["(attach invoice)"],
      eligible: c.amount,
      submitted: 0,
      recovered: 0,
      denied: 0,
      likelihood: 0.6,
      appealDeadline: addDays(60),
      stage: "Identified",
      denialReason: null,
      denialNote: "",
      approvedBy: null,
      belowRule: "Unknown",
      ruleRef: null,
      checklist: BASE_CHECKLIST.map((x) => ({ ...x, done: false })),
      dates: { identified: isoDay(new Date()), approved: null, submitted: null, response: null, outcome: null },
      source: "Uploaded sample",
    };
    saveDispute({ ...base, draft: draftPackage(base) }, { action: "Created dispute from uploaded sample", detail: `${c.pbm} · ${c.drug} · ${fmt.money2(c.amount)} across ${c.claimIds.length} claims` }, [
      { role: "Finance", message: `Dispute from uploaded sample: ${c.pbm} ${c.drug} (${fmt.currency(c.amount)})` },
    ]);
  };

  return (
    <Card className="min-w-0">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileUp className="h-4 w-4 text-[var(--pub-blue)]" aria-hidden /> Try it on a real data slice
            </CardTitle>
            <CardDescription>See what the discrepancy check finds on a small remittance sample before any integration work.</CardDescription>
          </div>
          <div className="flex rounded-md border border-[var(--border)] p-0.5" role="radiogroup" aria-label="Data source">
            {(
              [
                ["synthetic", "Synthetic data"],
                ["upload", "My sample upload"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                role="radio"
                aria-checked={mode === m}
                onClick={() => setMode(m)}
                className={`rounded px-3 py-1 text-xs font-semibold ${mode === m ? "bg-[var(--pub-green)] text-white" : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {mode === "synthetic" ? (
          <p className="text-sm text-[var(--muted-foreground)]">
            Every tab is running on synthetic data. Switch to <strong>My sample upload</strong> to check a small, de-identified remittance file.
          </p>
        ) : (
          <>
            <div className="flex items-start gap-2 rounded-md border border-[var(--pub-orange)]/40 bg-[var(--pub-orange)]/10 p-3 text-xs">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pub-orange)]" aria-hidden />
              <span>
                <strong>No patient details.</strong> The file is read in this browser tab only: it isn&apos;t uploaded to a server or saved, and it&apos;s cleared
                when you reload or reset the demo. Files with patient columns (names, dates of birth, member IDs, addresses) are refused. Only
                disputes you choose to create are saved.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={downloadTemplate}>
                <Download className="h-3.5 w-3.5" /> Download template
              </Button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[var(--pub-green)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90">
                <FileUp className="h-3.5 w-3.5" aria-hidden /> Choose CSV file
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="sr-only"
                  onChange={(e) => {
                    onFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              {result && (
                <Button size="sm" variant="ghost" onClick={clearUploadedSlice}>
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </Button>
              )}
              <span className="text-[11px] text-[var(--muted-foreground)]">Columns: {REQUIRED_COLUMNS.join(", ")} (quantity optional)</span>
            </div>
            {error && <p className="text-xs font-semibold text-[var(--pub-red)]">{error}</p>}
            {result && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <span>
                    <span className="text-[var(--muted-foreground)]">File:</span> {result.fileName}
                  </span>
                  <span>
                    <span className="text-[var(--muted-foreground)]">Rows read:</span> {fmt.int(result.rowCount)}
                  </span>
                  <span>
                    <span className="text-[var(--muted-foreground)]">Flagged:</span> {fmt.int(result.flaggedRows)}
                  </span>
                  <span className="flex items-center gap-1 font-bold">
                    {fmt.money2(result.total)} potentially recoverable <EvidenceTag tier="Recoverable" />
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>PBM</TableHead>
                        <TableHead>Drug</TableHead>
                        <TableHead>Issue</TableHead>
                        <TableHead className="text-right">Claims</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {result.clusters.map((c) => (
                        <TableRow key={c.key}>
                          <TableCell>{c.pbm}</TableCell>
                          <TableCell>{c.drug}</TableCell>
                          <TableCell className="text-xs">{c.issue === "Below-contract reimbursement" ? "Paid below acquisition cost" : "Paid below contract rate"}</TableCell>
                          <TableCell className="text-right tabular-nums">{c.claimIds.length}</TableCell>
                          <TableCell className="text-right tabular-nums">{fmt.money2(c.amount)}</TableCell>
                          <TableCell>
                            <Button size="sm" variant="outline" className="h-7 text-xs" disabled={already(c)} onClick={() => createDispute(c)}>
                              {already(c) ? "Dispute created" : "Create dispute"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                      {result.clusters.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={6} className="py-4 text-center text-xs text-[var(--muted-foreground)]">No discrepancies found in this file.</TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
                <p className="text-[11px] text-[var(--muted-foreground)]">
                  Rule used: paid below the expected contract amount, or paid below acquisition cost. Disputes created here appear on the Leakage tab
                  marked as from your uploaded sample.
                </p>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
