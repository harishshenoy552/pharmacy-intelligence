import { Slider, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@databricks/appkit-ui/react";
import { Check } from "lucide-react";
import { TIER_META, TIER_ORDER, type Tier } from "../lib/tiers";

const hatchStyle = (color: string): React.CSSProperties => ({
  backgroundImage: `repeating-linear-gradient(45deg, ${color} 0 3px, ${color}40 3px 6px)`,
  color: "#fff",
});

/** Small evidence-tier tag with a tooltip definition. */
export function EvidenceTag({ tier, className = "" }: { tier: Tier; className?: string }) {
  const m = TIER_META[tier];
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white ${className}`}
            style={m.hatch ? hatchStyle(m.color) : { backgroundColor: m.color }}
            tabIndex={0}
            role="note"
            aria-label={`${m.label}: ${m.def}`}
          >
            {m.check && <Check className="h-2.5 w-2.5" />}
            {m.label}
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs text-xs leading-relaxed">
          <strong>{m.label}.</strong> {m.def}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Legend explaining the four tiers. */
export function TierLegend({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 ${className}`}>
      {TIER_ORDER.map((t) => {
        const m = TIER_META[t];
        return (
          <TooltipProvider key={t} delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex items-center gap-1.5 text-xs text-[var(--foreground)] cursor-help" tabIndex={0}>
                  <span
                    className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-sm"
                    style={m.hatch ? hatchStyle(m.color) : { backgroundColor: m.color }}
                  >
                    {m.check && <Check className="h-2.5 w-2.5 text-white" />}
                  </span>
                  <span className="font-semibold">{m.label}</span>
                </span>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs text-xs leading-relaxed">{m.def}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        );
      })}
    </div>
  );
}

/**
 * Three-handle range slider (low / base / high) on a shaded track.
 * Keyboard accessible via the underlying Radix slider; each thumb is focusable.
 */
export function RangeSlider({
  low,
  base,
  high,
  min,
  max,
  step,
  ticks,
  disabled = false,
  format = (n: number) => String(n),
  onChange,
  ariaLabel,
}: {
  low: number;
  base: number;
  high: number;
  min: number;
  max: number;
  step: number;
  ticks?: number[];
  disabled?: boolean;
  format?: (n: number) => string;
  onChange: (next: { low: number; base: number; high: number }) => void;
  ariaLabel?: string;
}) {
  return (
    <div>
      <Slider
        value={[low, base, high]}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        aria-label={ariaLabel}
        minStepsBetweenThumbs={0}
        onValueChange={(v) => {
          const sorted = [...v].sort((a, b) => a - b);
          onChange({ low: sorted[0], base: sorted[1], high: sorted[2] });
        }}
      />
      {ticks && ticks.length > 0 && (
        <div className="relative mt-1 h-3">
          {ticks.map((t) => {
            const pct = ((t - min) / (max - min)) * 100;
            return (
              <span
                key={t}
                className="absolute -translate-x-1/2 text-[9px] text-[var(--muted-foreground)]"
                style={{ left: `${pct}%` }}
              >
                {format(t)}
              </span>
            );
          })}
        </div>
      )}
      <div className="mt-1 flex items-center justify-between text-[10px] tabular-nums text-[var(--muted-foreground)]">
        <span>low {format(low)}</span>
        <span className="font-bold text-[var(--foreground)]">base {format(base)}</span>
        <span>high {format(high)}</span>
      </div>
    </div>
  );
}

/**
 * Original sparkle "Genie" assistant mark (not a reproduction of any company
 * logo) — two solid four-point sparkles. Uses currentColor so it stays crisp
 * at any size; set the color via the surrounding text color.
 */
export function GenieIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M11.5 2c.6 5.3 2.7 7.4 8 8-5.3.6-7.4 2.7-8 8-.6-5.3-2.7-7.4-8-8 5.3-.6 7.4-2.7 8-8Z" />
      <path d="M19 14c.3 2 1.1 2.8 3 3.1-1.9.3-2.7 1.1-3 3.1-.3-2-1.1-2.8-3-3.1 1.9-.3 2.7-1.1 3-3.1Z" opacity="0.85" />
    </svg>
  );
}
