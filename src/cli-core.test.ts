import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { formatResult, runCli } from "./cli-core.js";

function capture() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    io: {
      out: (line: string) => out.push(line),
      err: (line: string) => err.push(line),
    },
    out,
    err,
  };
}

describe("runCli", () => {
  it("prints usage for --help", async () => {
    const { io, out } = capture();
    expect(await runCli(["--help"], io)).toBe(0);
    expect(out.join("\n")).toContain("usage: astro-tla");
  });

  it("prints the package version for --version and -v", async () => {
    const { version } = JSON.parse(
      await readFile(new URL("../package.json", import.meta.url), "utf8")
    ) as { version: string };
    for (const flag of ["--version", "-v"]) {
      const { io, out } = capture();
      expect(await runCli([flag], io)).toBe(0);
      expect(out).toEqual([version]);
    }
    const stray = capture();
    expect(await runCli(["--version", "extra"], stray.io)).toBe(2);
  });

  it("lists contracts for find and for no command", async () => {
    for (const args of [["find"], []]) {
      const { io, out } = capture();
      expect(await runCli(args, io)).toBe(0);
      expect(out.join("\n")).toContain("island-hydration");
    }
  });

  it("explains a known contract by id and by model name", async () => {
    for (const arg of ["island-hydration", "IslandHydration"]) {
      const { io, out } = capture();
      expect(await runCli(["explain", arg], io)).toBe(0);
      expect(out.join("\n")).toContain("guarantees:");
      expect(out.join("\n")).toContain("does not guarantee:");
    }
  });

  it("rejects explain without a contract", async () => {
    const { io, err } = capture();
    expect(await runCli(["explain"], io)).toBe(2);
    expect(err.join("\n")).toContain("usage: astro-tla");
  });

  it("rejects an unknown contract", async () => {
    const { io, err } = capture();
    expect(await runCli(["explain", "nope"], io)).toBe(1);
    expect(err.join("\n")).toContain("unknown contract: nope");
  });

  it("rejects unknown commands and stray arguments", async () => {
    const a = capture();
    expect(await runCli(["wat"], a.io)).toBe(2);
    const b = capture();
    expect(await runCli(["check", "extra"], b.io)).toBe(2);
    const c = capture();
    expect(await runCli(["explain", "island-hydration", "extra"], c.io)).toBe(
      2
    );
  });

  it("checks every model", async () => {
    const { io, out } = capture();
    expect(await runCli(["check"], io)).toBe(0);
    expect(out.join("\n")).toContain("IslandHydration");
  });
});

describe("formatResult", () => {
  it("prints a counterexample with the variables each step changed", () => {
    const lines = formatResult({
      contract: "counter",
      model: "Counter",
      status: "invariant",
      ok: false,
      name: "Small",
      message: "Invariant Small is violated.",
      generated: 2,
      distinct: 2,
      depth: 2,
      trace: [
        { action: null, state: { count: "0", limit: "5" } },
        { action: "Increment", state: { count: "1", limit: "5" } },
      ],
    });
    expect(lines).toEqual([
      "FAIL Counter (counter) status=invariant distinct=2 depth=2",
      "  violated: Small",
      "  Invariant Small is violated.",
      "  trace (changed variables only):",
      "    1. (init)",
      "         count = 0",
      "         limit = 5",
      "    2. Increment",
      "         count = 1",
    ]);
  });
});
