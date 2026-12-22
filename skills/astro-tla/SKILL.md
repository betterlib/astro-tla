---
name: astro-tla
description: Check Astro island hydration, server island, view transition, middleware, action, and streaming behaviour against bounded TLA+ models and public contracts. Use when debugging hydration timing, lost clicks before hydration, server island fallback or swap issues, view transition event ordering, persisted island state across navigations, middleware order, errors or rewrites, double-submitted actions or forms resent on reload, slow nested components, or redirects and errors in streamed pages in an Astro project.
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
- `navigation-sequence`: persisted state survives any number of navigations between pages that have the island, and is dropped by a page without it; a navigation started during a swap does not cancel that swap.
- `middleware-order`: middleware runs in `sequence()` order and unwinds in reverse; responding without `next()` skips later middleware and the page.
- `middleware-next`: every `next()` call renders the page again; without `await`, the code after it does not wait for the page; a middleware that returns nothing gives `undefined` to the one around it.
- `middleware-error`: when the page throws, every middleware runs a second time for `500.astro`, and the code after `await next()` is skipped; catch the error in middleware to prevent both.
- `middleware-rewrite`: `next(path)` continues with the remaining middleware; `context.rewrite(path)` runs all middleware again from the first, so guard against rewriting twice.
- `action-submission`: identical calls each run the handler, so a double click runs it twice; each call gets its own result; a rejected call may still have run.
- `form-submission`: reloading an answered form post runs the handler again unless the page redirects after success or uses the ClientRouter; a submission whose response was lost or replaced may still have run.
- `streaming-order`: component HTML arrives in document order; the status is final once the page frontmatter finished, so redirect there and not in a component.
- `streaming-nesting`: nested and slotted components start only after the parent's frontmatter, so their waits add up; an expression directly in a slot is evaluated even when the slot is not rendered, a component is not.

## Limits

A passing check covers the stated bound only. Read each contract's non-guarantees before relying on it. Conformance is pinned to a specific Astro version; check `contracts/catalog.json` for the pin.
