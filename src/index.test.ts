import { describe, expect, it } from "vitest";
import { checkAll, checkModel, loadCatalog } from "./index.js";

describe("catalog", () => {
  it("lists contracts with bounds and non-guarantees", async () => {
    const catalog = await loadCatalog();
    expect(catalog.contracts.length).toBeGreaterThanOrEqual(3);
    for (const contract of catalog.contracts) {
      expect(contract.bounds.length).toBeGreaterThan(0);
      expect(contract.nonGuarantees.length).toBeGreaterThan(0);
    }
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
