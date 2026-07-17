import test from "node:test";
import assert from "node:assert/strict";
import { CATALOG, RNG, ROUND_FACTORS, chooseWarehouseHeight, estimateBidderValue, estimateWarehouseValue, evaluateRound, generateBoard } from "./engine.mjs";
import { BUNDLES, DATASET_STATS, ITEMS } from "./data/items.mjs";
import { EVENT_TYPE_IDS, REPEATABLE_EVENT_TYPE_IDS, createPersonalChoices, createPublicEvent } from "./modules/events.mjs";

test("同一局号生成完全相同的仓库", () => {
  const first = generateBoard({ seed: "TEST-001", height: 8 });
  const second = generateBoard({ seed: "TEST-001", height: 8 });
  assert.deepEqual(first, second);
});

test("所有拍品都在边界内且不重叠", () => {
  for (const height of [6, 8, 10, 12]) {
    const board = generateBoard({ seed: `BOUND-${height}`, height, density: 0.64 });
    const occupied = new Set();
    for (const item of board.items) {
      assert.ok(item.width <= 3 && item.height <= 3);
      assert.ok(item.x >= 0 && item.x + item.width <= 10);
      assert.ok(item.y >= 0 && item.y + item.height <= height);
      for (let y = item.y; y < item.y + item.height; y += 1) {
        for (let x = item.x; x < item.x + item.width; x += 1) {
          const key = `${x},${y}`;
          assert.equal(occupied.has(key), false, `发现重叠格 ${key}`);
          occupied.add(key);
        }
      }
    }
    assert.equal(occupied.size, board.occupied);
  }
});

test("每个图鉴条目使用视觉转录的精确价格", () => {
  for (const item of CATALOG) {
    assert.ok(Number.isInteger(item.price) && item.price > 0);
    assert.equal(item.cells, item.width * item.height);
  }
});

test("41 张组合素材拆分成 120 件可追溯拍品", () => {
  assert.equal(BUNDLES.length, 41);
  assert.equal(ITEMS.length, 120);
  assert.equal(DATASET_STATS.itemCount, 120);
  assert.equal(new Set(ITEMS.map((item) => item.id)).size, 120);
  for (const item of ITEMS) {
    assert.match(item.source, new RegExp(`^${item.rarity}-${item.width}x${item.height}(?:-p\\d)?\\.png$`));
    assert.ok(item.iconRect.x >= 0 && item.iconRect.y >= 0);
    assert.ok(item.iconRect.x + item.iconRect.width <= item.sourceImage.width);
    assert.ok(item.iconRect.y + item.iconRect.height <= item.sourceImage.height);
  }
});

test("提前落槌使用最高价相对次高价系数", () => {
  const bids = [
    { id: "a", amount: 200 },
    { id: "b", amount: 100 },
    { id: "c", amount: 90 },
    { id: "d", amount: 80 },
  ];
  assert.equal(evaluateRound(bids, ROUND_FACTORS[0]).ended, true);
  bids[0].amount = 199;
  assert.equal(evaluateRound(bids, ROUND_FACTORS[0]).ended, false);
  assert.equal(evaluateRound(bids, ROUND_FACTORS[4]).ended, true);
});

test("同价时遵循本局随机席位顺序", () => {
  const bids = [{ id: "a", amount: 100 }, { id: "b", amount: 100 }, { id: "c", amount: 80 }];
  assert.equal(evaluateRound(bids, 1, ["b", "a", "c"]).highest.id, "b");
});

test("仓库高度按局号稳定随机为 6—18，画布高度至少为 12", () => {
  const heights = new Set();
  for (let index = 0; index < 80; index += 1) {
    const seed = `HEIGHT-${index}`;
    const height = chooseWarehouseHeight(seed);
    heights.add(height);
    assert.ok(height >= 6 && height <= 18);
    assert.equal(chooseWarehouseHeight(seed), height);
    const board = generateBoard({ seed, height });
    assert.equal(board.displayHeight, Math.max(12, height));
    assert.equal(board.heightHidden, height < 12);
  }
  assert.ok(heights.size >= 10, "随机样本应覆盖多数可用高度");
});

test("事件模块覆盖全部情报类型并只产生有效物品引用", () => {
  const board = generateBoard({ seed: "EVENT-COVERAGE", height: 14, density: 0.64 });
  for (const type of EVENT_TYPE_IDS) {
    const event = createPublicEvent({
      board,
      rng: new RNG(`EVENT-${type}`),
      excludeTypes: EVENT_TYPE_IDS.filter((candidate) => candidate !== type),
    });
    assert.equal(event.type, type);
    assert.ok(event.title && event.preview && event.result);
    assert.ok(event.facts.length > 0, `${type} 应提供结构化估值事实`);
    for (const id of [...event.effects.revealItemIds, ...event.effects.markItemIds]) {
      assert.ok(board.items.some((item) => item.id === id), `${type} 引用了不存在的拍品 ${id}`);
    }
  }
});

