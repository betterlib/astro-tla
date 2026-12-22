---
name: astro-tla
description: Check Astro island hydration, server island, and view transition behaviour against bounded TLA+ models and public contracts. Use when debugging hydration timing, lost clicks before hydration, server island fallback or swap issues, or view transition event ordering in an Astro project.
---

# astro-tla

Bounded TLA+ models, public contracts, and conformance checks for Astro behaviour.

## Workflow

1. Run `npx astro-tla find` to list contracts.
2. Run `npx astro-tla explain <contract-id>` for the guarantees, non-guarantees, and model bound.
3. Run `npx astro-tla check` to model-check every contract.
4. When a contract and the observed Astro behaviour disagree, record the Astro version, the directive or lifecycle involved, and a minimal reproduction before changing the model. The model may be wrong, or Astro may have changed.

## Contracts

- `island-hydration`: hydration only after the directive trigger fires; no directive means no hydration; `client:only` ships no server-rendered HTML; clicks before hydration are not handled by the island, and every click after it is.
- `server-island`: the cached shell holds fallback content only; a visitor never sees another visitor's island content; the island becomes visible only after a successful render; fallback stays visible until the swap.
- `view-transition`: lifecycle events fire in order; the swap happens only after preparation; a superseded navigation never swaps and leaves island state untouched; `preventDefault()` on before-preparation causes a full page load that resets every island, persisted ones included; a persisted island keeps its state across the swap while a plain island is recreated.

## Limits

A passing check covers the stated bound only. Read each contract's non-guarantees before relying on it. Conformance is pinned to a specific Astro version; check `contracts/catalog.json` for the pin.
