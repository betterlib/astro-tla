import { readFile } from "node:fs/promises";
import { checkAll, loadCatalog } from "./index.js";
import type { Contract, ModelResult, TraceStep } from "./index.js";

export interface CliIo {
  out: (line: string) => void;
  err: (line: string) => void;
}

export const USAGE = [
  "usage: astro-tla [find | explain <contract-id> | check]",
  "",
  "  find                 list contracts",
  "  explain <contract>   show guarantees, non-guarantees, and bounds",
  "  check                model-check every contract",
  "  --version, -v        print the astro-tla version",
].join("\n");

function printContract(contract: Contract, io: CliIo): void {
  io.out(`${contract.id}: ${contract.title}`);
  io.out(`  model: ${contract.model} (${contract.status})`);
  io.out(`  bounds: ${contract.bounds}`);
  for (const line of contract.guarantees) {
    io.out(`  guarantees: ${line}`);
  }
  for (const line of contract.nonGuarantees) {
    io.out(`  does not guarantee: ${line}`);
  }
}

function formatTrace(trace: TraceStep[]): string[] {
  return trace.flatMap(({ action, state }, index) => {
    const previous = trace[index - 1]?.state;
    const changed = Object.entries(state).filter(
      ([name, value]) => previous?.[name] !== value
    );
    return [
      `    ${index + 1}. ${action ?? "(init)"}`,
      ...changed.map(([name, value]) => `         ${name} = ${value}`),
    ];
  });
}

export function formatResult(result: ModelResult): string[] {
  const { contract, model, status, ok, distinct, depth } = result;
  const summary =
    `${ok ? "ok  " : "FAIL"} ${model} (${contract}) status=${status} ` +
    `distinct=${distinct} depth=${depth}`;
  if (ok) return [summary];
  return [
    summary,
    ...(result.name ? [`  violated: ${result.name}`] : []),
    ...(result.message ? [`  ${result.message}`] : []),
    ...(result.trace?.length
      ? ["  trace (changed variables only):", ...formatTrace(result.trace)]
      : []),
  ];
}

export async function runCli(args: string[], io: CliIo): Promise<number> {
  const [command, arg, ...extra] = args;

  if (command === "--version" || command === "-v") {
    if (arg !== undefined) {
      io.err(`--version takes no arguments\n${USAGE}`);
      return 2;
    }
    // ../package.json resolves from both src/ (tests) and dist/ (built CLI).
    const pkg = JSON.parse(
      await readFile(new URL("../package.json", import.meta.url), "utf8")
    ) as { version: string };
    io.out(pkg.version);
    return 0;
  }

  if (command === "--help" || command === "-h" || command === "help") {
    io.out(USAGE);
    return 0;
  }

  if (command === "find" || command === undefined) {
    if (arg !== undefined) {
      io.err(`find takes no arguments\n${USAGE}`);
      return 2;
    }
    const catalog = await loadCatalog();
    io.out(`astro-tla contracts (Astro pin ${catalog.astroPin})`);
    for (const contract of catalog.contracts) {
      io.out(`  ${contract.id}  ${contract.title}  [${contract.status}]`);
    }
    return 0;
  }

  if (command === "explain") {
    if (arg === undefined || extra.length > 0) {
      io.err(USAGE);
      return 2;
    }
    const catalog = await loadCatalog();
    const contract = catalog.contracts.find(
      (c) => c.id === arg || c.model === arg
    );
    if (!contract) {
      io.err(`unknown contract: ${arg}`);
      io.err(`known: ${catalog.contracts.map((c) => c.id).join(", ")}`);
      return 1;
    }
    printContract(contract, io);
    return 0;
  }

  if (command === "check") {
    if (arg !== undefined) {
      io.err(`check takes no arguments\n${USAGE}`);
      return 2;
    }
    const results = await checkAll();
    for (const result of results) {
      for (const line of formatResult(result)) io.out(line);
    }
    return results.every(({ ok }) => ok) ? 0 : 1;
  }

  io.err(`unknown command: ${command}\n${USAGE}`);
  return 2;
}
