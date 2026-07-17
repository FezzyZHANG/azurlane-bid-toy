import {
  CATALOG,
  MIN_DISPLAY_HEIGHT,
  MIN_WAREHOUSE_HEIGHT,
  RARITIES,
  RNG,
  ROUND_FACTORS,
  chooseWarehouseHeight,
  estimateBidderValue,
  estimateWarehouseValue,
  evaluateRound,
  formatCredits,
  generateBoard,
} from "./engine.mjs";
import { createPersonalChoices, createPublicEvent } from "./modules/events.mjs";
import { createRoundSnapshot, getRoundSnapshot } from "./modules/round-history.mjs";

const BUDGET = 15_000_000;
const players = [
  { id: "you", name: "你", short: "YOU", aggression: 1, skill: 1, malice: 0 },
  { id: "enterprise", name: "企业号", short: "CV-6", aggression: 0.88, skill: 0.82, malice: 0.03 },
  { id: "akagi", name: "赤城", short: "AKG", aggression: 1.03, skill: 0.74, malice: 0.14 },
  { id: "eugen", name: "欧根", short: "PG", aggression: 0.95, skill: 0.91, malice: 0.07 },
];

const elements = Object.fromEntries([
  "seed-input", "height-output", "new-game-button", "round-track", "board", "column-coordinates", "row-coordinates",
  "board-summary", "round-label", "factor-label", "budget-label", "intel-stream", "personal-choices", "choice-prompt",
  "known-lots-label", "range-low", "range-high", "range-confidence", "known-value", "area-estimate", "total-estimate",
  "rarity-estimates", "valuation-model-label", "valuation-kde", "kde-bandwidth-label", "kde-expected-label", "kde-mode-label",
  "valuation-dock", "valuation-resize-handle", "bidders", "bid-console",
  "bid-input", "quick-bids", "minimum-bid-label", "submit-bid-button", "next-round-button", "bid-hint", "result-card",
  "history-empty", "history-table-wrap", "history-body", "atlas-dialog", "rules-dialog", "atlas-button", "atlas-count",
  "rules-button", "rarity-ranges", "atlas-grid", "review-context", "review-context-label", "exit-review-button",
  "round-status-label", "intel-view-label", "bidder-view-label",
].map((id) => [id, document.getElementById(id)]));

let state;

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

function formatEstimatedCount(metric) {
  if (metric.low === metric.high) return `${Math.round(metric.expected)} 件`;
  return `${metric.expected.toFixed(1)} 件 · ${Math.round(metric.low)}—${Math.round(metric.high)}`;
}

function formatEstimatedArea(metric) {
  if (metric.low === metric.high) return `${Math.round(metric.expected)} 格（已确认）`;
  return `${metric.expected.toFixed(1)} 格 · ${Math.round(metric.low)}—${Math.round(metric.high)}`;
}

const compactCreditFormatter = new Intl.NumberFormat("zh-CN", {
  notation: "compact",
  maximumFractionDigits: 1,
});

function formatCompactCredits(value) {
  return compactCreditFormatter.format(Math.round(value));
}

