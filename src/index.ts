import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { check } from "everystate";

const rootDir = path.dirname(
  fileURLToPath(new URL("../package.json", import.meta.url))
);

export interface Contract {
  id: string;
  title: string;
  model: string;
  status: string;
  guarantees: string[];
  nonGuarantees: string[];
  bounds: string;
}

export interface Catalog {
  astroPin: string;
  contracts: Contract[];
}

export interface ModelResult {
  contract: string;
  model: string;
  status: string;
  ok: boolean;
}

export async function loadCatalog(): Promise<Catalog> {
  const text = await readFile(
    path.join(rootDir, "contracts", "catalog.json"),
    "utf8"
  );
  return JSON.parse(text) as Catalog;
}

export async function checkModel(modelName: string): Promise<string> {
  const [source, config] = await Promise.all([
    readFile(path.join(rootDir, "models", `${modelName}.tla`), "utf8"),
    readFile(path.join(rootDir, "models", `${modelName}.cfg`), "utf8"),
  ]);
  const { result } = check({
    root: modelName,
    modules: { [modelName]: source },
    config,
  });
  return result.status;
}

export async function checkAll(): Promise<ModelResult[]> {
  const catalog = await loadCatalog();
  const results: ModelResult[] = [];
  for (const contract of catalog.contracts) {
    const status = await checkModel(contract.model);
    results.push({
      contract: contract.id,
      model: contract.model,
      status,
      ok: status === "ok" || status === "success",
    });
  }
  return results;
}
