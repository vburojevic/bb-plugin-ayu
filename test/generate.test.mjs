// scripts/generate-themes.mjs only runs top-level code, so this runs it in a
// scratch copy of the repo and compares what it writes with the tracked files.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { manifest, read, root } from "./helpers.mjs";

describe("scripts/generate-themes.mjs", () => {
  let scratch;
  let printed;

  before(() => {
    scratch = mkdtempSync(join(tmpdir(), "ayu-generate-"));
    mkdirSync(join(scratch, "scripts"));
    copyFileSync(join(root, "scripts", "generate-themes.mjs"), join(scratch, "scripts", "generate-themes.mjs"));
    symlinkSync(join(root, "node_modules"), join(scratch, "node_modules"), "dir");
    printed = execFileSync(process.execPath, [join(scratch, "scripts", "generate-themes.mjs")], {
      encoding: "utf8",
    });
  });

  after(() => rmSync(scratch, { recursive: true, force: true }));

  test("writes one stylesheet per manifest theme, and nothing else", () => {
    const written = readdirSync(join(scratch, "themes")).sort();
    const declared = manifest.bb.themes.map((theme) => theme.css.replace(/^\.\/themes\//, "")).sort();
    assert.deepEqual(written, declared);
    assert.deepEqual(readdirSync(join(scratch, "generated")), ["palettes.ts"]);
    assert.deepEqual(
      printed.trim().split("\n").sort(),
      [...declared.map((file) => `themes/${file}`), "generated/palettes.ts"].sort(),
    );
  });

  test("tracked themes/*.css match what the script writes", () => {
    for (const theme of manifest.bb.themes) {
      const path = theme.css.replace(/^\.\//, "");
      assert.equal(read(path), readFileSync(join(scratch, path), "utf8"), `${path} is stale: run npm run generate`);
    }
  });

  test("tracked generated/palettes.ts matches what the script writes", () => {
    assert.equal(
      read("generated/palettes.ts"),
      readFileSync(join(scratch, "generated", "palettes.ts"), "utf8"),
      "generated/palettes.ts is stale: run npm run generate",
    );
  });
});