function renderKdeChart(valuation) {
  const svg = elements["valuation-kde"];
  const distribution = valuation.total.distribution;
  const width = 760;
  const height = 190;
  const plot = { left: 38, right: 18, top: 18, bottom: 30 };
  const baseline = height - plot.bottom;
  const plotWidth = width - plot.left - plot.right;
  const plotHeight = baseline - plot.top;

  elements["kde-expected-label"].textContent = formatCredits(valuation.total.expected);
  elements["kde-mode-label"].textContent = formatCredits(distribution.mode);
  svg.setAttribute("aria-label", `总价后验概率密度；预期 ${formatCredits(valuation.total.expected)}，峰值 ${formatCredits(distribution.mode)}`);

  if (distribution.degenerate) {
    const center = plot.left + plotWidth / 2;
    elements["kde-bandwidth-label"].textContent = "全部拍品已确认 · 无需平滑";
    svg.innerHTML = `
      <line class="kde-axis" x1="${plot.left}" y1="${baseline}" x2="${width - plot.right}" y2="${baseline}"></line>
      <line class="kde-degenerate" x1="${center}" y1="${plot.top}" x2="${center}" y2="${baseline}"></line>
      <text class="kde-marker-label" x="${center}" y="${plot.top + 10}" text-anchor="middle">精确总价</text>
      <text class="kde-tick-label" x="${center}" y="${height - 8}" text-anchor="middle">${formatCompactCredits(distribution.mode)}</text>`;
    return;
  }

  elements["kde-bandwidth-label"].textContent = `带宽 ${formatCredits(distribution.bandwidth)}`;
  const [domainLow, domainHigh] = distribution.domain;
  const domainSpan = Math.max(1, domainHigh - domainLow);
  const maximumDensity = Math.max(...distribution.points.map((point) => point.density), Number.EPSILON);
  const x = (value) => plot.left + clamp((value - domainLow) / domainSpan, 0, 1) * plotWidth;
  const y = (density) => baseline - density / maximumDensity * plotHeight;
  const curvePath = distribution.points.map((point, index) => `${index ? "L" : "M"}${x(point.value).toFixed(2)},${y(point.density).toFixed(2)}`).join(" ");
  const areaPath = `M${x(distribution.points[0].value).toFixed(2)},${baseline} ${curvePath.replace(/^M/, "L")} L${x(distribution.points.at(-1).value).toFixed(2)},${baseline} Z`;
  const intervalX = x(valuation.total.low);
  const intervalWidth = Math.max(1, x(valuation.total.high) - intervalX);
  const expectedX = x(valuation.total.expected);
  const modeX = x(distribution.mode);
  const ticks = Array.from({ length: 5 }, (_, index) => domainLow + domainSpan * index / 4);
  const grid = ticks.map((value, index) => {
    const tickX = x(value);
    const anchor = index === 0 ? "start" : index === ticks.length - 1 ? "end" : "middle";
    return `<line class="kde-grid" x1="${tickX}" y1="${plot.top}" x2="${tickX}" y2="${baseline}"></line><text class="kde-tick-label" x="${tickX}" y="${height - 8}" text-anchor="${anchor}">${formatCompactCredits(value)}</text>`;
  }).join("");

  svg.innerHTML = `
    <defs><linearGradient id="kde-area-gradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--cyan)" stop-opacity=".34"></stop><stop offset="100%" stop-color="var(--cyan)" stop-opacity=".02"></stop></linearGradient></defs>
    ${grid}
    <rect class="kde-interval-band" x="${intervalX}" y="${plot.top}" width="${intervalWidth}" height="${plotHeight}"></rect>
    <path class="kde-density-area" d="${areaPath}"></path>
    <path class="kde-density-line" d="${curvePath}"></path>
    <line class="kde-expected-line" x1="${expectedX}" y1="${plot.top}" x2="${expectedX}" y2="${baseline}"></line>
    <line class="kde-mode-line" x1="${modeX}" y1="${plot.top}" x2="${modeX}" y2="${baseline}"></line>
    <text class="kde-marker-label" x="${expectedX + (expectedX <= modeX ? -5 : 5)}" y="${plot.top + 9}" text-anchor="${expectedX <= modeX ? "end" : "start"}">预期</text>
    <text class="kde-marker-label" x="${modeX + (modeX < expectedX ? -5 : 5)}" y="${plot.top + 22}" text-anchor="${modeX < expectedX ? "end" : "start"}">峰值</text>
    <line class="kde-axis" x1="${plot.left}" y1="${baseline}" x2="${width - plot.right}" y2="${baseline}"></line>`;
}

