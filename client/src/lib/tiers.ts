// Evidence tiers — how much to trust a dollar figure. Shared by the tag
// component, the value model and every tab that shows money.

export type Tier = "Observed" | "Recoverable" | "Hypothetical" | "Realized";

export const TIER_ORDER: Tier[] = ["Observed", "Recoverable", "Hypothetical", "Realized"];

export const TIER_META: Record<
  Tier,
  { label: string; color: string; def: string; hatch?: boolean; check?: boolean }
> = {
  Observed: {
    label: "Observed",
    color: "#3e8e3f",
    def: "Measured directly in the data — an actual result.",
  },
  Recoverable: {
    label: "Recoverable",
    color: "#3a6ea5",
    def: "Identified and tied to a contract term or transaction, but still needs validation before it can be counted.",
  },
  Hypothetical: {
    label: "Hypothetical",
    color: "#f28c28",
    hatch: true,
    def: "A scenario or assumption. Not a loss that has happened and not yet recoverable — it depends on choices and future outcomes.",
  },
  Realized: {
    label: "Realized",
    color: "#1f5e2b",
    check: true,
    def: "Recovered and recorded in the Action Center — booked value.",
  },
};
