// The built backend (dist/server.js): the rpc schemas keep the shapes the zod
// contract had, the handlers reach bb.sdk.theme, and the `bb ayu` CLI keeps
// its contract.
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";

let contract;
let handlers;
let cli;
const published = [];
const applied = [];

before(async () => {
  const { default: plugin } = await import("../dist/server.js");
  plugin({
    pluginId: "ayu",
    rpc: { register: (c, h) => ((contract = c), (handlers = h)) },
    cli: { register: (c) => (cli = c) },
    realtime: { publish: (channel, payload) => published.push({ channel, payload }) },
    sdk: {
      theme: {
        get: async () => ({ themeId: "plugin:ayu:ayu-mirage" }),
        set: async (themeId) => (applied.push(themeId), { themeId }),
      },
    },
    log: { info() {} },
  });
});

const validate = (schema, value) => schema["~standard"].validate(value);

describe("rpc schemas", () => {
  test("activeTheme takes null and nothing else", async () => {
    assert.deepEqual(await validate(contract.activeTheme.input, null), { value: null });
    for (const value of [undefined, {}, "x", 0]) {
      assert.ok((await validate(contract.activeTheme.input, value)).issues, String(value));
    }
  });

  test("setTheme input is a strict { themeId: string }", async () => {
    const input = contract.setTheme.input;
    assert.deepEqual(await validate(input, { themeId: "plugin:ayu:ayu-dark" }), {
      value: { themeId: "plugin:ayu:ayu-dark" },
    });
    for (const value of [null, [], "plugin:ayu:ayu-dark", {}, { themeId: 1 }, { themeId: "a", extra: 1 }]) {
      assert.ok((await validate(input, value)).issues, JSON.stringify(value));
    }
  });

  test("outputs drop unknown keys instead of failing", async () => {
    for (const method of ["activeTheme", "setTheme"]) {
      assert.deepEqual(await validate(contract[method].output, { themeId: "t", extra: 1 }), {
        value: { themeId: "t" },
      });
      assert.ok((await validate(contract[method].output, { themeId: null })).issues);
    }
  });
});

describe("rpc handlers", () => {
  test("activeTheme reads bb's active theme", async () => {
    assert.deepEqual(await handlers.activeTheme(null), { themeId: "plugin:ayu:ayu-mirage" });
  });

  test("setTheme applies an ayu theme and publishes the change", async () => {
    assert.deepEqual(await handlers.setTheme({ themeId: "plugin:ayu:ayu-light" }), {
      themeId: "plugin:ayu:ayu-light",
    });
    assert.deepEqual(applied.at(-1), "plugin:ayu:ayu-light");
    assert.deepEqual(published.at(-1), {
      channel: "theme-changed",
      payload: { themeId: "plugin:ayu:ayu-light" },
    });
  });

  test("setTheme refuses a theme that is not ayu's", async () => {
    await assert.rejects(handlers.setTheme({ themeId: "plugin:other:dark" }), /Not an ayu theme/);
  });
});

describe("bb ayu", () => {
  test("help and unknown commands", () => {
    assert.equal(cli.run([]).exitCode, 0);
    assert.match(cli.run([]).stdout, /^Usage:/);
    const unknown = cli.run(["nope"]);
    assert.equal(unknown.exitCode, 1);
    assert.match(unknown.stderr, /Unknown command "nope"/);
  });

  test("themes lists the three themes with their activation command", () => {
    const rows = JSON.parse(cli.run(["themes", "--json"]).stdout);
    assert.deepEqual(rows.map((row) => row.themeId), [
      "plugin:ayu:ayu-light",
      "plugin:ayu:ayu-dark",
      "plugin:ayu:ayu-mirage",
    ]);
    assert.match(cli.run(["themes"]).stdout, /bb theme set plugin:ayu:ayu-dark/);
  });

  test("colors defaults to dark, takes a variant and a filter", () => {
    const dark = JSON.parse(cli.run(["colors", "--json"]).stdout);
    const syntax = JSON.parse(cli.run(["colors", "syntax", "--json"]).stdout);
    const light = JSON.parse(cli.run(["colors", "light", "syntax", "--json"]).stdout);
    assert.ok(Object.keys(dark).length > 100);
    assert.ok(Object.keys(syntax).length > 0);
    assert.ok(Object.keys(syntax).every((key) => key.includes("syntax")));
    assert.deepEqual(Object.keys(light), Object.keys(syntax));
    assert.notDeepEqual(light, syntax);
    assert.match(cli.run(["colors", "dark", "syntax.keyword"]).stdout, /^syntax\.keyword\s+#[0-9a-f]{6}/);
  });

  test("colors errors", () => {
    assert.match(cli.run(["colors", "sepia", "syntax"]).stderr, /Unknown variant "sepia"/);
    assert.match(cli.run(["colors", "dark", "zzz"]).stderr, /No dark colours match "zzz"/);
  });
});
