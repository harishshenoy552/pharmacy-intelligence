import { Card, CardContent, CardDescription, CardHeader, CardTitle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@databricks/appkit-ui/react";
import { Scale } from "lucide-react";
import { LEGAL_LABEL, RULES, type RuleKind } from "../lib/rules";

/** Required label on every regulatory statement in the app. */
export function LegalLabel({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded border border-dashed border-[var(--pub-orange)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--pub-orange)] ${className}`}
    >
      <Scale className="h-3 w-3" aria-hidden /> {LEGAL_LABEL}
    </span>
  );
}

export function RulesPanel({ kinds, title = "Rules and floors" }: { kinds?: RuleKind[]; title?: string }) {
  const rows = kinds ? RULES.filter((r) => kinds.includes(r.kind)) : RULES;
  return (
    <Card className="min-w-0">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-[var(--pub-orange)]" aria-hidden /> {title}
            </CardTitle>
            <CardDescription>
              Example rule types that can change what a PBM must pay or how a dispute is handled. Fictional jurisdictions, paraphrased themes:
              not legal advice.
            </CardDescription>
          </div>
          <LegalLabel />
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Rule type</TableHead>
              <TableHead>Where</TableHead>
              <TableHead>What it says (paraphrased)</TableHead>
              <TableHead>How the app uses it</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap text-xs font-semibold">{r.kind}</TableCell>
                <TableCell className="whitespace-nowrap text-xs">{r.jurisdiction}</TableCell>
                <TableCell className="min-w-[220px] whitespace-normal text-xs">{r.summary}</TableCell>
                <TableCell className="min-w-[200px] whitespace-normal text-xs text-[var(--muted-foreground)]">{r.appUse}</TableCell>
                <TableCell className="text-xs">
                  <div className="flex flex-col items-start gap-1">
                    <span>{r.status}</span>
                    <LegalLabel />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
