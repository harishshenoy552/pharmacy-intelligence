import {
  Badge,
  Card,
  CardContent,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@databricks/appkit-ui/react";
import { Info, Tag, TrendingDown, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { fmt } from "../lib/format";
import { EvidenceTag } from "./evidence";
import type { Tier } from "../lib/tiers";

/**
 * Previously a per-chart "Illustrative" marker. Removed by request — the demo
 * context is already clear from the footer — so this renders nothing. Kept as a
 * no-op so existing call sites stay valid.
 */
export function Illustrative(_: { className?: string }) {
  return null;
}

/** Price-tag shaped status badge. */
export function PriceTag({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: "positive" | "low" | "negative" | "neutral" | "info" | "warning";
  className?: string;
}) {
  const tones: Record<string, string> = {
    positive: "bg-[var(--pub-green)] text-white",
    low: "bg-[var(--pub-orange)] text-white",
    negative: "bg-[var(--pub-red)] text-white",
    neutral: "bg-[var(--muted)] text-[var(--foreground)]",
    info: "bg-[var(--pub-blue)] text-white",
    warning: "bg-[var(--pub-orange)] text-white",
  };
  return (
    <span
      className={`relative inline-flex items-center gap-1 rounded-r-md rounded-l-sm pl-3.5 pr-2.5 py-0.5 text-xs font-bold shadow-sm ${tones[tone]} ${className}`}
    >
      <span className="absolute left-1 h-1.5 w-1.5 rounded-full bg-white/70" />
      <Tag className="h-3 w-3" aria-hidden />
      {children}
    </span>
  );
}

/** Dotted-edge receipt card. */
export function ReceiptCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`relative bg-card rounded-lg shadow-md border border-[var(--border)] px-5 pt-5 pb-7 font-mono text-sm ${className}`}
    >
      {children}
      <div className="receipt-edge absolute inset-x-0 -bottom-[7px] h-[14px]" aria-hidden />
    </div>
  );
}

export function ReceiptRow({
  label,
  value,
  strong = false,
  tone,
}: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: "negative" | "positive";
}) {
  const color = tone === "negative" ? "text-[var(--pub-red)]" : tone === "positive" ? "text-[var(--pub-green)]" : "";
  return (
    <div className={`flex items-baseline justify-between gap-4 py-1 ${strong ? "border-t border-dashed border-[var(--border)] mt-1 pt-2" : ""}`}>
      <span className="text-[var(--muted-foreground)]">{label}</span>
      <span className={`tabular-nums ${strong ? "font-bold text-base" : ""} ${color}`}>{value}</span>
    </div>
  );
}

/** Info tooltip with an (i) trigger. */
export function InfoTip({ children, label = "More info" }: { children: ReactNode; label?: string }) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={label}
            className="inline-flex items-center justify-center rounded-full text-[var(--muted-foreground)] hover:text-[var(--foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            <Info className="h-3.5 w-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs text-xs leading-relaxed">{children}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** KPI tile composed from a Card. */
export function KpiTile({
  label,
  value,
  delta,
  deltaDir,
  comparison,
  tooltip,
  accent = "green",
  tier,
}: {
  label: string;
  value: string;
  delta?: string;
  deltaDir?: "up" | "down" | "flat";
  comparison?: string;
  tooltip?: ReactNode;
  accent?: "green" | "red" | "orange" | "blue";
  tier?: Tier;
}) {
  const accentBar: Record<string, string> = {
    green: "bg-[var(--pub-green)]",
    red: "bg-[var(--pub-red)]",
    orange: "bg-[var(--pub-orange)]",
    blue: "bg-[var(--pub-blue)]",
  };
  const deltaColor = deltaDir === "up" ? "text-[var(--pub-green)]" : deltaDir === "down" ? "text-[var(--pub-red)]" : "text-[var(--muted-foreground)]";
  return (
    <Card className="relative overflow-hidden">
      <div className={`absolute left-0 top-0 h-full w-1 ${accentBar[accent]}`} aria-hidden />
      <CardContent className="pt-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] flex items-center gap-1">
          {label}
          {tooltip ? <InfoTip label={label}>{tooltip}</InfoTip> : null}
        </p>
        <p className="mt-2 text-3xl font-extrabold tabular-nums text-[var(--foreground)]">{value}</p>
        {(delta || comparison) && (
          <div className="mt-1 flex items-center gap-1.5 text-xs">
            {delta && (
              <span className={`inline-flex items-center gap-0.5 font-semibold ${deltaColor}`}>
                {deltaDir === "up" ? <TrendingUp className="h-3 w-3" /> : deltaDir === "down" ? <TrendingDown className="h-3 w-3" /> : null}
                {delta}
              </span>
            )}
            {comparison && <span className="text-[var(--muted-foreground)]">{comparison}</span>}
          </div>
        )}
        {tier ? <div className="mt-3"><EvidenceTag tier={tier} /></div> : null}
      </CardContent>
    </Card>
  );
}

export function PageHeader({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle: string;
  icon?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div className="flex items-start gap-3">
        {icon && (
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--pub-deep)] text-white">
            {icon}
          </div>
        )}
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--foreground)]">{title}</h1>
          <p className="text-sm text-[var(--muted-foreground)] max-w-2xl">{subtitle}</p>
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function SectionTitle({ children, tip }: { children: ReactNode; tip?: ReactNode }) {
  return (
    <h2 className="flex items-center gap-1.5 text-base font-bold text-[var(--foreground)]">
      {children}
      {tip ? <InfoTip>{tip}</InfoTip> : null}
      <Illustrative className="ml-1" />
    </h2>
  );
}

export function DemoBanner({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-[var(--pub-blue)]/30 bg-[var(--pub-blue)]/8 px-4 py-2.5 text-xs text-[var(--foreground)] flex items-start gap-2">
      <Info className="h-4 w-4 shrink-0 text-[var(--pub-blue)]" />
      <span>{children}</span>
    </div>
  );
}

export function statusTone(status: string): "positive" | "low" | "negative" | "neutral" | "info" | "warning" {
  switch (status) {
    case "Positive":
    case "Recovered":
    case "Done":
      return "positive";
    case "Low":
    case "Under review":
    case "Assigned":
      return "low";
    case "Negative":
      return "negative";
    case "Submitted":
    case "In progress":
      return "info";
    default:
      return "neutral";
  }
}

export { Badge };
export { fmt };
