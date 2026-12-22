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

export interface ModelCheck {
  model: string;
  status: string;
  ok: boolean;
  /** Name of the violated invariant or property, when one failed. */
  name?: string;
  message?: string;
  generated: number;
  distinct: number;
  depth: number;
  /** Action names along the counterexample trace, when one was found. */
  trace?: string[];
}

export interface ModelResult extends ModelCheck {
  contract: string;
}

export async function loadCatalog(): Promise<Catalog> {
  const text = await readFile(
    path.join(rootDir, "contracts", "catalog.json"),
    "utf8"
  );
  return JSON.parse(text) as Catalog;
}

const MODEL_NAME = /^[A-Za-z][A-Za-z0-9]*$/;

export async function checkModel(modelName: string): Promise<ModelCheck> {
  if (!MODEL_NAME.test(modelName)) {
    throw new Error(`invalid model name: ${modelName}`);
  }
  const [source, config] = await Promise.all([
    readFile(path.join(rootDir, "models", `${modelName}.tla`), "utf8"),
    readFile(path.join(rootDir, "models", `${modelName}.cfg`), "utf8"),
  ]);
  const { result } = check({
    root: modelName,
    modules: { [modelName]: source },
    config,
  });
  return {
    model: modelName,
    status: result.status,
    ok: result.status === "ok",
    name: result.name,
    message: result.message,
    generated: result.generated,
    distinct: result.distinct,
    depth: result.depth,
    trace: result.trace?.map((step) => step.action?.name ?? "(init)"),
  };
}

export async function checkAll(): Promise<ModelResult[]> {
  const catalog = await loadCatalog();
  const results: ModelResult[] = [];
  for (const contract of catalog.contracts) {
    const detail = await checkModel(contract.model);
    results.push({ contract: contract.id, ...detail });
  }
  return results;
}
