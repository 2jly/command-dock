import { beforeEach, describe, expect, it, vi } from "vitest";
import { DockStore } from "../src/store";
import { DEFAULT_SETTINGS } from "../src/types";

function makePlugin() {
  const loadData = vi.fn(async () => ({ categories: [] }));
  const saveData = vi.fn(async () => {});
  const plugin = { loadData, saveData } as any;
  return { plugin, loadData, saveData };
}

describe("DockStore", () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  it("loads and normalizes data", async () => {
    const { plugin } = makePlugin();
    const store = new DockStore(plugin);
    const data = await store.load();
    expect(data.settings).toEqual(DEFAULT_SETTINGS);
    expect(data.categories).toEqual([]);
  });

  it("debounces saves and skips unchanged data", async () => {
    vi.useFakeTimers();
    const { plugin, saveData } = makePlugin();
    const store = new DockStore(plugin, 100);
    const data = await store.load();
    data.settings.enabled = false;
    store.save(data);
    vi.advanceTimersByTime(50);
    expect(saveData).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(150);
    expect(saveData).toHaveBeenCalledTimes(1);

    // Same data = no new write
    store.save(data);
    await vi.advanceTimersByTimeAsync(200);
    expect(saveData).toHaveBeenCalledTimes(1);

    data.settings.openOnHover = true;
    store.save(data);
    store.save(data);
    await vi.advanceTimersByTimeAsync(100);
    expect(saveData).toHaveBeenCalledTimes(2);
  });

  it("flushes immediately", async () => {
    vi.useFakeTimers();
    const { plugin, saveData } = makePlugin();
    const store = new DockStore(plugin, 100);
    const data = await store.load();
    data.settings.openOnHover = true;
    await store.flush(data);
    expect(saveData).toHaveBeenCalledTimes(1);
  });

  it("logs save errors without throwing", async () => {
    const { plugin, saveData } = makePlugin();
    saveData.mockRejectedValueOnce(new Error("disk full"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const store = new DockStore(plugin, 1);
    const data = await store.load();
    data.settings.enabled = false;
    store.save(data);
    await new Promise((r) => setTimeout(r, 15));
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
