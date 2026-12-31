import { beforeEach, describe, expect, it } from "vitest";
import { getTranslator, resolveLanguage } from "../src/i18n";

describe("resolveLanguage", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = "";
  });

  it("returns explicit language settings", () => {
    expect(resolveLanguage("en")).toBe("en");
    expect(resolveLanguage("fr")).toBe("fr");
    expect(resolveLanguage("de")).toBe("de");
  });

  it("auto-detects from localStorage", () => {
    localStorage.setItem("language", "fr-FR");
    expect(resolveLanguage("auto")).toBe("fr");
    localStorage.setItem("language", "de");
    expect(resolveLanguage("auto")).toBe("de");
    localStorage.setItem("language", "es");
    expect(resolveLanguage("auto")).toBe("en");
  });

  it("auto-detects from navigator language when storage empty", () => {
    Object.defineProperty(navigator, "language", { value: "fr-BE", configurable: true });
    expect(resolveLanguage("auto")).toBe("fr");
  });
});

describe("getTranslator", () => {
  it("translates in en/fr/de", () => {
    expect(getTranslator("en")("enable")).toBe("Enable Command Dock");
    expect(getTranslator("fr")("enable")).toBe("Activer Command Dock");
    expect(getTranslator("de")("enable")).toBe("Command Dock aktivieren");
  });

  it("interpolates variables", () => {
    const t = getTranslator("fr");
    expect(t("pickerTitle", { name: "Operon" })).toBe("Ajouter une action — Operon");
    expect(t("actionMany", { count: 4 })).toBe("4 actions");
  });

  it("falls back to key for unknown key and replaces multiple placeholders", () => {
    const t = getTranslator("en");
    expect(t("unknown_key")).toBe("unknown_key");
    expect(t("pickerMore", { count: 12 })).toContain("12");
  });
});
