import {
  CATALOG,
  MAX_WAREHOUSE_HEIGHT,
  MIN_WAREHOUSE_HEIGHT,
  RARITIES,
  generateBoard,
} from "./warehouse.mjs";

export const VALUATION_INTERVAL_COVERAGE = 0.8;
export const DEFAULT_PRIOR_SAMPLE_COUNT = 384;

const RARITY_ORDER = Object.freeze(Object.keys(RARITIES));
const priorCache = new Map();

export function estimateBidderValue(totalEstimate, skill, noise = 0) {
  const posteriorHalfWidth = (totalEstimate.high - totalEstimate.low) / Math.max(2 * totalEstimate.expected, 1);
  const uncertainty = Math.max(0.015, Math.min(0.36, posteriorHalfWidth * (1.05 - skill * 0.75)));
  const boundedNoise = Math.max(-1, Math.min(1, noise));
  return {
    value: totalEstimate.expected * (1 + boundedNoise * uncertainty),
    uncertainty,
  };
}

function shapeKey(item) {
  return `${item.width}x${item.height}`;
}

function positionKey(item) {
  return Number.isFinite(item.x) && Number.isFinite(item.y)
    ? `${item.x},${item.y}`
    : `${item.rarity || "?"}:${shapeKey(item)}:${item.catalogId || item.value || "?"}`;
}

function increment(target, key, amount = 1) {
  target[key] = (target[key] || 0) + amount;
}

