// Session-only "real data slice": a remittance CSV parsed in the browser, never saved or sent anywhere.
// Only disputes the user explicitly creates from it are stored.
import { useSyncExternalStore } from "react";

export const REQUIRED_COLUMNS = ["claim_id", "fill_date", "pbm", "drug", "paid_amount", "expected_amount", "acquisition_cost"] as const;
const PHI_PATTERN = /(patient|member|cardholder|first_?name|last_?name|full_?name|^name$|dob|birth|ssn|social|address|street|zip|phone|email|rx_?number|person)/i;
export const MAX_BYTES = 2_000_000;
const MAX_ROWS = 20_000;

export const TEMPLATE_CSV = `claim_id,fill_date,pbm,drug,quantity,paid_amount,expected_amount,acquisition_cost
CLM-A-900001,2026-11-03,PBM A,Atorvastatin 40 mg,30,3.90,4.10,5.35
CLM-A-900002,2026-11-03,PBM A,Atorvastatin 40 mg,90,11.20,12.30,16.05
CLM-A-900003,2026-11-04,PBM A,Insulin glargine,1,205.00,212.40,231.90
CLM-B-900004,2026-11-05,PBM B,Sertraline 50 mg,30,5.95,5.95,6.40
CLM-C-900005,2026-11-06,PBM C,Metformin ER 500 mg,60,12.10,13.60,14.40
CLM-C-900006,2026-11-06,PBM C,Omeprazole 20 mg,30,3.40,3.20,3.05
CLM-D-900007,2026-11-07,PBM D,Lisinopril 20 mg,30,2.10,2.85,2.40
`;

export type Cluster = { key: string; pbm: string; drug: string; issue: string; claimIds: string[]; amount: number };
export type SliceResult = { fileName: string; rowCount: number; flaggedRows: number; clusters: Cluster[]; total: number };
export type SliceState = { result: SliceResult | null; error: string | null };

let state: SliceState = { result: null, error: null };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useUploadSlice() {
  return useSyncExternalStore(subscribe, () => state);
}
export function clearUploadedSlice() {
  state = { result: null, error: null };
  emit();
}
function setState(next: SliceState) {
  state = next;
  emit();
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else quoted = !quoted;
    } else if (ch === "," && !quoted) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

const clean = (s: string, max: number) => s.replace(/[^\w .,%/()-]/g, "").slice(0, max);

/** Parse and analyse a remittance CSV. Refuses files whose headers look like patient details. */
export function analyseCsv(fileName: string, text: string) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return setState({ result: null, error: "The file has no data rows." });
  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, "_"));
  const phi = headers.filter((h) => PHI_PATTERN.test(h));
  if (phi.length) {
    return setState({
      result: null,
      error: `This file looks like it contains patient details (columns: ${phi.join(", ")}). Nothing was read. Remove those columns and upload again.`,
    });
  }
  const missing = REQUIRED_COLUMNS.filter((c) => !headers.includes(c));
  if (missing.length) return setState({ result: null, error: `Missing columns: ${missing.join(", ")}. Download the template to see the expected layout.` });

  const col = (name: string) => headers.indexOf(name);
  const clusters = new Map<string, Cluster>();
  let rowCount = 0;
  let flaggedRows = 0;
  for (const line of lines.slice(1, MAX_ROWS + 1)) {
    const cells = splitCsvLine(line);
    const paid = Number(cells[col("paid_amount")]);
    const expected = Number(cells[col("expected_amount")]);
    const acq = Number(cells[col("acquisition_cost")]);
    if (![paid, expected, acq].every(Number.isFinite)) continue;
    rowCount++;
    const pbm = clean(cells[col("pbm")] ?? "", 40) || "Unknown PBM";
    const drug = clean(cells[col("drug")] ?? "", 120) || "Unknown drug";
    const claimId = (cells[col("claim_id")] ?? "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40);
    let issue = "";
    let amount = 0;
    if (expected - paid > 0.005) {
      issue = "Underpayment vs contract MAC";
      amount = expected - paid;
    } else if (acq - paid > 0.005) {
      issue = "Below-contract reimbursement";
      amount = acq - paid;
    }
    if (!issue) continue;
    flaggedRows++;
    const key = `${pbm}|${drug}|${issue}`;
    const c = clusters.get(key) ?? { key, pbm, drug, issue, claimIds: [], amount: 0 };
    c.amount += amount;
    if (claimId && c.claimIds.length < 50) c.claimIds.push(claimId);
    clusters.set(key, c);
  }
  const list = [...clusters.values()].map((c) => ({ ...c, amount: Math.round(c.amount * 100) / 100 })).sort((a, b) => b.amount - a.amount);
  setState({
    result: { fileName: clean(fileName, 80), rowCount, flaggedRows, clusters: list, total: list.reduce((s, c) => s + c.amount, 0) },
    error: rowCount === 0 ? "No rows had readable amounts." : null,
  });
}

export function rejectFile(message: string) {
  setState({ result: null, error: message });
}
