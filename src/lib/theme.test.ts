import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEME_STORAGE_KEY, palettes, resolveTheme, themeInitScript, type ThemeName } from "./theme";

function channel(value: string): [number, number, number] {
  const parts = value.split(" ").map((part) => Number(part));
  if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part))) {
    throw new Error(value);
  }
  return [parts[0]!, parts[1]!, parts[2]!];
}

function linear(channelValue: number): number {
  const c = channelValue / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(value: string): number {
  const [r, g, b] = channel(value);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function contrast(a: string, b: string): number {
  const left = luminance(a);
  const right = luminance(b);
  const [hi, lo] = left > right ? [left, right] : [right, left];
  return (hi + 0.05) / (lo + 0.05);
}

const textPairs = [
  ["ink", "paper"],
  ["ink", "card"],
  ["ink", "paperDeep"],
  ["ink", "pineSoft"],
  ["muted", "paper"],
  ["muted", "card"],
  ["clay", "paper"],
  ["clay", "card"],
  ["onPine", "pine"],
  ["onPine", "pineDeep"],
  ["paper", "ink"],
  ["pine", "pineSoft"],
] as const;

const uiPairs = [
  ["line", "paper"],
  ["line", "card"],
  ["pine", "paper"],
  ["pine", "card"],
  ["pine", "paperDeep"],
] as const;

describe("resolveTheme", () => {
  it("defaults to dark unless the stored choice is light", () => {
    expect(resolveTheme(null)).toBe("dark");
    expect(resolveTheme(undefined)).toBe("dark");
    expect(resolveTheme("dark")).toBe("dark");
    expect(resolveTheme("light")).toBe("light");
    expect(resolveTheme("nope")).toBe("dark");
  });
});

describe("theme contrast", () => {
  const themes: ThemeName[] = ["dark", "light"];

  it.each(themes)("keeps %s text at WCAG AA and UI marks at 3:1", (theme) => {
    const palette = palettes[theme];
    for (const [fg, bg] of textPairs) {
      expect(contrast(palette[fg], palette[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const [fg, bg] of uiPairs) {
      expect(contrast(palette[fg], palette[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("publishes the same channels in the stylesheet", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
    for (const theme of themes) {
      for (const [token, value] of Object.entries(palettes[theme])) {
        if (token === "themeColor") continue;
        const variable = token.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
        expect(css).toContain(`--${variable}: ${value};`);
      }
    }
    expect(css).toContain("color-scheme: dark");
    expect(css).toContain("color-scheme: light");
  });
});

describe("themeInitScript", () => {
  it("keeps dark unless localStorage explicitly says light, and does not touch answers", () => {
    expect(themeInitScript).toContain(THEME_STORAGE_KEY);
    expect(themeInitScript).toContain('!=="light"');
    expect(themeInitScript).toContain('classList.toggle("dark"');
    expect(themeInitScript).toContain(palettes.dark.themeColor);
    expect(themeInitScript).toContain(palettes.light.themeColor);
    expect(themeInitScript).not.toContain("kaalivone.answers");
    expect(themeInitScript).not.toContain("answers");
  });

  it("is installed before paint on an html element that starts dark", () => {
    const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
    expect(layout).toContain("themeInitScript");
    expect(layout).toContain("suppressHydrationWarning");
    expect(layout).toContain("`dark ");
    expect(layout).toContain("themeColor: palettes.dark.themeColor");
    expect(layout).toContain('colorScheme: "dark"');
  });
});
