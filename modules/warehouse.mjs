import { DATASET_STATS, ITEMS } from "../data/items.mjs";
import { RNG } from "./random.mjs";

export const GRID_WIDTH = 10;
export const MIN_WAREHOUSE_HEIGHT = 6;
export const MAX_WAREHOUSE_HEIGHT = 18;
export const MIN_DISPLAY_HEIGHT = 12;

export const RARITIES = {
  "白": { key: "white", label: "白", min: DATASET_STATS.byRarity.白.minPrice, max: DATASET_STATS.byRarity.白.maxPrice, weight: 14, color: "#aeb8c8" },
  "蓝": { key: "blue", label: "蓝", min: DATASET_STATS.byRarity.蓝.minPrice, max: DATASET_STATS.byRarity.蓝.maxPrice, weight: 16, color: "#4eb9ff" },
  "紫": { key: "purple", label: "紫", min: DATASET_STATS.byRarity.紫.minPrice, max: DATASET_STATS.byRarity.紫.maxPrice, weight: 25, color: "#b98cff" },
  "金": { key: "gold", label: "金", min: DATASET_STATS.byRarity.金.minPrice, max: DATASET_STATS.byRarity.金.maxPrice, weight: 33, color: "#ffd56a" },
  "彩": { key: "rainbow", label: "彩", min: DATASET_STATS.byRarity.彩.minPrice, max: DATASET_STATS.byRarity.彩.maxPrice, weight: 12, color: "#ff8fcb" },
};

export const CATALOG = ITEMS.map((item) => ({ ...item, file: item.source }));

export function chooseWarehouseHeight(seed, min = MIN_WAREHOUSE_HEIGHT, max = MAX_WAREHOUSE_HEIGHT) {
  return new RNG(`${seed}-warehouse-height`).int(min, max);
}

export function generateBoard({ seed = "AL-001", height = chooseWarehouseHeight(seed), density = 0.62 } = {}) {
  if (!Number.isInteger(height) || height < MIN_WAREHOUSE_HEIGHT || height > MAX_WAREHOUSE_HEIGHT) {
    throw new RangeError(`仓库高度必须是 ${MIN_WAREHOUSE_HEIGHT}—${MAX_WAREHOUSE_HEIGHT} 的整数`);
  }

  const rng = new RNG(`${seed}-warehouse-items`);
  const grid = Array.from({ length: height }, () => Array(GRID_WIDTH).fill(null));
  const items = [];
  const target = Math.floor(GRID_WIDTH * height * density);
  let occupied = 0;
  let attempts = 0;

  while (occupied < target && attempts < 2400) {
    attempts += 1;
    const rarity = rng.weighted(Object.keys(RARITIES), (key) => RARITIES[key].weight);
    const candidates = CATALOG.filter((entry) => entry.rarity === rarity && occupied + entry.cells <= target + 2);
    const template = rng.pick(candidates);
    if (!template) continue;
    const x = rng.int(0, GRID_WIDTH - template.width);
    const y = rng.int(0, height - template.height);
    let fits = true;
    for (let row = y; row < y + template.height; row += 1) {
      for (let column = x; column < x + template.width; column += 1) {
        if (grid[row][column] !== null) fits = false;
      }
    }
    if (!fits) continue;

    const item = {
      ...template,
      id: `lot-${items.length}`,
      x,
      y,
      catalogId: template.id,
      value: template.price,
    };
    items.push(item);
    occupied += item.cells;
    for (let row = y; row < y + item.height; row += 1) {
      for (let column = x; column < x + item.width; column += 1) grid[row][column] = item.id;
    }
  }

  return {
    width: GRID_WIDTH,
    height,
    displayHeight: Math.max(MIN_DISPLAY_HEIGHT, height),
    heightHidden: height < MIN_DISPLAY_HEIGHT,
    density,
    grid,
    items,
    occupied,
    totalValue: items.reduce((sum, item) => sum + item.value, 0),
  };
}