test("个人事件每轮提供三个不同选项并避开当轮公共类型", () => {
  const board = generateBoard({ seed: "EVENT-CHOICES", height: 12, density: 0.64 });
  const publicEvent = createPublicEvent({ board, rng: new RNG("PUBLIC") });
  const choices = createPersonalChoices({ board, rng: new RNG("PRIVATE"), excludeTypes: [publicEvent.type] });
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices.map((choice) => choice.type)).size, 3);
  assert.equal(choices.some((choice) => choice.type === publicEvent.type), false);
  assert.equal(choices.every((choice) => choice.visibility === "private"), true);
});

test("零报价和降价报价可参与落槌计算", () => {
  const first = evaluateRound([
    { id: "a", amount: 0 }, { id: "b", amount: 100 }, { id: "c", amount: 80 }, { id: "d", amount: 0 },
  ], 2);
  assert.equal(first.ended, false);
  const lowered = evaluateRound([
    { id: "a", amount: 0 }, { id: "b", amount: 40 }, { id: "c", amount: 0 }, { id: "d", amount: 0 },
  ], 1.6);
  assert.equal(lowered.ended, true);
  assert.equal(lowered.highest.amount, 40);
});

function eventOfType(type, board, seed = type) {
  return createPublicEvent({
    board,
    rng: new RNG(seed),
    excludeTypes: EVENT_TYPE_IDS.filter((candidate) => candidate !== type),
  });
}

test("三种新增展示事件使用正确的信息粒度", () => {
  const board = generateBoard({ seed: "EVENT-DISPLAY", height: 14, density: 0.64 });
  const full = eventOfType("random-full-reveal", board);
  assert.equal(full.effects.revealItemIds.length, 1);
  assert.equal(full.effects.markings.length, 0);

  const pair = eventOfType("two-item-rarity-layout", board);
  assert.equal(pair.effects.markings.length, 2);
  assert.equal(pair.effects.markings.every((marking) => marking.showRarity), true);

  const four = eventOfType("four-item-shape-layout", board);
  assert.equal(four.effects.markings.length, 4);
  assert.equal(four.effects.markings.every((marking) => !marking.showRarity), true);
});

test("单格价值峰值只报告数值，不泄露或展示拍品", () => {
  const board = generateBoard({ seed: "UNIT-VALUE", height: 14, density: 0.64 });
  const event = eventOfType("highest-unit-value", board);
  assert.deepEqual(event.effects.revealItemIds, []);
  assert.deepEqual(event.effects.markItemIds, []);
  assert.equal(board.items.some((item) => event.result.includes(item.name)), false);
  assert.match(event.result, /仍保持隐藏/);
});

test("低于12格时仓容事件不反推出真实高度", () => {
  const board = generateBoard({ seed: "HIDDEN-HEIGHT", height: 8, density: 0.64 });
  const event = eventOfType("warehouse-actual-area", board);
  assert.equal(event.result.includes(`/${board.width * board.height}`), false);
  assert.equal(event.result.includes("%"), false);
  assert.match(event.result, /下边界仍未确认/);
});

test("同一玩家的非随机展示事件不重复，随机完整展示允许重复", () => {
  const board = generateBoard({ seed: "NO-REPEAT", height: 14, density: 0.64 });
  const triggered = new Set();
  const seenNonRepeatable = new Set();
  const revealed = new Set();
  const repeatable = new Set(REPEATABLE_EVENT_TYPE_IDS);
  const rng = new RNG("NO-REPEAT-EVENTS");

  for (let round = 1; round <= 5; round += 1) {
    const publicEvent = createPublicEvent({
      board,
      rng,
      triggeredTypes: [...triggered],
      revealedItemIds: [...revealed],
      reserveNonRepeat: 3,
    });
    if (!repeatable.has(publicEvent.type)) {
      assert.equal(seenNonRepeatable.has(publicEvent.type), false);
      seenNonRepeatable.add(publicEvent.type);
      triggered.add(publicEvent.type);
    }
    publicEvent.effects.revealItemIds.forEach((id) => revealed.add(id));

    const choices = createPersonalChoices({
      board,
      rng,
      triggeredTypes: [...triggered],
      revealedItemIds: [...revealed],
    });
    assert.equal(choices.length, 3);
    const selected = choices[0];
    if (!repeatable.has(selected.type)) {
      assert.equal(seenNonRepeatable.has(selected.type), false);
      seenNonRepeatable.add(selected.type);
      triggered.add(selected.type);
    }
    selected.effects.revealItemIds.forEach((id) => revealed.add(id));
  }

  const repeated = createPublicEvent({
    board,
    rng,
    excludeTypes: EVENT_TYPE_IDS.filter((type) => type !== "random-full-reveal"),
    triggeredTypes: ["random-full-reveal"],
    revealedItemIds: [...revealed],
  });
  assert.equal(repeated.type, "random-full-reveal");
});

