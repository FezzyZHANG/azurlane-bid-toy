const EVENT_TYPES = Object.freeze([
  "rarity-count",
  "rarity-total-value",
  "rarity-average-area",
  "rarity-layout",
  "shape-average-value",
  "random-full-reveal",
  "two-item-rarity-layout",
  "four-item-shape-layout",
  "warehouse-most-valuable",
  "warehouse-actual-area",
  "highest-unit-value",
]);

const REPEATABLE_TYPES = new Set(["random-full-reveal"]);

function formatValue(value) {
  return `${Math.round(value).toLocaleString("zh-CN")} 资金`;
}

function locationOf(item) {
  return `${String.fromCharCode(65 + item.x)}${item.y + 1}`;
}

function layoutFact(item) {
  return { x: item.x, y: item.y, width: item.width, height: item.height };
}

function revealedItemFact(item) {
  return {
    kind: "item-reveal",
    item: {
      ...layoutFact(item),
      catalogId: item.catalogId,
      rarity: item.rarity,
      value: item.value,
    },
  };
}

function presentRarities(board) {
  return [...new Set(board.items.map((item) => item.rarity))];
}

function presentShapes(board) {
  const unique = new Map();
  for (const item of board.items) unique.set(`${item.width}x${item.height}`, { width: item.width, height: item.height });
  return [...unique.values()];
}

function baseEvent(type, title, preview, result, effects = {}, facts = []) {
  const markings = effects.markings || (effects.markItemIds || []).map((itemId) => ({ itemId, showRarity: true }));
  return {
    type,
    title,
    preview,
    result,
    effects: {
      revealItemIds: effects.revealItemIds || [],
      markings,
      markItemIds: markings.map((marking) => marking.itemId),
    },
    facts,
    repeatable: REPEATABLE_TYPES.has(type),
  };
}

