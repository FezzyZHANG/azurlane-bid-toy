function hashSeed(seed) {
  let hash = 2166136261;
  for (const char of String(seed)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0 || 1;
}

export class RNG {
  constructor(seed) {
    this.state = hashSeed(seed);
  }

  next() {
    let x = this.state;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x >>> 0;
    return this.state / 4294967296;
  }

  int(min, max) {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  between(min, max) {
    return min + this.next() * (max - min);
  }

  pick(list) {
    if (!list.length) return undefined;
    return list[Math.floor(this.next() * list.length)];
  }

  shuffle(list) {
    const result = [...list];
    for (let index = result.length - 1; index > 0; index -= 1) {
      const swap = this.int(0, index);
      [result[index], result[swap]] = [result[swap], result[index]];
    }
    return result;
  }

  weighted(entries, getWeight) {
    const total = entries.reduce((sum, entry) => sum + getWeight(entry), 0);
    let cursor = this.next() * total;
    for (const entry of entries) {
      cursor -= getWeight(entry);
      if (cursor <= 0) return entry;
    }
    return entries.at(-1);
  }
}