function setupValuationDockResize() {
  const dock = elements["valuation-dock"];
  const handle = elements["valuation-resize-handle"];
  const minimum = 260;
  const maximum = () => Math.min(640, Math.max(360, Math.round(window.innerHeight * 0.74)));
  let pointerId = null;
  let startY = 0;
  let startHeight = 0;

  const setHeight = (height) => {
    const max = maximum();
    const next = Math.round(clamp(height, minimum, max));
    document.documentElement.style.setProperty("--valuation-dock-height", `${next}px`);
    handle.setAttribute("aria-valuemin", String(minimum));
    handle.setAttribute("aria-valuemax", String(max));
    handle.setAttribute("aria-valuenow", String(next));
  };

  handle.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    pointerId = event.pointerId;
    startY = event.clientY;
    startHeight = dock.getBoundingClientRect().height;
    handle.setPointerCapture(pointerId);
    dock.classList.add("is-resizing");
    event.preventDefault();
  });
  handle.addEventListener("pointermove", (event) => {
    if (event.pointerId !== pointerId) return;
    setHeight(startHeight + startY - event.clientY);
  });
  const finishResize = (event) => {
    if (event.pointerId !== pointerId) return;
    if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
    pointerId = null;
    dock.classList.remove("is-resizing");
  };
  handle.addEventListener("pointerup", finishResize);
  handle.addEventListener("pointercancel", finishResize);
  handle.addEventListener("keydown", (event) => {
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    const current = dock.getBoundingClientRect().height;
    if (event.key === "Home") setHeight(minimum);
    if (event.key === "End") setHeight(maximum());
    if (event.key === "ArrowUp") setHeight(current + 24);
    if (event.key === "ArrowDown") setHeight(current - 24);
    event.preventDefault();
  });
  setHeight(dock.getBoundingClientRect().height || 320);
}

function estimateFromFacts(facts) {
  const { board } = state;
  return estimateWarehouseValue({
    height: board.heightHidden ? null : board.height,
    heightRange: board.heightHidden ? [MIN_WAREHOUSE_HEIGHT, MIN_DISPLAY_HEIGHT - 1] : null,
    density: board.density,
    facts,
  });
}

function refreshValuation() {
  state.publicValuation = estimateFromFacts(state.publicIntelFacts);
  state.valuation = estimateFromFacts(state.intelFacts);
}

function getRoundView() {
  const snapshot = getRoundSnapshot(state.history, state.viewingRound);
  return snapshot
    ? {
        snapshot,
        valuation: snapshot.valuation,
        revealed: new Map(snapshot.revealed),
        marked: new Map(snapshot.marked),
        intelLog: snapshot.intelLog,
      }
    : {
        snapshot: null,
        valuation: state.valuation,
        revealed: state.revealed,
        marked: state.marked,
        intelLog: state.intelLog,
      };
}

function viewRound(round) {
  const snapshot = getRoundSnapshot(state.history, round);
  if (snapshot) state.viewingRound = state.viewingRound === round ? null : round;
  else if (round === state.round) state.viewingRound = null;
  render();
}

function iconBackgroundStyle(item) {
  return `background-image:url('./assets/icons/${item.id}.webp');background-size:cover`;
}

function reveal(item, source) {
  if (!item) return;
  const existing = state.revealed.get(item.id);
  if (!existing || source === "public") state.revealed.set(item.id, source);
}

function applyEventEffects(event) {
  for (const id of event.effects.revealItemIds) {
    reveal(state.board.items.find((item) => item.id === id), event.visibility);
  }
  for (const marking of event.effects.markings) {
    const existing = state.marked.get(marking.itemId);
    if (!existing || event.visibility === "public" || (marking.showRarity && !existing.showRarity)) {
      state.marked.set(marking.itemId, {
        visibility: existing?.visibility === "public" ? "public" : event.visibility,
        round: state.round,
        showRarity: Boolean(marking.showRarity || existing?.showRarity),
      });
    }
  }
}

function markTriggered(event) {
  if (!event.repeatable) state.triggeredEventTypes.add(event.type);
}

function recordIntel(event) {
  state.intelLog.push({
    round: state.round,
    visibility: event.visibility,
    title: event.title,
    text: event.result,
    type: event.type,
  });
  state.intelFacts.push(...event.facts);
  if (event.visibility === "public") state.publicIntelFacts.push(...event.facts);
}

