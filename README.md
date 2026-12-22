# astro-tla

> Bounded TLA+ models, public contracts, and conformance checks for Astro behaviour.

[![npm](https://img.shields.io/npm/v/astro-tla)](https://www.npmjs.com/package/astro-tla)
[![GitHub Workflow Status](https://img.shields.io/github/actions/workflow/status/betterlib/astro-tla/ci.yml?branch=main)](https://github.com/betterlib/astro-tla/actions)
[![GitHub](https://img.shields.io/github/license/betterlib/astro-tla)](https://github.com/betterlib/astro-tla/blob/main/LICENSE)
[![Node](https://img.shields.io/node/v/astro-tla)](https://www.npmjs.com/package/astro-tla)

**Find bugs in your Astro code with bounded TLA+ models, public contracts, and conformance checks of Astro behaviour.**

Inspired by [kitten/react-tla](https://github.com/kitten/react-tla), which does the same for React. This project models the parts of Astro where ordering matters: island hydration, server islands, view transitions, middleware, actions, forms, and streaming.

## Install

```sh
npm install -D astro-tla
```

## Usage

For a quickstart, let your agent read `skills/astro-tla/SKILL.md`, or run the CLI yourself:

```sh
npx astro-tla find
npx astro-tla explain island-hydration
npx astro-tla check
```

Programmatic use:

```ts
import { checkAll, loadCatalog } from "astro-tla";

const catalog = await loadCatalog();
const results = await checkAll();
```

## Requirements

- Node.js >= 22
- Astro ^5 || ^6 || ^7 as an optional peer. The modelled features (island directives, server islands, ClientRouter) are stable since Astro 5.0, and conformance passes against 5.18.2, 6.4.8, and the pinned 7.5.3

## What this is

- **Bounded TLA+ models** in `models/`. Each model explores every interleaving of the relevant events within a stated bound, checked with [everystate](https://github.com/mattzcarey/everystate).
- **Public contracts** in `contracts/catalog.json`. Each contract says what it guarantees, what it does not guarantee, and the bound the model was checked at.
- **Conformance checks** in `conformance/` (repository only, not in the npm package). Fixture Astro projects pinned to a specific Astro version (currently 7.5.3) are built, served where needed, and compared against the model assumptions. Build output covers island directives, persist ids, and the server island shell. A headless browser covers hydration, view transitions, server island swaps, action calls, and form submissions. Requests to a running adapter server cover middleware and streaming.

A passing model check proves the property inside the stated bound. It does not prove Astro as a whole, and each contract lists its non-guarantees explicitly.

## Contracts

| Contract          | Model             | Status                                   |
| ----------------- | ----------------- | ---------------------------------------- |
| `island-hydration` | `IslandHydration` | model-checked, conformance-checked |
| `server-island` | `ServerIsland` | model-checked, conformance-checked |
| `view-transition` | `ViewTransition` | model-checked, conformance-checked |
| `navigation-sequence` | `NavigationSequence` | model-checked, conformance-checked |
| `middleware-order` | `MiddlewareOrder` | model-checked, conformance-checked |
| `middleware-next` | `MiddlewareNext` | model-checked, conformance-checked |
| `middleware-error` | `MiddlewareError` | model-checked, conformance-checked |
| `middleware-rewrite` | `MiddlewareRewrite` | model-checked, conformance-checked |
| `action-submission` | `ActionSubmission` | model-checked, conformance-checked |
| `form-submission` | `FormSubmission` | model-checked, conformance-checked |
| `streaming-order` | `StreamingOrder` | model-checked, conformance-checked |
| `streaming-nesting` | `StreamingNesting` | model-checked, conformance-checked |

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md) for details.

```sh
npm install
npm run build
npm run check:models  # model-check every contract
npm run conformance   # build and serve the fixtures with the pinned Astro (needs Chrome or Edge)
npm test
```

## License

Distributed under the [MIT License](./LICENSE).
