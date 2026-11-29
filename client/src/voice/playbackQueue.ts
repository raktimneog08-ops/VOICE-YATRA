export type PlaybackClip = { play: () => Promise<void>; stop: () => void };

type QueueItem = PlaybackClip & { resolve: () => void };

export class PlaybackQueue {
  private pending: QueueItem[] = [];
  private active?: QueueItem;

  enqueue(clip: PlaybackClip): Promise<void> {
    return new Promise(resolve => {
      this.pending.push({ ...clip, resolve });
      this.pump();
    });
  }

  bargeIn(): void {
    for (const item of this.pending.splice(0)) item.resolve();
    const active = this.active;
    this.active = undefined;
    if (!active) return;
    try { active.stop(); } finally { active.resolve(); }
  }

  private pump(): void {
    if (this.active || !this.pending.length) return;
    const item = this.pending.shift()!;
    this.active = item;
    Promise.resolve()
      .then(() => item.play())
      .catch(() => {})
      .finally(() => {
        if (this.active === item) this.active = undefined;
        item.resolve();
        this.pump();
      });
  }
}
