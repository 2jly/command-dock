/* Minimal mock of the `obsidian` module for unit tests (jsdom). */
export function setIcon(el: HTMLElement, icon: string): void {
  el.innerHTML = `<svg class="svg-icon lucide-${icon}"></svg>`;
}

export class Notice {
  constructor(public message: string) {}
}

export class Modal {
  contentEl: HTMLElement = document.createElement("div");
  constructor(public app: unknown) {}
  open(): void {}
  close(): void {}
  onOpen(): void {}
  onClose(): void {}
}

export class PluginSettingTab {
  containerEl: HTMLElement = document.createElement("div");
  constructor(public app: unknown, public plugin: unknown) {}
  display(): void {}
}

export class Setting {
  constructor(public containerEl: HTMLElement) {}
  setName(): this { return this; }
  setDesc(): this { return this; }
  addToggle(): this { return this; }
  addDropdown(): this { return this; }
  addText(): this { return this; }
}
