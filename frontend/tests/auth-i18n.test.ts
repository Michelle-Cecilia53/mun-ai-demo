import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { createInstance } from "i18next";
import en from "../messages/en.json";
import zh from "../messages/zh-CN.json";
import { safeDestination } from "../lib/navigation";
import { initialState } from "../lib/data";
import { stepSimulation } from "../lib/simulation";

describe("complete locale dictionaries", () => {
  it("has matching, nonempty keys and interpolation tokens", () => {
    expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());
    for (const [key, value] of Object.entries(en)) {
      const translated = zh[key as keyof typeof zh];
      expect(translated.trim(), key).not.toBe("");
      expect(translated.match(/{{[^}]+}}/g)?.sort() ?? [], key).toEqual(
        value.match(/{{[^}]+}}/g)?.sort() ?? [],
      );
    }
  });
  it("covers every explicit translation call in every route and component", () => {
    const known = new Set(Object.values(en));
    const files = (dir: string): string[] =>
      fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap((x) =>
          x.isDirectory()
            ? files(path.join(dir, x.name))
            : /\.tsx?$/.test(x.name)
              ? [path.join(dir, x.name)]
              : [],
        );
    const missing: string[] = [];
    for (const file of ["app", "components", "lib"].flatMap((d) =>
      files(path.resolve(d)),
    )) {
      const sf = ts.createSourceFile(
        file,
        fs.readFileSync(file, "utf8"),
        ts.ScriptTarget.Latest,
        true,
        file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
      );
      function visit(n: ts.Node) {
        if (
          ts.isCallExpression(n) &&
          n.expression.getText(sf) === "tx" &&
          n.arguments[0] &&
          ts.isStringLiteral(n.arguments[0]) &&
          n.arguments[0].text &&
          !known.has(n.arguments[0].text)
        )
          missing.push(`${file}: ${n.arguments[0].text}`);
        ts.forEachChild(n, visit);
      }
      visit(sf);
    }
    expect(missing).toEqual([]);
  });
  it("localizes new simulation content while keeping saved content untouched", async () => {
    const i = createInstance();
    await i.init({
      lng: "zh-CN",
      resources: { "zh-CN": { translation: zh } },
      initAsync: false,
      keySeparator: false,
    });
    const lookup = new Map(Object.entries(en).map(([k, v]) => [v, k]));
    const tx = (s: string) =>
      String(i.t(lookup.get(s) ?? s, { defaultValue: s }));
    const state = initialState(tx);
    expect(state.messages[0].text).toContain("社区");
    expect(state.document).toContain("联合国大会");
    expect(state.paper).toContain("立场文件");
    const original = state.messages[0].text;
    const next = stepSimulation(state, tx);
    expect(next.events.at(-1)?.text).toContain("适应承诺");
    expect(next.messages[0].text).toBe(original);
  });
});
describe("safe post-login destinations", () => {
  it.each([
    null,
    "https://evil.test",
    "//evil.test",
    "/\\evil",
    "/%2f%2fevil",
    "/\nevil",
    "/login",
    "/register?next=/lab",
    "/%6Cogin",
    "/%00x",
    "/%zz",
    "/a/../login",
    "/a/..//evil.test",
    "/%2e%2e//evil.test",
  ])("rejects %s", (value) =>
    expect(safeDestination(value)).toBe("/dashboard"),
  );
  it("preserves protected page query parameters", () =>
    expect(safeDestination("/conference?id=abc")).toBe("/conference?id=abc"));
});
