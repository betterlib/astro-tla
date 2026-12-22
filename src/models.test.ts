import { readFile } from "node:fs/promises";
import { check } from "everystate";
import { describe, expect, it } from "vitest";
import { loadCatalog } from "./index.js";

const readModel = (file: string) =>
  readFile(new URL(`../models/${file}`, import.meta.url), "utf8");

/** Each mutation breaks a model so that the named property is the first to fail. */
const mutations = [
  {
    model: "IslandHydration",
    property: "NoneNeverHydrates",
    from: `triggered \\cup {"load", "only"}`,
    to: `triggered \\cup {"load", "only", "none"}`,
  },
  {
    model: "IslandHydration",
    property: "HydratedImpliesTriggered",
    from: `/\\ i \\in triggered\n`,
    to: `/\\ i # "none"\n`,
  },
  {
    model: "IslandHydration",
    property: "OnlyAbsentUntilHydrated",
    from: `ServerRenders(i) == i # "only"`,
    to: `ServerRenders(i) == TRUE`,
  },
  {
    model: "IslandHydration",
    property: "HandledOnlyWhenHydrated",
    from: `IF i \\in hydrated\n`,
    to: `IF TRUE\n`,
  },
  {
    model: "IslandHydration",
    property: "HydratedClicksHandled",
    from: `IF i \\in hydrated\n`,
    to: `IF i \\in hydrated \\ {"visible"}\n`,
  },
  {
    model: "ServerIsland",
    property: "ShellStaysGeneric",
    from: `ShellSlot(v) == "fallback"`,
    to: `ShellSlot(v) == v`,
  },
  {
    model: "ServerIsland",
    property: "NoCrossVisitorContent",
    from: `![v] = response[v]]`,
    to: `![v] = CHOOSE w \\in Visitors : w # v]`,
  },
  {
    model: "ServerIsland",
    property: "SwapOnlyAfterRender",
    from: `request[v] = "rendered"`,
    to: `request[v] \\in {"rendered", "failed"}`,
  },
  {
    model: "ServerIsland",
    property: "FallbackUntilSwap",
    from: `page' = page\n`,
    to: `page' = [page EXCEPT ![v] = "none"]\n`,
  },
  {
    model: "ViewTransition",
    property: "SwapAfterPreparation",
    from: `/\\ step = 3\n`,
    to: `/\\ step \\in {1, 3}\n`,
  },
  {
    model: "ViewTransition",
    property: "SwapBeforeAfterSwap",
    from: `/\\ step = 3 => swapped\n`,
    to: ``,
  },
  {
    model: "ViewTransition",
    property: "OnlyRunningSwaps",
    from: `/\\ step \\in {1, 2}\n`,
    to: `/\\ step \\in 1..5\n`,
  },
  {
    model: "ViewTransition",
    property: "PersistedKeepsState",
    from: `count' = [count EXCEPT !["plain"] = 0]`,
    to: `count' = Zero`,
  },
  {
    model: "ViewTransition",
    property: "PlainRecreatedAtSwap",
    from: `count' = [count EXCEPT !["plain"] = 0]`,
    to: `count' = count`,
  },
  {
    model: "ViewTransition",
    property: "SupersededKeepsState",
    from: `/\\ outcome' = "superseded"\n  /\\ UNCHANGED <<step, swapped, count,`,
    to: `/\\ outcome' = "superseded"\n  /\\ count' = [count EXCEPT !["plain"] = 0]\n  /\\ UNCHANGED <<step, swapped,`,
  },
  {
    model: "ViewTransition",
    property: "FullPageLoadResetsAll",
    from: `/\\ count' = Zero\n`,
    to: `/\\ count' = [count EXCEPT !["plain"] = 0]\n`,
  },
];

describe("model properties", () => {
  it.each(mutations)(
    "$model: $property fails on a broken model",
    async ({ model, property, from, to }) => {
      const source = await readModel(`${model}.tla`);
      expect(source.split(from).length - 1, "mutation target count").toBe(1);
      const { result } = check({
        root: model,
        modules: { [model]: source.replace(from, () => to) },
        config: await readModel(`${model}.cfg`),
      });
      expect(result.name, result.message ?? result.status).toBe(property);
    }
  );

  it("has a mutation for every checked property except TypeOK", async () => {
    const { contracts } = await loadCatalog();
    for (const { model } of contracts) {
      const config = await readModel(`${model}.cfg`);
      const checked = [...config.matchAll(/^(?:INVARIANT|PROPERTY) (\w+)$/gm)]
        .map(([, name]) => name)
        .filter((name) => name !== "TypeOK");
      const covered = mutations
        .filter((mutation) => mutation.model === model)
        .map(({ property }) => property);
      expect(covered.sort(), model).toEqual(checked.sort());
    }
  });
});
