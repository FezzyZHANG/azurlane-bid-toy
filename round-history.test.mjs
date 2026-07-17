import test from "node:test";
import assert from "node:assert/strict";
import { createRoundSnapshot, getRoundSnapshot } from "./modules/round-history.mjs";

test("轮次快照保留当轮估值、情报和棋盘状态", () => {
  const bids = [{ id: "you", name: "你", amount: 1_200_000 }];
  const outcome = { ended: false, highest: bids[0], ratio: 1.2 };
  const valuation = {
    total: { low: 2_000_000, expected: 3_000_000, high: 4_000_000 },
    area: { low: 40, expected: 50, high: 60 },
    rarities: [],
    knownValue: 90_000,
  };
  const revealed = new Map([["lot-1", "private"]]);
  const marked = new Map([["lot-2", { visibility: "public", round: 1, showRarity: false }]]);
  const intelLog = [{ round: 1, visibility: "public", title: "仓容", text: "50 格" }];

  const snapshot = createRoundSnapshot({
    round: 1,
    factor: 2,
    bids,
    outcome,
    personalEvent: "局部扫描",
    valuation,
    publicValuation: valuation,
    revealed,
    marked,
    intelLog,
  });

  bids[0].amount = 9_999_999;
  valuation.total.expected = 8_888_888;
  revealed.set("lot-3", "public");
  marked.get("lot-2").showRarity = true;
  intelLog[0].text = "已改变";

  assert.equal(snapshot.bids[0].amount, 1_200_000);
  assert.equal(snapshot.valuation.total.expected, 3_000_000);
  assert.deepEqual(snapshot.revealed, [["lot-1", "private"]]);
  assert.equal(snapshot.marked[0][1].showRarity, false);
  assert.equal(snapshot.intelLog[0].text, "50 格");
});

test("只能返回已经形成快照的轮次", () => {
  const history = [{ round: 1 }, { round: 2 }];
  assert.equal(getRoundSnapshot(history, 2), history[1]);
  assert.equal(getRoundSnapshot(history, 3), null);
  assert.equal(getRoundSnapshot(history, null), null);
});
