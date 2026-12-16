// Synthetic leverage facts per PBM and the walk-away model for the negotiation workbench.
import type { Pbm } from "./data";

export type Leverage = {
  households: number; // anonymous count of households filling under this PBM
  basketPerHousehold: number; // annual grocery + front-store contribution per household ($)
  networkCounties: number; // counties where our stores are a large share of the PBM's network
  networkShare: number; // our share of in-network pharmacies in those counties
  adherenceStars: number; // 1..5 illustrative adherence/quality rating we contribute to plan scores
};

export const LEVERAGE: Record<string, Leverage> = {
  A: { households: 310_000, basketPerHousehold: 46, networkCounties: 11, networkShare: 0.28, adherenceStars: 4.2 },
  B: { households: 245_000, basketPerHousehold: 44, networkCounties: 7, networkShare: 0.22, adherenceStars: 4.0 },
  C: { households: 390_000, basketPerHousehold: 48, networkCounties: 14, networkShare: 0.31, adherenceStars: 4.4 },
  D: { households: 195_000, basketPerHousehold: 43, networkCounties: 5, networkShare: 0.19, adherenceStars: 3.9 },
};

export type WalkAway = {
  scriptsLost: number;
  pharmacyEffect: number; // + when leaving removes a loss
  basketEffect: number; // − lost grocery / front-store contribution
  net: number;
};

/**
 * retained: share of members who keep filling with us after we leave the network (cash, plan switch).
 * basketChurn: share of the households we lose that also stop shopping the store.
 */
export function walkAway(pbm: Pbm, lev: Leverage, retained: number, basketChurn: number): WalkAway {
  const lostShare = 1 - retained;
  const scriptsLost = pbm.scripts * lostShare;
  const pharmacyEffect = -pbm.marginPerScript * scriptsLost;
  const basketEffect = -lev.households * lostShare * basketChurn * lev.basketPerHousehold;
  return { scriptsLost, pharmacyEffect, basketEffect, net: pharmacyEffect + basketEffect };
}
