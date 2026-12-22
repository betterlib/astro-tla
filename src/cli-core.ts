import { checkAll, loadCatalog } from "./index.js";
import type { Contract } from "./index.js";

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

export async function runCli(args: string[], io: CliIo): Promise<number> {
  const [command, arg, ...extra] = args;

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
    let failed = false;
    for (const result of results) {
      const { contract, model, status, ok } = result;
      if (!ok) failed = true;
      io.out(
        `${ok ? "ok  " : "FAIL"} ${model} (${contract}) status=${status} ` +
          `distinct=${result.distinct} depth=${result.depth}`
      );
      if (!ok) {
        if (result.name) io.out(`  violated: ${result.name}`);
        if (result.message) io.out(`  ${result.message}`);
        if (result.trace?.length) {
          io.out(`  trace: ${result.trace.join(" -> ")}`);
        }
      }
    }
    return failed ? 1 : 0;
  }

  io.err(`unknown command: ${command}\n${USAGE}`);
  return 2;
}
