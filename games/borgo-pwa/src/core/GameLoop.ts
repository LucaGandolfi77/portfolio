// Scheduling belongs to the host. A suspended tab never accrues a backlog of simulation steps.
export class GameLoop {
  private last?: number;
  reset() {
    this.last = undefined;
  }
  sample(now: number, eco: boolean) {
    if (this.last !== undefined && eco && now - this.last < 31) return null;
    const dt = this.last === undefined ? 0 : Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    return dt;
  }
}
