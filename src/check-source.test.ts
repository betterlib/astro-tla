import { expect, it } from "vitest";
import { checkSource } from "./check-source.js";

it("reports the state after every step of a counterexample", () => {
  const source = [
    "---- MODULE Counter ----",
    "EXTENDS Naturals",
    "VARIABLES count, limit",
    "Init == count = 0 /\\ limit = 5",
    "Increment == count' = count + 1 /\\ UNCHANGED limit",
    "Spec == Init /\\ [][Increment]_<<count, limit>>",
    "Small == count < 2",
    "====",
  ].join("\n");
  const result = checkSource(
    "Counter",
    source,
    "SPECIFICATION Spec\nINVARIANT Small\n"
  );
  expect(result).toMatchObject({ ok: false, name: "Small" });
  expect(result.trace).toEqual([
    { action: null, state: { count: "0", limit: "5" } },
    { action: "Increment", state: { count: "1", limit: "5" } },
    { action: "Increment", state: { count: "2", limit: "5" } },
  ]);
});
