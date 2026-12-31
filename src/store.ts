import type { Plugin } from "obsidian";
import { DockData, normalizeData } from "./types";

/**
 * Data access with debounced writes. Only writes when data actually changed.
 */
export class DockStore {
  private writeTimer: number | null = null;
  private lastJson = "";

  constructor(
    private readonly plugin: Plugin,
    private readonly writeDelay = 400
  ) {}

  async load(): Promise<DockData> {
    const raw = await this.plugin.loadData();
    const data = normalizeData(raw);
    this.lastJson = JSON.stringify(data);
    return data;
  }

  save(data: DockData): void {
    const json = JSON.stringify(data);
    if (json === this.lastJson) return;
    this.lastJson = json;
    if (this.writeTimer !== null) {
      window.clearTimeout(this.writeTimer);
    }
    this.writeTimer = window.setTimeout(() => {
      this.writeTimer = null;
      void this.plugin.saveData(data).catch((error) => {
        console.error("Command Dock: failed to save data", error);
      });
    }, this.writeDelay);
  }

  async flush(data: DockData): Promise<void> {
    if (this.writeTimer !== null) {
      window.clearTimeout(this.writeTimer);
      this.writeTimer = null;
    }
    const json = JSON.stringify(data);
    this.lastJson = json;
    await this.plugin.saveData(data);
  }
}