function mean(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function summarizeBoard(board) {
  const rarities = Object.fromEntries(RARITY_ORDER.map((rarity) => [rarity, {
    count: 0,
    value: 0,
    area: 0,
    shapeCounts: {},
    items: [],
  }]));
  const shapeCounts = {};
  const shapeValues = {};

  for (const item of board.items) {
    const rarity = rarities[item.rarity];
    const shape = shapeKey(item);
    rarity.count += 1;
    rarity.value += item.value;
    rarity.area += item.cells;
    increment(rarity.shapeCounts, shape);
    rarity.items.push({
      catalogId: item.catalogId,
      rarity: item.rarity,
      width: item.width,
      height: item.height,
      value: item.value,
    });
    increment(shapeCounts, shape);
    if (!shapeValues[shape]) shapeValues[shape] = [];
    shapeValues[shape].push(item.value);
  }

  return {
    occupied: board.occupied,
    totalValue: board.totalValue,
    rarities,
    shapeCounts,
    shapeAverageValues: Object.fromEntries(Object.entries(shapeValues).map(([shape, values]) => [shape, mean(values)])),
    maxValue: Math.max(...board.items.map((item) => item.value)),
    maxUnitValue: Math.max(...board.items.map((item) => item.value / item.cells)),
  };
}

function resolveHeights({ height = null, heightRange = null } = {}) {
  if (Number.isInteger(height)) return [height];
  const [minimum, maximum] = heightRange || [MIN_WAREHOUSE_HEIGHT, MAX_WAREHOUSE_HEIGHT];
  const low = Math.max(MIN_WAREHOUSE_HEIGHT, Math.ceil(minimum));
  const high = Math.min(MAX_WAREHOUSE_HEIGHT, Math.floor(maximum));
  if (low > high) throw new RangeError("估值仓高范围无效");
  return Array.from({ length: high - low + 1 }, (_, index) => low + index);
}

function getPriorParticles({ height, heightRange, density, sampleCount }) {
  const heights = resolveHeights({ height, heightRange });
  const key = `${heights.join("-")}|${density}|${sampleCount}`;
  if (priorCache.has(key)) return priorCache.get(key);

  const particles = Array.from({ length: sampleCount }, (_, index) => {
    const candidateHeight = heights[index % heights.length];
    const board = generateBoard({
      seed: `VALUATION-PRIOR-${key}-${index}`,
      height: candidateHeight,
      density,
    });
    return summarizeBoard(board);
  });
  priorCache.set(key, particles);
  return particles;
}

function mergeObservedItem(target, item) {
  const key = positionKey(item);
  const existing = target.get(key) || {};
  target.set(key, {
    ...existing,
    ...item,
    width: item.width ?? existing.width,
    height: item.height ?? existing.height,
    rarity: item.rarity ?? existing.rarity,
    value: item.value ?? existing.value,
  });
}

function normalizeFacts(facts) {
  const evidence = {
    factCount: facts.length,
    occupiedArea: null,
    rarityCounts: new Map(),
    rarityTotalValues: new Map(),
    rarityAverageAreas: new Map(),
    rarityLayouts: new Map(),
    shapeAverageValues: new Map(),
    observedItems: new Map(),
    maxItemValue: null,
    maxUnitValue: null,
    inventoryComplete: false,
  };

  for (const fact of facts) {
    if (!fact || typeof fact !== "object") continue;
    if (fact.kind === "occupied-area") evidence.occupiedArea = fact.occupied;
    if (fact.kind === "rarity-count") evidence.rarityCounts.set(fact.rarity, fact.count);
    if (fact.kind === "rarity-total-value") evidence.rarityTotalValues.set(fact.rarity, fact.value);
    if (fact.kind === "rarity-average-area") evidence.rarityAverageAreas.set(fact.rarity, fact.averageArea);
    if (fact.kind === "shape-average-value") {
      evidence.shapeAverageValues.set(`${fact.width}x${fact.height}`, {
        count: fact.count,
        averageValue: fact.averageValue,
      });
    }
    if (fact.kind === "rarity-layout") {
      const items = fact.items.map((item) => ({ ...item, rarity: fact.rarity }));
      evidence.rarityLayouts.set(fact.rarity, items);
      for (const item of items) mergeObservedItem(evidence.observedItems, item);
    }
    if (fact.kind === "item-attributes") {
      for (const item of fact.items) mergeObservedItem(evidence.observedItems, item);
    }
    if (fact.kind === "shape-layout") {
      for (const item of fact.items) mergeObservedItem(evidence.observedItems, item);
    }
    if (fact.kind === "item-reveal") mergeObservedItem(evidence.observedItems, fact.item);
    if (fact.kind === "maximum-item-value") evidence.maxItemValue = fact.value;
    if (fact.kind === "maximum-unit-value") evidence.maxUnitValue = fact.value;
    if (fact.kind === "inventory-complete") evidence.inventoryComplete = true;
  }

  if (evidence.inventoryComplete) {
    const revealed = [...evidence.observedItems.values()].filter((item) => Number.isFinite(item.value) && item.rarity);
    evidence.occupiedArea = revealed.reduce((sum, item) => sum + item.width * item.height, 0);
    for (const rarity of RARITY_ORDER) {
      const items = revealed.filter((item) => item.rarity === rarity);
      evidence.rarityCounts.set(rarity, items.length);
      evidence.rarityTotalValues.set(rarity, items.reduce((sum, item) => sum + item.value, 0));
    }
  }

  return evidence;
}

function squaredRatio(actual, expected, scale) {
  return ((actual - expected) / Math.max(scale, Number.EPSILON)) ** 2;
}

function histogram(items, getKey) {
  const result = {};
  for (const item of items) increment(result, getKey(item));
  return result;
}

function evidenceDistance(particle, evidence) {
  let distance = 0;

  if (Number.isFinite(evidence.occupiedArea)) {
    distance += squaredRatio(particle.occupied, evidence.occupiedArea, 0.75) * 2;
  }

  for (const rarity of RARITY_ORDER) {
    const summary = particle.rarities[rarity];
    const layout = evidence.rarityLayouts.get(rarity);
    const exactCount = layout ? layout.length : evidence.rarityCounts.get(rarity);
    if (Number.isFinite(exactCount)) distance += squaredRatio(summary.count, exactCount, 0.8) * 1.6;

    if (layout) {
      const observedShapes = histogram(layout, shapeKey);
      const shapes = new Set([...Object.keys(observedShapes), ...Object.keys(summary.shapeCounts)]);
      for (const shape of shapes) {
        distance += squaredRatio(summary.shapeCounts[shape] || 0, observedShapes[shape] || 0, 1.15);
      }
    }

    const exactValue = evidence.rarityTotalValues.get(rarity);
    if (Number.isFinite(exactValue)) {
      distance += squaredRatio(summary.value, exactValue, Math.max(25_000, exactValue * 0.2)) * 1.4;
    }

    const averageArea = evidence.rarityAverageAreas.get(rarity);
    if (Number.isFinite(averageArea) && summary.count > 0) {
      distance += squaredRatio(summary.area / summary.count, averageArea, 0.35);
    }
  }

  for (const [shape, observed] of evidence.shapeAverageValues) {
    distance += squaredRatio(particle.shapeCounts[shape] || 0, observed.count, 0.9);
    if (particle.shapeAverageValues[shape]) {
      distance += squaredRatio(
        particle.shapeAverageValues[shape],
        observed.averageValue,
        Math.max(5_000, Math.abs(observed.averageValue) * 0.24),
      );
    }
  }

  const observedItems = [...evidence.observedItems.values()];
  const overallMinimumShapes = histogram(observedItems, shapeKey);
  for (const [shape, minimum] of Object.entries(overallMinimumShapes)) {
    const deficit = Math.max(0, minimum - (particle.shapeCounts[shape] || 0));
    distance += (deficit / 0.55) ** 2 * 2;
  }

  for (const rarity of RARITY_ORDER) {
    if (evidence.rarityLayouts.has(rarity)) continue;
    const observed = observedItems.filter((item) => item.rarity === rarity);
    const minimumShapes = histogram(observed, shapeKey);
    for (const [shape, minimum] of Object.entries(minimumShapes)) {
      const deficit = Math.max(0, minimum - (particle.rarities[rarity].shapeCounts[shape] || 0));
      distance += (deficit / 0.55) ** 2 * 2;
    }
  }

  if (Number.isFinite(evidence.maxItemValue)) {
    distance += squaredRatio(particle.maxValue, evidence.maxItemValue, Math.max(20_000, evidence.maxItemValue * 0.18));
  }
  if (Number.isFinite(evidence.maxUnitValue)) {
    distance += squaredRatio(particle.maxUnitValue, evidence.maxUnitValue, Math.max(10_000, evidence.maxUnitValue * 0.18));
  }

  return distance;
}

function effectiveSampleSize(weights) {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const squared = weights.reduce((sum, weight) => sum + weight ** 2, 0);
  return squared ? total ** 2 / squared : 0;
}

function posteriorWeights(particles, evidence) {
  if (evidence.factCount === 0) return particles.map(() => 1);
  const distances = particles.map((particle) => evidenceDistance(particle, evidence));
  const minimum = Math.min(...distances);
  const targetSize = Math.max(48, particles.length * 0.16);
  let temperature = 1;
  let weights;

  do {
    weights = distances.map((distance) => Math.exp(Math.max(-60, -0.5 * (distance - minimum) / temperature)));
    temperature *= 2;
  } while (effectiveSampleSize(weights) < targetSize && temperature <= 2048);

  return weights;
}

function hashNumber(value) {
  let hash = 2166136261;
  for (const char of String(value)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function deterministicCatalogItem(rarity, shape, sampleIndex, drawIndex) {
  const rarityCatalog = CATALOG.filter((item) => item.rarity === rarity);
  const shaped = shape ? rarityCatalog.filter((item) => shapeKey(item) === shape) : rarityCatalog;
  const candidates = shaped.length ? shaped : rarityCatalog;
  let hash = hashNumber(`${rarity}|${shape || "any"}`);
  hash ^= Math.imul(sampleIndex + 1, 0x9e3779b1);
  hash ^= Math.imul(drawIndex + 1, 0x85ebca6b);
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x7feb352d);
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x846ca68b);
  hash ^= hash >>> 16;
  return candidates[(hash >>> 0) % candidates.length];
}

function observedItemsForRarity(evidence, rarity) {
  return [...evidence.observedItems.values()].filter((item) => item.rarity === rarity);
}

function valueFromObservedSlots(slots, rarity, sampleIndex) {
  return slots.reduce((sum, slot, index) => {
    if (Number.isFinite(slot.value)) return sum + slot.value;
    return sum + deterministicCatalogItem(rarity, shapeKey(slot), sampleIndex, index).price;
  }, 0);
}

function adjustedRaritySample(particle, rarity, evidence, sampleIndex) {
  const summary = particle.rarities[rarity];
  const layout = evidence.rarityLayouts.get(rarity);
  const exactCount = layout ? layout.length : evidence.rarityCounts.get(rarity);
  const exactValue = evidence.rarityTotalValues.get(rarity);
  const observed = observedItemsForRarity(evidence, rarity);

  let count;
  let value;

  if (layout || Number.isFinite(exactCount)) {
    const slots = layout ? layout.map((item) => ({ ...item })) : observed.map((item) => ({ ...item }));
    const revealedByPosition = new Map(observed.map((item) => [positionKey(item), item]));
    for (const slot of slots) {
      const reveal = revealedByPosition.get(positionKey(slot));
      if (reveal && Number.isFinite(reveal.value)) slot.value = reveal.value;
    }

    count = Math.max(exactCount, slots.length);
    value = valueFromObservedSlots(slots, rarity, sampleIndex);
    for (let index = slots.length; index < count; index += 1) {
      value += deterministicCatalogItem(rarity, null, sampleIndex, index).price;
    }
  } else {
    const items = summary.items.map((item) => ({ ...item, used: false }));
    for (const observation of observed) {
      const match = items.find((item) => !item.used && item.width === observation.width && item.height === observation.height);
      if (match) {
        match.used = true;
        if (Number.isFinite(observation.value)) match.value = observation.value;
      } else {
        items.push({
          width: observation.width,
          height: observation.height,
          value: Number.isFinite(observation.value)
            ? observation.value
            : deterministicCatalogItem(rarity, shapeKey(observation), sampleIndex, items.length).price,
          used: true,
        });
      }
    }
    count = items.length;
    value = items.reduce((sum, item) => sum + item.value, 0);
  }

  if (Number.isFinite(exactValue)) value = exactValue;
  return { count, value };
}

function weightedMean(values, weights) {
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  return values.reduce((sum, value, index) => sum + value * weights[index], 0) / totalWeight;
}

function weightedQuantile(values, weights, quantile) {
  const ranked = values.map((value, index) => ({ value, weight: weights[index] }))
    .sort((left, right) => left.value - right.value);
  const target = weights.reduce((sum, weight) => sum + weight, 0) * quantile;
  let cursor = 0;
  for (const entry of ranked) {
    cursor += entry.weight;
    if (cursor >= target) return entry.value;
  }
  return ranked.at(-1).value;
}

function interval(values, weights) {
  if (values.every((value) => value === values[0])) {
    return { expected: values[0], low: values[0], high: values[0] };
  }
  const tail = (1 - VALUATION_INTERVAL_COVERAGE) / 2;
  return {
    expected: weightedMean(values, weights),
    low: weightedQuantile(values, weights, tail),
    high: weightedQuantile(values, weights, 1 - tail),
  };
}

function weightedKde(values, weights, pointCount = 81) {
  if (values.every((value) => value === values[0])) {
    return {
      kernel: "gaussian",
      bandwidth: 0,
      domain: [values[0], values[0]],
      mode: values[0],
      points: [{ value: values[0], density: 1 }],
      degenerate: true,
    };
  }

  const expected = weightedMean(values, weights);
  const variance = weightedMean(values.map((value) => (value - expected) ** 2), weights);
  const standardDeviation = Math.sqrt(Math.max(variance, 0));
  const firstQuartile = weightedQuantile(values, weights, 0.25);
  const thirdQuartile = weightedQuantile(values, weights, 0.75);
  const interquartileRange = thirdQuartile - firstQuartile;
  const robustScale = Math.min(
    standardDeviation || Infinity,
    interquartileRange > 0 ? interquartileRange / 1.34 : Infinity,
  );
  const scale = Number.isFinite(robustScale) ? robustScale : standardDeviation;
  const sampleSize = Math.max(2, effectiveSampleSize(weights));
  const tenth = weightedQuantile(values, weights, 0.1);
  const ninetieth = weightedQuantile(values, weights, 0.9);
  const centralSpan = Math.max(1, ninetieth - tenth);
  const bandwidth = Math.max(1, centralSpan / 42, 0.9 * scale * sampleSize ** -0.2);
  const lowerQuantile = weightedQuantile(values, weights, 0.01);
  const upperQuantile = weightedQuantile(values, weights, 0.99);
  const domainLow = Math.max(0, lowerQuantile - bandwidth * 2.5);
  const domainHigh = Math.max(domainLow + 1, upperQuantile + bandwidth * 2.5);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const normalizer = totalWeight * bandwidth * Math.sqrt(2 * Math.PI);
  const points = Array.from({ length: pointCount }, (_, index) => {
    const value = domainLow + (domainHigh - domainLow) * index / (pointCount - 1);
    const density = values.reduce((sum, sample, sampleIndex) => {
      const distance = (value - sample) / bandwidth;
      return sum + weights[sampleIndex] * Math.exp(-0.5 * distance ** 2);
    }, 0) / normalizer;
    return { value, density };
  });
  const mode = points.reduce((highest, point) => point.density > highest.density ? point : highest).value;

  return {
    kernel: "gaussian",
    bandwidth,
    domain: [domainLow, domainHigh],
    mode,
    points,
    degenerate: false,
  };
}

export function estimateWarehouseValue({
  height = null,
  heightRange = null,
  density = 0.64,
  facts = [],
  sampleCount = DEFAULT_PRIOR_SAMPLE_COUNT,
} = {}) {
  const particles = getPriorParticles({ height, heightRange, density, sampleCount });
  const evidence = normalizeFacts(facts);
  const weights = posteriorWeights(particles, evidence);
  const raritySamples = Object.fromEntries(RARITY_ORDER.map((rarity) => [rarity, []]));
  const totalSamples = [];

  particles.forEach((particle, sampleIndex) => {
    let total = 0;
    for (const rarity of RARITY_ORDER) {
      const sample = adjustedRaritySample(particle, rarity, evidence, sampleIndex);
      raritySamples[rarity].push(sample);
      total += sample.value;
    }
    totalSamples.push(total);
  });

  const occupiedValues = Number.isFinite(evidence.occupiedArea)
    ? particles.map(() => evidence.occupiedArea)
    : particles.map((particle) => particle.occupied);
  const area = interval(occupiedValues, weights);
  area.observed = Number.isFinite(evidence.occupiedArea);

  const rarities = RARITY_ORDER.map((rarity) => {
    const samples = raritySamples[rarity];
    const layout = evidence.rarityLayouts.get(rarity);
    return {
      rarity,
      count: {
        ...interval(samples.map((sample) => sample.count), weights),
        observed: Boolean(layout || evidence.rarityCounts.has(rarity)),
      },
      value: {
        ...interval(samples.map((sample) => sample.value), weights),
        observed: evidence.rarityTotalValues.has(rarity),
      },
    };
  });

  const knownValue = [...evidence.observedItems.values()]
    .filter((item) => Number.isFinite(item.value))
    .reduce((sum, item) => sum + item.value, 0);
  const total = interval(totalSamples, weights);
  total.distribution = weightedKde(totalSamples, weights);
  const heights = resolveHeights({ height, heightRange });

  return {
    area,
    rarities,
    total,
    knownValue,
    shapeAdjusted: evidence.rarityLayouts.size > 0
      || evidence.shapeAverageValues.size > 0
      || evidence.observedItems.size > 0,
    intervalCoverage: VALUATION_INTERVAL_COVERAGE,
    prior: {
      density,
      heights,
      sampleCount: particles.length,
    },
    diagnostics: {
      factCount: evidence.factCount,
      effectiveSampleSize: effectiveSampleSize(weights),
    },
  };
}
