export class ReadingTimer {
  constructor(targetSeconds = 1500) {
    this.target = targetSeconds;
    this.accumulated = 0;
    this.runningSince = null;
    this.status = 'idle';
  }

  snapshot(now = Date.now()) {
    const active = this.runningSince === null ? 0 : Math.max(0, now - this.runningSince) / 1000;
    const elapsed = Math.min(this.target, Math.floor(this.accumulated + active));
    return {
      elapsed,
      remaining: this.target - elapsed,
      status: elapsed >= this.target ? 'complete' : this.status,
    };
  }

  start(now = Date.now()) {
    if (!['idle', 'paused'].includes(this.status)) return;
    this.runningSince = now;
    this.status = 'running';
  }

  pause(now = Date.now()) {
    if (this.status !== 'running') return;
    this.accumulated = Math.min(this.target, this.accumulated + Math.max(0, now - this.runningSince) / 1000);
    this.runningSince = null;
    this.status = 'paused';
  }

  finish(now = Date.now()) {
    this.accumulated = this.snapshot(now).elapsed;
    this.runningSince = null;
    this.status = 'complete';
    return this.snapshot(now);
  }

  reset(targetSeconds = this.target) {
    if (this.status === 'running' || this.status === 'paused') throw new Error('阅读进行中，请先结束。');
    if (![1500, 2700, 3600, 60, 120].includes(targetSeconds)) throw new Error('无效时长');
    this.target = targetSeconds;
    this.accumulated = 0;
    this.runningSince = null;
    this.status = 'idle';
  }
}
