#!/usr/bin/env bash
set -euo pipefail

npm run ci
npm run typecheck
npm run test
npm run build
npm run check:models
npm run conformance
