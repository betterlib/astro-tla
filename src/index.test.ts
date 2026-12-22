import { describe, expect, it } from "vitest";
import { checkAll, loadCatalog } from "./index.js";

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
    }
  });
});
