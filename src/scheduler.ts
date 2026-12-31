/**
 * Tiny non-blocking scheduler: coalesces work into a single
 * debounce + requestAnimationFrame tick.
 */
export class Scheduler {
  private timer: number | null = null;
  private frame: number | null = null;

  constructor(
    private readonly task: () => void,
    private readonly delay = 60
  ) {}

  schedule(): void {
    if (this.timer !== null) return;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (this.frame !== null) return;
      this.frame = window.requestAnimationFrame(() => {
        this.frame = null;
        try {
          this.task();
        } catch (e) {
          console.error("Command Dock: scheduled task failed", e);
        }
      });
    }, this.delay);
  }

  cancel(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.frame !== null) {
      window.cancelAnimationFrame(this.frame);
      this.frame = null;
    }
  }
}