function buildEvent(type, board, rng, { revealedItemIds = [] } = {}) {
  const rarity = rng.pick(presentRarities(board));
  const rarityItems = board.items.filter((item) => item.rarity === rarity);

  if (type === "rarity-count") {
    return baseEvent(
      type,
      `${rarity}色货单清点`,
      `查明${rarity}色拍品的准确数量`,
      `仓库内共有 ${rarityItems.length} 件${rarity}色拍品。`,
      {},
      [{ kind: "rarity-count", rarity, count: rarityItems.length }],
    );
  }

  if (type === "rarity-total-value") {
    const total = rarityItems.reduce((sum, item) => sum + item.value, 0);
    return baseEvent(
      type,
      `${rarity}色分类账`,
      `查明${rarity}色拍品的总价`,
      `${rarity}色拍品总价为 ${formatValue(total)}。`,
      {},
      [{ kind: "rarity-total-value", rarity, value: total }],
    );
  }

  if (type === "rarity-average-area") {
    const average = rarityItems.reduce((sum, item) => sum + item.cells, 0) / rarityItems.length;
    const reportedAverage = Number(average.toFixed(2));
    return baseEvent(
      type,
      `${rarity}色仓容报告`,
      `查明${rarity}色拍品的平均面积`,
      `${rarity}色拍品平均占用 ${reportedAverage.toFixed(2)} 格。`,
      {},
      [{ kind: "rarity-average-area", rarity, averageArea: reportedAverage }],
    );
  }

  if (type === "rarity-layout") {
    const positions = rarityItems.map((item) => `${item.width}×${item.height}@${locationOf(item)}`).join("、");
    return baseEvent(
      type,
      `${rarity}色定位扫描`,
      `标注全部${rarity}色拍品的形状和左上角位置`,
      `${rarity}色拍品位置：${positions}。棋盘已添加${rarity}色轮廓。`,
      { markItemIds: rarityItems.map((item) => item.id) },
      [{ kind: "rarity-layout", rarity, items: rarityItems.map(layoutFact) }],
    );
  }

  if (type === "shape-average-value") {
    const shape = rng.pick(presentShapes(board));
    const shaped = board.items.filter((item) => item.width === shape.width && item.height === shape.height);
    const average = shaped.reduce((sum, item) => sum + item.value, 0) / shaped.length;
    const reportedAverage = Math.round(average);
    return baseEvent(
      type,
      `${shape.width}×${shape.height} 尺寸估值`,
      `查明所有 ${shape.width}×${shape.height} 拍品的平均价值`,
      `${shaped.length} 件 ${shape.width}×${shape.height} 拍品的平均价值为 ${formatValue(reportedAverage)}。`,
      {},
      [{
        kind: "shape-average-value",
        width: shape.width,
        height: shape.height,
        count: shaped.length,
        averageValue: reportedAverage,
      }],
    );
  }

  if (type === "random-full-reveal") {
    const alreadyRevealed = new Set(revealedItemIds);
    const hidden = board.items.filter((item) => !alreadyRevealed.has(item.id));
    const item = rng.pick(hidden.length ? hidden : board.items);
    return baseEvent(
      type,
      "随机完整展示",
      "随机完整展示一件拍品；该事件以后可能再次出现",
      `完整展示「${item.name}」：${item.rarity}色，${item.width}×${item.height}，价值 ${formatValue(item.value)}，位于 ${locationOf(item)}。`,
      { revealItemIds: [item.id] },
      [revealedItemFact(item)],
    );
  }

  if (type === "two-item-rarity-layout") {
    const items = rng.shuffle(board.items).slice(0, Math.min(2, board.items.length));
    const summary = items.map((item) => `${item.rarity}色 ${item.width}×${item.height}@${locationOf(item)}`).join("、");
    return baseEvent(
      type,
      "双目标属性扫描",
      "显示两个拍品的稀有度、形状和位置",
      `两个目标分别为：${summary}。棋盘已标注稀有度与形状。`,
      { markings: items.map((item) => ({ itemId: item.id, showRarity: true })) },
      [{
        kind: "item-attributes",
        items: items.map((item) => ({ ...layoutFact(item), rarity: item.rarity })),
      }],
    );
  }

  if (type === "four-item-shape-layout") {
    const items = rng.shuffle(board.items).slice(0, Math.min(4, board.items.length));
    const summary = items.map((item) => `${item.width}×${item.height}@${locationOf(item)}`).join("、");
    return baseEvent(
      type,
      "四目标轮廓扫描",
      "显示四个拍品的形状和位置，但不显示稀有度",
      `四个目标的形状与位置：${summary}。棋盘只标注轮廓，不显示稀有度。`,
      { markings: items.map((item) => ({ itemId: item.id, showRarity: false })) },
      [{ kind: "shape-layout", items: items.map(layoutFact) }],
    );
  }

  if (type === "warehouse-most-valuable") {
    const item = [...board.items].sort((left, right) => right.value - left.value)[0];
    return baseEvent(
      type,
      "顶级拍品追踪",
      "查明全仓库价格最高的拍品",
      `最贵拍品为「${item.name}」，${item.width}×${item.height}，价值 ${formatValue(item.value)}，位于 ${locationOf(item)}。`,
      { revealItemIds: [item.id] },
      [revealedItemFact(item), { kind: "maximum-item-value", value: item.value }],
    );
  }

  if (type === "warehouse-actual-area") {
    const total = board.width * board.height;
    const result = board.heightHidden
      ? `拍品实际占用 ${board.occupied} 格；仓库下边界仍未确认。`
      : `拍品实际占用 ${board.occupied} / ${total} 格，占仓库 ${Math.round(board.occupied / total * 100)}%。`;
    return baseEvent(
      type,
      "仓容实测",
      "查明全仓库拍品实际占用面积",
      result,
      {},
      [{ kind: "occupied-area", occupied: board.occupied }],
    );
  }

  const item = [...board.items].sort((left, right) => right.value / right.cells - left.value / left.cells)[0];
  const reportedUnitValue = Math.round(item.value / item.cells);
  return baseEvent(
    type,
    "单格价值峰值",
    "查明全仓库最高平均单格价格，但不展示对应拍品",
    `全仓库最高平均单格价格为 ${formatValue(reportedUnitValue)}/格；对应拍品仍保持隐藏。`,
    {},
    [{ kind: "maximum-unit-value", value: reportedUnitValue }],
  );
}

function eligibleTypes({ excludeTypes = [], triggeredTypes = [] } = {}) {
  const excluded = new Set(excludeTypes);
  const triggered = new Set(triggeredTypes);
  return EVENT_TYPES.filter((type) => (
    !excluded.has(type) && (REPEATABLE_TYPES.has(type) || !triggered.has(type))
  ));
}

export function createPublicEvent({
  board,
  rng,
  excludeTypes = [],
  triggeredTypes = [],
  revealedItemIds = [],
  reserveNonRepeat = 3,
}) {
  const types = eligibleTypes({ excludeTypes, triggeredTypes });
  const nonRepeatable = types.filter((type) => !REPEATABLE_TYPES.has(type));
  const type = nonRepeatable.length <= reserveNonRepeat && types.includes("random-full-reveal")
    ? "random-full-reveal"
    : rng.pick(types);
  return { ...buildEvent(type, board, rng, { revealedItemIds }), visibility: "public" };
}

export function createPersonalChoices({
  board,
  rng,
  excludeTypes = [],
  triggeredTypes = [],
  revealedItemIds = [],
  count = 3,
}) {
  const types = rng.shuffle(eligibleTypes({ excludeTypes, triggeredTypes })).slice(0, count);
  while (types.length < count) types.push("random-full-reveal");
  return types.map((type, index) => ({
    ...buildEvent(type, board, rng, { revealedItemIds }),
    id: `choice-${index}-${type}`,
    visibility: "private",
  }));
}

export const EVENT_TYPE_IDS = EVENT_TYPES;
export const REPEATABLE_EVENT_TYPE_IDS = Object.freeze([...REPEATABLE_TYPES]);
