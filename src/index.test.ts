import { access, readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { checkAll, checkModel, loadCatalog } from "./index.js";

const readRepoFile = (relative: string) =>
  readFile(new URL(`../${relative}`, import.meta.url), "utf8");

describe("catalog", () => {
  it("has exactly the documented keys", async () => {
    const catalog = await loadCatalog();
    expect(Object.keys(catalog).sort()).toEqual(["astroPin", "contracts"]);
    expect(catalog.astroPin).toMatch(/^\d+\.\d+\.\d+$/);
    for (const contract of catalog.contracts) {
      expect(Object.keys(contract).sort(), contract.id).toEqual([
        "bounds",
        "guarantees",
        "id",
        "model",
        "nonGuarantees",
        "status",
        "title",
      ]);
    }
  });

  it("lists contracts with bounds, guarantees, and non-guarantees", async () => {
    const catalog = await loadCatalog();
    expect(catalog.contracts.length).toBeGreaterThanOrEqual(3);
    for (const contract of catalog.contracts) {
      expect(contract.bounds.length, contract.id).toBeGreaterThan(0);
      expect(contract.guarantees.length, contract.id).toBeGreaterThan(0);
      expect(contract.nonGuarantees.length, contract.id).toBeGreaterThan(0);
      for (const line of [...contract.guarantees, ...contract.nonGuarantees]) {
        expect(line.trim().length, contract.id).toBeGreaterThan(0);
      }
    }
  });

  it("uses unique ids and models that exist on disk", async () => {
    const catalog = await loadCatalog();
    const ids = catalog.contracts.map((c) => c.id);
    const models = catalog.contracts.map((c) => c.model);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(models).size).toBe(models.length);
    for (const model of models) {
      for (const extension of ["tla", "cfg"]) {
        await expect(
          access(new URL(`../models/${model}.${extension}`, import.meta.url))
        ).resolves.toBeUndefined();
      }
    }
  });

  it("matches the contract table in the README", async () => {
    const catalog = await loadCatalog();
    const readme = await readRepoFile("README.md");
    const rows = [
      ...readme.matchAll(
        /^\|\s*`([^`]+)`\s*\|\s*`([^`]+)`\s*\|\s*([^|]+?)\s*\|$/gm
      ),
    ].map(([, id, model, status]) => ({ id, model, status }));
    expect(rows).toEqual(
      catalog.contracts.map(({ id, model, status }) => ({ id, model, status }))
    );
  });

  it("lists every contract in the skill", async () => {
    const catalog = await loadCatalog();
    const skill = await readRepoFile("skills/astro-tla/SKILL.md");
    const listed = [...skill.matchAll(/^- `([^`]+)`:/gm)].map(([, id]) => id);
    expect(listed).toEqual(catalog.contracts.map((c) => c.id));
  });
});

describe("models", () => {
  it("every model checks clean at its stated bound", async () => {
    const results = await checkAll();
    for (const result of results) {
      expect(result.ok, `${result.model}: ${result.status}`).toBe(true);
      expect(result.distinct).toBeGreaterThan(0);
    }
  });
});

describe("checkModel", () => {
  it("rejects model names that are not plain identifiers", async () => {
    await expect(checkModel("../package")).rejects.toThrow(
      "invalid model name"
    );
    await expect(checkModel("")).rejects.toThrow("invalid model name");
  });
});