function startRoundIntel() {
  state.phase = "choosing";
  state.selectedPersonal = null;
  const publicEvent = createPublicEvent({
    board: state.board,
    rng: state.rng,
    triggeredTypes: [...state.triggeredEventTypes],
    revealedItemIds: [...state.revealed.keys()],
    reserveNonRepeat: 3,
  });
  state.publicEvent = publicEvent;
  markTriggered(publicEvent);
  applyEventEffects(publicEvent);
  recordIntel(publicEvent);
  state.personalChoices = createPersonalChoices({
    board: state.board,
    rng: state.rng,
    triggeredTypes: [...state.triggeredEventTypes],
    revealedItemIds: [...state.revealed.keys()],
  });
  refreshValuation();
}

function choosePersonalEvent(index) {
  if (state.phase !== "choosing") return;
  const event = state.personalChoices[index];
  if (!event) return;
  state.selectedPersonal = event;
  markTriggered(event);
  applyEventEffects(event);
  recordIntel(event);
  refreshValuation();
  state.phase = "bidding";
  render();
}

function newGame() {
  const seed = elements["seed-input"].value.trim() || `AL-${Date.now().toString().slice(-5)}`;
  const height = chooseWarehouseHeight(seed);
  const board = generateBoard({ seed, height, density: 0.64 });
  const rng = new RNG(`${seed}-auction`);
  state = {
    seed,
    board,
    rng,
    round: 1,
    phase: "choosing",
    revealed: new Map(),
    marked: new Map(),
    intelLog: [],
    intelFacts: [],
    publicIntelFacts: [],
    history: [],
    triggeredEventTypes: new Set(),
    previousBids: Object.fromEntries(players.map((player) => [player.id, 0])),
    tiePriority: rng.shuffle(players.map((player) => player.id)),
    valuation: null,
    publicValuation: null,
    publicEvent: null,
    personalChoices: [],
    selectedPersonal: null,
    winner: null,
    viewingRound: null,
  };
  startRoundIntel();
  render();
}

function aiBid(player) {
  const publicEstimate = state.publicValuation.total;
  const estimate = estimateBidderValue(publicEstimate, player.skill, state.rng.between(-1, 1)).value;
  const willingness = 0.73 + state.round * 0.035;
  const target = Math.round(estimate * willingness * player.aggression * state.rng.between(0.96, 1.04));
  if (state.round < 5 && state.rng.next() < player.malice) {
    return state.rng.next() < 0.35 ? 0 : Math.round(target * state.rng.between(0.04, 0.25));
  }
  return clamp(target, 0, BUDGET);
}

function submitBid() {
  if (state.phase !== "bidding") return;
  const amount = Number(elements["bid-input"].value);
  if (!Number.isInteger(amount) || amount < 0 || amount > BUDGET) {
    elements["bid-input"].setCustomValidity(`请输入 0—${BUDGET.toLocaleString("zh-CN")} 之间的整数报价`);
    elements["bid-input"].reportValidity();
    return;
  }
  elements["bid-input"].setCustomValidity("");
  const bids = players.map((player) => ({
    id: player.id,
    name: player.name,
    amount: player.id === "you" ? amount : aiBid(player),
  }));
  bids.forEach((bid) => { state.previousBids[bid.id] = bid.amount; });
  const factor = ROUND_FACTORS[state.round - 1];
  const outcome = evaluateRound(bids, factor, state.tiePriority);
  state.history.push(createRoundSnapshot({
    round: state.round,
    factor,
    bids,
    outcome,
    personalEvent: state.selectedPersonal?.title,
    valuation: state.valuation,
    publicValuation: state.publicValuation,
    revealed: state.revealed,
    marked: state.marked,
    intelLog: state.intelLog,
  }));
  if (outcome.ended || state.round === 5) finishGame(outcome);
  else state.phase = "results";
  render();
}

function finishGame(outcome) {
  state.phase = "ended";
  state.winner = outcome.highest;
  state.board.items.forEach((item) => reveal(item, "public"));
  const revealedFacts = state.board.items.map((item) => ({
    kind: "item-reveal",
    item: {
      x: item.x,
      y: item.y,
      width: item.width,
      height: item.height,
      catalogId: item.catalogId,
      rarity: item.rarity,
      value: item.value,
    },
  }));
  const completionFact = { kind: "inventory-complete" };
  state.intelFacts.push(...revealedFacts, completionFact);
  state.publicIntelFacts.push(...revealedFacts, completionFact);
  refreshValuation();
}