test("估值先验只使用可见仓高范围且结果可复现", () => {
  const first = estimateWarehouseValue({ heightRange: [6, 11], sampleCount: 192 });
  const second = estimateWarehouseValue({ heightRange: [6, 11], sampleCount: 192 });
  assert.deepEqual(first, second);
  assert.deepEqual(first.prior.heights, [6, 7, 8, 9, 10, 11]);
  assert.ok(first.area.low >= 38 && first.area.high <= 72);
  assert.ok(first.total.low < first.total.expected && first.total.expected < first.total.high);
  const distribution = first.total.distribution;
  assert.equal(distribution.kernel, "gaussian");
  assert.equal(distribution.points.length, 81);
  assert.ok(distribution.bandwidth > 0);
  assert.ok(distribution.points.every((point) => point.density >= 0));
  const integratedDensity = distribution.points.slice(1).reduce((area, point, index) => {
    const previous = distribution.points[index];
    return area + (point.value - previous.value) * (point.density + previous.density) / 2;
  }, 0);
  assert.ok(integratedDensity > 0.97 && integratedDensity < 1.01);
});

test("精确面积、稀有度数量和分类账会锁定对应估值", () => {
  const estimate = estimateWarehouseValue({
    height: 8,
    sampleCount: 192,
    facts: [
      { kind: "occupied-area", occupied: 52 },
      { kind: "rarity-count", rarity: "金", count: 3 },
      { kind: "rarity-total-value", rarity: "金", value: 456_789 },
    ],
  });
  const gold = estimate.rarities.find((entry) => entry.rarity === "金");
  assert.deepEqual([estimate.area.low, estimate.area.expected, estimate.area.high], [52, 52, 52]);
  assert.deepEqual([gold.count.low, gold.count.expected, gold.count.high], [3, 3, 3]);
  assert.deepEqual([gold.value.low, gold.value.expected, gold.value.high], [456_789, 456_789, 456_789]);
});

test("完整展示按精确价格进入已知价值和估值下界", () => {
  const revealedValue = 2_999_999;
  const estimate = estimateWarehouseValue({
    height: 8,
    sampleCount: 192,
    facts: [{
      kind: "item-reveal",
      item: { x: 1, y: 2, width: 3, height: 2, rarity: "彩", value: revealedValue, catalogId: "彩-3x2-01" },
    }],
  });
  const rainbow = estimate.rarities.find((entry) => entry.rarity === "彩");
  assert.equal(estimate.knownValue, revealedValue);
  assert.ok(rainbow.value.low >= revealedValue);
  assert.ok(estimate.total.low >= revealedValue);
});

test("稀有度轮廓使用形状条件价格修正预期价值", () => {
  const layout = (width, height) => [{
    kind: "rarity-layout",
    rarity: "金",
    items: [
      { x: 0, y: 0, width, height },
      { x: 3, y: 0, width, height },
    ],
  }];
  const small = estimateWarehouseValue({ height: 8, sampleCount: 192, facts: layout(1, 1) });
  const large = estimateWarehouseValue({ height: 8, sampleCount: 192, facts: layout(3, 2) });
  const smallGold = small.rarities.find((entry) => entry.rarity === "金");
  const largeGold = large.rarities.find((entry) => entry.rarity === "金");
  assert.equal(smallGold.count.expected, 2);
  assert.equal(largeGold.count.expected, 2);
  assert.ok(largeGold.value.expected > smallGold.value.expected);
  assert.equal(large.shapeAdjusted, true);
});

test("仓库完全公开后估值收敛到精确面积、分类价值和总价", () => {
  const facts = [
    { kind: "item-reveal", item: { x: 0, y: 0, width: 1, height: 1, rarity: "白", value: 9_053 } },
    { kind: "item-reveal", item: { x: 1, y: 0, width: 2, height: 2, rarity: "金", value: 225_664 } },
    { kind: "inventory-complete" },
  ];
  const estimate = estimateWarehouseValue({ height: 8, sampleCount: 96, facts });
  const gold = estimate.rarities.find((entry) => entry.rarity === "金");
  assert.deepEqual([estimate.area.low, estimate.area.expected, estimate.area.high], [5, 5, 5]);
  assert.deepEqual([estimate.total.low, estimate.total.expected, estimate.total.high], [234_717, 234_717, 234_717]);
  assert.equal(estimate.total.distribution.degenerate, true);
  assert.deepEqual(estimate.total.distribution.points, [{ value: 234_717, density: 1 }]);
  assert.deepEqual([gold.count.low, gold.count.expected, gold.count.high], [1, 1, 1]);
  assert.deepEqual([gold.value.low, gold.value.expected, gold.value.high], [225_664, 225_664, 225_664]);
});

test("AI 估值只围绕公共后验采样且技能越高误差越小", () => {
  const posterior = { expected: 4_000_000, low: 2_000_000, high: 7_000_000 };
  const lessSkilled = estimateBidderValue(posterior, 0.6, 1);
  const moreSkilled = estimateBidderValue(posterior, 0.9, 1);
  assert.ok(moreSkilled.uncertainty < lessSkilled.uncertainty);
  assert.ok(moreSkilled.value > posterior.expected);
  assert.equal(estimateBidderValue(posterior, 0.9, 0).value, posterior.expected);
});
