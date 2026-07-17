function clone(value) {
  return structuredClone(value);
}

export function createRoundSnapshot({
  round,
  factor,
  bids,
  outcome,
  personalEvent,
  valuation,
  publicValuation,
  revealed,
  marked,
  intelLog,
}) {
  return {
    round,
    factor,
    bids: clone(bids),
    outcome: clone(outcome),
    personalEvent,
    valuation: clone(valuation),
    publicValuation: clone(publicValuation),
    revealed: clone([...revealed.entries()]),
    marked: clone([...marked.entries()]),
    intelLog: clone(intelLog),
  };
}

export function getRoundSnapshot(history, round) {
  return history.find((entry) => entry.round === round) ?? null;
}