function nextRound() {
  if (state.phase !== "results") return;
  state.viewingRound = null;
  state.round += 1;
  startRoundIntel();
  render();
}

function renderRoundTrack() {
  elements["round-track"].innerHTML = ROUND_FACTORS.map((factor, index) => {
    const round = index + 1;
    const snapshot = getRoundSnapshot(state.history, round);
    const isSelected = state.viewingRound === round || (state.viewingRound === null && round === state.round);
    const canReturnToLive = state.viewingRound !== null && round === state.round;
    const disabled = !snapshot && !canReturnToLive;
    const className = [isSelected ? "active" : "", snapshot ? "done" : "", state.viewingRound === round ? "reviewing" : ""].filter(Boolean).join(" ");
    const label = snapshot
      ? `查看第 ${round} 轮结束时的情报与估值`
      : round === state.round ? "返回当前轮次" : `第 ${round} 轮尚未开始`;
    return `<button type="button" class="round-step ${className}" data-round="${round}" ${disabled ? "disabled" : ""} aria-label="${label}" aria-pressed="${state.viewingRound === round}"><div><small>ROUND ${String(round).padStart(2, "0")}</small><strong>第 ${round} 轮</strong></div><span class="factor">× ${factor.toFixed(1)}</span></button>`;
  }).join("");
  elements["round-track"].querySelectorAll("button:not(:disabled)").forEach((button) => button.addEventListener("click", () => viewRound(Number(button.dataset.round))));
}

function boardPositionStyle(item) {
  const { board } = state;
  return `left:${item.x / board.width * 100}%;top:${item.y / board.displayHeight * 100}%;width:${item.width / board.width * 100}%;height:${item.height / board.displayHeight * 100}%`;
}

function renderBoard(view) {
  const { board } = state;
  const { revealed, marked, snapshot } = view;
  elements.board.style.setProperty("--board-ratio", `${board.width} / ${board.displayHeight}`);
  const cells = [];
  for (let y = 0; y < board.displayHeight; y += 1) {
    for (let x = 0; x < board.width; x += 1) {
      cells.push(`<span class="cell" style="left:${x / board.width * 100}%;top:${y / board.displayHeight * 100}%;width:${100 / board.width}%;height:${100 / board.displayHeight}%"></span>`);
    }
  }
  const markers = board.items.filter((item) => marked.has(item.id) && !revealed.has(item.id)).map((item) => {
    const mark = marked.get(item.id);
    const markerColor = mark.showRarity ? RARITIES[item.rarity].color : "#75d8ff";
    const markerLabel = mark.showRarity ? `${item.rarity} · ${item.width}×${item.height}` : `${item.width}×${item.height}`;
    const markerTitle = mark.showRarity ? `${item.rarity}色 ${item.width}×${item.height} 位置情报` : `${item.width}×${item.height} 形状与位置情报`;
    return `<div class="lot-marker ${mark.visibility === "private" ? "private-marker" : "public-marker"} ${mark.showRarity ? "" : "unknown-rarity-marker"}" style="${boardPositionStyle(item)};--rarity-color:${markerColor}" title="${markerTitle}"><span>${markerLabel}</span></div>`;
  });
  const revealedLots = board.items.filter((item) => revealed.has(item.id)).map((item) => {
    const source = revealed.get(item.id);
    const style = `${boardPositionStyle(item)};--rarity-color:${RARITIES[item.rarity].color}`;
    const showName = item.width >= 2 || item.height >= 2;
    return `<div class="lot ${source === "private" ? "private-reveal" : ""} ${showName ? "show-name" : ""}" style="${style}" title="${item.name} / ${item.rarity}色 ${item.width}×${item.height} / ${formatCredits(item.value)}"><span class="lot-icon" role="img" aria-label="${item.name}图标" style="${iconBackgroundStyle(item)}"></span><span class="lot-name">${item.name}</span><span class="lot-badge">${item.rarity} · ${item.value.toLocaleString("zh-CN")}</span></div>`;
  });
  elements.board.innerHTML = [...cells, ...markers, ...revealedLots].join("");
  elements["column-coordinates"].innerHTML = Array.from({ length: board.width }, (_, index) => `<span>${String.fromCharCode(65 + index)}</span>`).join("");
  elements["row-coordinates"].innerHTML = Array.from({ length: board.displayHeight }, (_, index) => `<span>${String(index + 1).padStart(2, "0")}</span>`).join("");
  const heightLabel = board.heightHidden ? `${board.width}×?` : `${board.width}×${board.height}`;
  const canvasNote = board.heightHidden ? "仓深未知 · 仅示 10×12 探索区" : "全仓高度已确认";
  const visibleMarked = board.items.filter((item) => marked.has(item.id) && !revealed.has(item.id)).length;
  const snapshotLabel = snapshot ? `第 ${snapshot.round} 轮快照 / ` : "";
  elements["board-summary"].textContent = `${snapshotLabel}仓库 ${heightLabel} / ${canvasNote} / 已识别 ${revealed.size} 件 / 已标记 ${visibleMarked} 件`;
  elements["height-output"].textContent = board.heightHidden ? "未知" : `${board.height} 格`;
}

