import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, makeId, normalizeData, SCHEMA_VERSION } from "../src/types";

describe("normalizeData", () => {
  it("returns defaults for empty / invalid input", () => {
    const data = normalizeData(null);
    expect(data.schemaVersion).toBe(SCHEMA_VERSION);
    expect(data.categories).toEqual([]);
    expect(data.settings).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps valid settings and language", () => {
    const data = normalizeData({
      settings: {
        enabled: false,
        hideAssignedIcons: false,
        closeOnOutsideClick: false,
        openOnHover: true,
        language: "de",
      },
    });
    expect(data.settings).toEqual({
      enabled: false,
      hideAssignedIcons: false,
      closeOnOutsideClick: false,
      openOnHover: true,
      language: "de",
      looseOrder: [],
      looseDisabled: [],
    });
  });

  it("falls back to auto for invalid language", () => {
    expect(normalizeData({ settings: { language: "es" } }).settings.language).toBe("auto");
  });

  it("normalizes categories, sorts them by order and reindexes", () => {
    const data = normalizeData({
      categories: [
        {
          id: "a",
          name: "Second",
          icon: "star",
          color: "#fff",
          side: "right",
          order: 5,
          actions: [{ ref: "command:x:y", icon: "fire", alias: "old" }],
        },
        { id: "b", name: "First", order: 1, side: "nope", actions: [{ ref: 42 }, { ref: "ribbon:Hey" }] },
      ],
    });
    expect(data.categories.map((c) => c.name)).toEqual(["First", "Second"]);
    expect(data.categories.map((c) => c.order)).toEqual([0, 1]);
    expect(data.categories[0].side).toBe("left");
    expect(data.categories[0].actions).toEqual([{ ref: "ribbon:Hey" }]);
    expect(data.categories[1]).toMatchObject({
      id: "a",
      icon: "star",
      color: "#fff",
      side: "right",
      actions: [{ ref: "command:x:y", alias: "old", icon: "fire" }],
    });
  });

  it("fills missing category id/name", () => {
    const data = normalizeData({ categories: [{}] });
    expect(data.categories[0].id).toMatch(/^cat_/);
    expect(data.categories[0].name).toBe("Catégorie");
    expect(data.categories[0].actions).toEqual([]);
  });
});

describe("makeId", () => {
  it("creates unique prefixed ids", () => {
    const a = makeId("test");
    const b = makeId("test");
    expect(a).toMatch(/^test_/);
    expect(a).not.toBe(b);
  });
});
