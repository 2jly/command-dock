import { afterEach, describe, expect, it, vi } from "vitest";
import { Scheduler } from "../src/scheduler";

describe("Scheduler", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("coalesces multiple schedule calls into one task run", async () => {
    vi.useFakeTimers();
    const task = vi.fn();
    const scheduler = new Scheduler(task, 50);
    scheduler.schedule();
    scheduler.schedule();
    scheduler.schedule();
    vi.advanceTimersByTime(49);
    expect(task).not.toHaveBeenCalled();
    await vi.runAllTimersAsync();
    expect(task).toHaveBeenCalledTimes(1);
  });

  it("cancels scheduled work", async () => {
    vi.useFakeTimers();
    const task = vi.fn();
    const scheduler = new Scheduler(task, 10);
    scheduler.schedule();
    scheduler.cancel();
    await vi.runAllTimersAsync();
    expect(task).not.toHaveBeenCalled();
  });

  it("catches task errors", async () => {
    vi.useFakeTimers();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const task = vi.fn(() => {
      throw new Error("boom");
    });
    const scheduler = new Scheduler(task, 10);
    scheduler.schedule();
    await vi.runAllTimersAsync();
    expect(task).toHaveBeenCalled();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