function renderIntel(view) {
  const { snapshot, valuation, revealed, intelLog } = view;
  const log = [...intelLog].reverse();
  elements["intel-stream"].innerHTML = log.map((entry) => `<article class="intel-card ${entry.visibility === "public" ? "public-card" : "private-card"}"><span class="intel-icon">${entry.visibility === "public" ? "公" : "密"}</span><div><small>第 ${entry.round} 轮 · ${entry.visibility === "public" ? "公共事件" : "个人事件"}</small><strong>${entry.title}</strong><p>${entry.text}</p></div></article>`).join("");

  const choosing = !snapshot && state.phase === "choosing";
  elements["choice-prompt"].classList.toggle("hidden", !choosing);
  elements["personal-choices"].classList.toggle("hidden", !choosing);
  elements["personal-choices"].innerHTML = choosing ? state.personalChoices.map((choice, index) => `<button class="intel-choice" data-choice="${index}"><small>OPTION ${index + 1}</small><strong>${choice.title}</strong><span>${choice.preview}</span></button>`).join("") : "";
  elements["personal-choices"].querySelectorAll("button").forEach((button) => button.addEventListener("click", () => choosePersonalEvent(Number(button.dataset.choice))));

  elements["range-low"].textContent = formatCredits(valuation.total.low);
  elements["range-high"].textContent = formatCredits(valuation.total.high);
  elements["total-estimate"].textContent = formatCredits(valuation.total.expected);
  elements["area-estimate"].textContent = formatEstimatedArea(valuation.area);
  const relativeSpan = (valuation.total.high - valuation.total.low) / Math.max(valuation.total.expected, 1);
  const precision = clamp(100 - relativeSpan * 42, 18, 98);
  elements["range-confidence"].style.width = `${precision}%`;
  elements["valuation-model-label"].textContent = `${Math.round(valuation.intervalCoverage * 100)}% 推断区间 · ${valuation.prior.sampleCount} 个先验样本${valuation.shapeAdjusted ? " · 已按形状修正" : ""}`;
  renderKdeChart(valuation);
  elements["known-lots-label"].textContent = `已识别 ${revealed.size} / ${state.board.items.length} 件`;
  elements["known-value"].textContent = formatCredits(valuation.knownValue);
  elements["rarity-estimates"].innerHTML = valuation.rarities.map((entry) => {
    const color = RARITIES[entry.rarity].color;
    const valueRange = entry.value.low === entry.value.high
      ? "价值已确认"
      : `${formatCompactCredits(entry.value.low)}—${formatCompactCredits(entry.value.high)}`;
    return `<article class="rarity-estimate" style="--rarity-color:${color}"><strong>${entry.rarity}色</strong><span>${formatEstimatedCount(entry.count)}</span><b>${formatCredits(entry.value.expected)}</b><small>${valueRange}</small></article>`;
  }).join("");

  elements["review-context"].classList.toggle("hidden", !snapshot);
  elements["review-context-label"].textContent = snapshot ? `第 ${snapshot.round} 轮报价时估值` : "";
  elements["intel-view-label"].textContent = snapshot ? `截至第 ${snapshot.round} 轮 · 最新在前` : "最新在前 · 滚动可查";
}

