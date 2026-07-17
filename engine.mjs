export { RNG } from "./modules/random.mjs";
export { CATALOG, GRID_WIDTH, MAX_WAREHOUSE_HEIGHT, MIN_DISPLAY_HEIGHT, MIN_WAREHOUSE_HEIGHT, RARITIES, chooseWarehouseHeight, generateBoard } from "./modules/warehouse.mjs";
export { DEFAULT_PRIOR_SAMPLE_COUNT, VALUATION_INTERVAL_COVERAGE, estimateBidderValue, estimateWarehouseValue } from "./modules/valuation.mjs";

export const ROUND_FACTORS = [2.0, 1.6, 1.3, 1.1, 1.0];

export function evaluateRound(bids, factor, tiePriority = []) {
  const priority = new Map(tiePriority.map((id, index) => [id, index]));
  const ranked = [...bids].sort((left, right) =>
    right.amount - left.amount || (priority.get(left.id) ?? 99) - (priority.get(right.id) ?? 99),
  );
  const [highest, second] = ranked;
  return {
    ranked,
    highest,
    second,
    ratio: second.amount === 0 ? Infinity : highest.amount / second.amount,
    ended: highest.amount >= second.amount * factor,
  };
}

export function formatCredits(value) {
  return `${Math.round(value).toLocaleString("zh-CN")} 资金`;
}
