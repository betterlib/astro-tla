#!/usr/bin/env node
import { checkAll, loadCatalog } from "./index.js";
import type { Contract } from "./index.js";

async function main(): Promise<void> {
  const [command, arg] = process.argv.slice(2);

  function printContract(contract: Contract): void {
    console.log(`${contract.id}: ${contract.title}`);
    console.log(`  model: ${contract.model} (${contract.status})`);
    console.log(`  bounds: ${contract.bounds}`);
    for (const line of contract.guarantees) {
      console.log(`  guarantees: ${line}`);
    }
    for (const line of contract.nonGuarantees) {
      console.log(`  does not guarantee: ${line}`);
    }
  }

  if (command === "find" || command === undefined) {
    const catalog = await loadCatalog();
    console.log(`astro-tla contracts (Astro pin ${catalog.astroPin})`);
    for (const contract of catalog.contracts) {
      console.log(`  ${contract.id}  ${contract.title}  [${contract.status}]`);
    }
  } else if (command === "explain") {
    const catalog = await loadCatalog();
    const contract = catalog.contracts.find(
      (c) => c.id === arg || c.model === arg
    );
    if (!contract) {
      console.error(`unknown contract: ${arg}`);
      console.error(`known: ${catalog.contracts.map((c) => c.id).join(", ")}`);
      process.exit(1);
    }
    printContract(contract);
  } else if (command === "check") {
    const results = await checkAll();
    let failed = false;
    for (const result of results) {
      const { contract, model, status, ok } = result;
      if (!ok) failed = true;
      console.log(
        `${ok ? "ok  " : "FAIL"} ${model} (${contract}) status=${status} ` +
          `distinct=${result.distinct} depth=${result.depth}`
      );
      if (!ok) {
        if (result.name) console.log(`  violated: ${result.name}`);
        if (result.message) console.log(`  ${result.message}`);
        if (result.trace?.length) {
          console.log(`  trace: ${result.trace.join(" -> ")}`);
        }
      }
    }
    process.exit(failed ? 1 : 0);
  } else {
    console.error(`unknown command: ${command}`);
    console.error("usage: astro-tla [find | explain <contract-id> | check]");
    process.exit(1);
  }
}

void main();