function renderBidders(view) {
  const last = view.snapshot ?? state.history.at(-1);
  elements.bidders.innerHTML = players.map((player) => {
    const latest = last?.bids.find((entry) => entry.id === player.id);
    const bidText = latest ? formatCredits(latest.amount) : "WAITING";
    return `<article class="bidder ${player.id === "you" ? "you" : ""}"><span class="bidder-avatar">${player.short}</span><strong>${player.name}</strong><small>${bidText}</small></article>`;
  }).join("");
  elements["bidder-view-label"].textContent = view.snapshot ? `第 ${view.snapshot.round} 轮公开报价` : "上一轮公开报价";
}

function quickBidOptions() {
  const expectedValue = Math.round(state.valuation.total.expected);
  const previousTop = Math.max(...Object.values(state.previousBids));
  const factor = ROUND_FACTORS[state.round - 1];
  return [
    { label: "恶意报价", value: 0 },
    { label: "均衡估值", value: Math.round(expectedValue * 0.84) },
    { label: "压制线", value: Math.round((previousTop || expectedValue * 0.72) * factor * 1.03) },
  ].map((option) => ({ ...option, value: clamp(option.value, 0, BUDGET) }));
}

function renderBidConsole(view) {
  if (view.snapshot) {
    elements["minimum-bid-label"].textContent = "复盘模式";
    elements["bid-input"].disabled = true;
    elements["quick-bids"].classList.add("hidden");
    elements["submit-bid-button"].classList.add("hidden");
    elements["next-round-button"].classList.add("hidden");
    elements["bid-hint"].textContent = `正在复盘第 ${view.snapshot.round} 轮；返回最新状态后可继续竞拍。`;
    return;
  }
  elements["minimum-bid-label"].textContent = "允许 0 / 可低于上一轮";
  const options = quickBidOptions();
  elements["quick-bids"].innerHTML = options.map((option) => `<button class="quick-bid" data-bid="${option.value}">${option.label}<strong>${formatCredits(option.value)}</strong></button>`).join("");
  elements["quick-bids"].querySelectorAll("button").forEach((button) => button.addEventListener("click", () => { elements["bid-input"].value = button.dataset.bid; }));
  if (state.phase === "bidding") {
    elements["bid-input"].min = "0";
    elements["bid-input"].max = String(BUDGET);
    elements["bid-input"].value = String(options[1].value);
  }
  elements["bid-input"].disabled = state.phase !== "bidding";
  elements["quick-bids"].classList.toggle("hidden", state.phase !== "bidding");
  elements["submit-bid-button"].classList.toggle("hidden", state.phase !== "bidding");
  elements["next-round-button"].classList.toggle("hidden", state.phase !== "results");
  elements["bid-hint"].textContent = state.phase === "choosing"
    ? "先从三项个人事件中择一而观，随后开放本轮报价。"
    : state.phase === "results"
      ? "最高报价未过落槌线，竞拍继续。下一轮将开启新的公共事件与个人三选一。"
      : state.phase === "ended"
        ? "锤已落，局已终。换个局号，再推一盘。"
        : `本轮可报 0—${BUDGET.toLocaleString("zh-CN")} 任意整数；最高价达到次高价的 ${ROUND_FACTORS[state.round - 1].toFixed(1)} 倍即提前落槌。`;
}

function renderHistory() {
  const hasHistory = state.history.length > 0;
  elements["history-empty"].classList.toggle("hidden", hasHistory);
  elements["history-table-wrap"].classList.toggle("hidden", !hasHistory);
  elements["history-body"].innerHTML = state.history.map((entry) => {
    const bid = (id) => formatCredits(entry.bids.find((item) => item.id === id).amount);
    const ratio = Number.isFinite(entry.outcome.ratio) ? entry.outcome.ratio.toFixed(2) : "∞";
    const result = entry.outcome.ended ? `${entry.outcome.highest.name} 落槌` : `比值 ${ratio}，继续`;
    return `<tr><td>R${entry.round}</td><td>×${entry.factor.toFixed(1)}</td><td>${bid("you")}</td><td>${bid("enterprise")}</td><td>${bid("akagi")}</td><td>${bid("eugen")}</td><td>${result}</td></tr>`;
  }).join("");
}

