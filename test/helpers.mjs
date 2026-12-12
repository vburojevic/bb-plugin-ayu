// Small helpers shared by the tests: read the plugin's files, split a theme
// stylesheet into its blocks, and measure WCAG contrast.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("..", import.meta.url));
export const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
export const manifest = JSON.parse(read("package.json"));

/** Every top-level `selector { ... }` block, keyed by its selector on one line. */
export function blocks(css) {
  const out = new Map();
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [, selector, body] of bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    out.set(selector.replace(/\s+/g, " ").trim(), declarations(body));
  }
  return out;
}

/** The declarations of one block as name -> value. */
export function declarations(body) {
  return Object.fromEntries(
    [...body.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
  );
}

/** WCAG relative luminance of `#rrggbb` (alpha, if any, ignored). */
export function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** A CSS hex color: #rgb, #rgba, #rrggbb or #rrggbbaa. */
export const HEX = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
