interface Timer { at: number; fn: () => void; every?: number; }

/**
 * Spillets ur. Tiden flytter sig kun, når tick() kaldes, så testene kan spole frem
 * uden at vente, og spillet kan sættes på pause.
 */
export class GameClock {
  private time = 0;
  private timers = new Set<Timer>();
  paused = false;

  get now(): number { return this.time; }

  after(ms: number, fn: () => void): () => void {
    const t: Timer = { at: this.time + ms, fn };
    this.timers.add(t);
    return () => this.timers.delete(t);
  }

  every(ms: number, fn: () => void, firstAfter = ms): () => void {
    const t: Timer = { at: this.time + firstAfter, fn, every: ms };
    this.timers.add(t);
    return () => this.timers.delete(t);
  }

  tick(ms: number): void {
    if (this.paused) return;
    const end = this.time + ms;
    for (;;) {
      let next: Timer | undefined;
      for (const t of this.timers) if (t.at <= end && (!next || t.at < next.at)) next = t;
      if (!next) break;
      this.time = next.at;
      if (next.every) next.at += next.every; else this.timers.delete(next);
      next.fn();
    }
    this.time = end;
  }

  clear(): void { this.timers.clear(); }
}