function renderResult(view) {
  const card = elements["result-card"];
  card.classList.toggle("hidden", state.phase !== "ended" || Boolean(view.snapshot));
  if (state.phase !== "ended" || view.snapshot) return;
  const userWon = state.winner.id === "you";
  const profit = state.board.totalValue - state.winner.amount;
  card.classList.toggle("loss", !userWon);
  card.innerHTML = userWon
    ? `<small>HAMMER / AUCTION WON</small><strong>你拿下了仓库</strong><p>成交 ${formatCredits(state.winner.amount)}，真实价值 ${formatCredits(state.board.totalValue)}，净收益 <b>${profit >= 0 ? "+" : ""}${formatCredits(profit)}</b>。${profit < 0 ? "赢了席位，但这是一笔亏损交易。" : "竞拍与收益同时取胜。"}</p>`
    : `<small>HAMMER / AUCTION CLOSED</small><strong>${state.winner.name} 得标</strong><p>成交 ${formatCredits(state.winner.amount)}，真实价值 ${formatCredits(state.board.totalValue)}，得标者净收益 ${profit >= 0 ? "+" : ""}${formatCredits(profit)}。复盘报价记录，寻找更合适的轮次。</p>`;
}

function render() {
  const view = getRoundView();
  renderRoundTrack();
  renderBoard(view);
  renderIntel(view);
  renderBidders(view);
  renderBidConsole(view);
  renderHistory();
  renderResult(view);
  const displayedRound = view.snapshot?.round ?? state.round;
  elements["round-status-label"].textContent = view.snapshot ? "复盘轮次" : "当前轮次";
  elements["round-label"].textContent = `${String(displayedRound).padStart(2, "0")} / 05`;
  elements["factor-label"].textContent = `× ${ROUND_FACTORS[displayedRound - 1].toFixed(1)}`;
  elements["budget-label"].textContent = formatCredits(BUDGET);
}

function renderAtlas() {
  elements["atlas-count"].textContent = String(CATALOG.length);
  elements["rarity-ranges"].innerHTML = Object.entries(RARITIES).map(([rarity, data]) => `<article class="rarity-card" style="--rarity-color:${data.color}"><strong>${rarity}色样本范围</strong><small>${data.min.toLocaleString("zh-CN")}—${data.max.toLocaleString("zh-CN")} 资金 / 件</small></article>`).join("");
  elements["atlas-grid"].innerHTML = CATALOG.map((item) => `<article class="atlas-item" style="--rarity-color:${RARITIES[item.rarity].color}"><div class="atlas-preview"><span class="atlas-icon" role="img" aria-label="${item.name}图标" style="${iconBackgroundStyle(item)}"></span></div><div class="atlas-meta"><div><strong>${item.name}</strong><span>${item.rarity} · ${item.width}×${item.height}${item.variant ? ` · ${item.variant.toUpperCase()}` : ""}</span></div><em>${item.price.toLocaleString("zh-CN")}</em></div></article>`).join("");
}

elements["new-game-button"].addEventListener("click", newGame);
elements["submit-bid-button"].addEventListener("click", submitBid);
elements["next-round-button"].addEventListener("click", nextRound);
elements["exit-review-button"].addEventListener("click", () => { state.viewingRound = null; render(); });
elements["bid-input"].addEventListener("keydown", (event) => { if (event.key === "Enter") submitBid(); });
elements["atlas-button"].addEventListener("click", () => elements["atlas-dialog"].showModal());
elements["rules-button"].addEventListener("click", () => elements["rules-dialog"].showModal());
document.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", () => document.getElementById(button.dataset.close).close()));
document.querySelectorAll("dialog").forEach((dialog) => dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); }));

setupValuationDockResize();
renderAtlas();
newGame();
