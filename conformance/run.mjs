import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const rootDir = path.dirname(
  fileURLToPath(new URL("../package.json", import.meta.url))
);
const fixtureDir = path.join(rootDir, "conformance", "fixture");
const astroBin = path.join(
  rootDir,
  "node_modules",
  "astro",
  "bin",
  "astro.mjs"
);

// The fixture must build with the Astro version the contracts pin.
const catalog = JSON.parse(
  await readFile(path.join(rootDir, "contracts", "catalog.json"), "utf8")
);
const installed = JSON.parse(
  await readFile(
    path.join(rootDir, "node_modules", "astro", "package.json"),
    "utf8"
  )
);
if (installed.version !== catalog.astroPin) {
  console.error(
    `conformance: installed astro ${installed.version} != pinned ${catalog.astroPin}`
  );
  process.exit(1);
}
console.log(`conformance: astro ${installed.version} (pinned)`);

execFileSync(process.execPath, [astroBin, "build"], {
  cwd: fixtureDir,
  stdio: "inherit",
});

const html = await readFile(
  path.join(fixtureDir, "dist", "index.html"),
  "utf8"
);

function section(name) {
  const match = html.match(new RegExp(`data-case="${name}"`));
  if (!match) throw new Error(`missing fixture section: ${name}`);
  const start = match.index;
  const next = html.indexOf('data-case="', start + 1);
  return html.slice(start, next === -1 ? undefined : next);
}

let failures = 0;
function expect(name, condition) {
  console.log(`${condition ? "ok  " : "FAIL"} ${name}`);
  if (!condition) failures += 1;
}

// IslandHydration contract, checked against the pinned Astro build output.
for (const directive of ["load", "idle", "visible", "media"]) {
  const part = section(directive);
  expect(
    `client:${directive} ships an astro-island with ssr HTML`,
    part.includes("<astro-island") &&
      part.includes(`client="${directive}"`) &&
      part.includes("<button")
  );
}

const only = section("only");
expect(
  "client:only ships an astro-island without server-rendered component HTML",
  only.includes("<astro-island") &&
    only.includes('client="only"') &&
    !only.includes("<button")
);

const none = section("none");
expect(
  "no directive ships plain HTML with no astro-island",
  !none.includes("<astro-island") && none.includes("<button")
);

if (failures > 0) {
  console.error(`conformance: ${failures} failure(s)`);
  process.exit(1);
}
console.log("conformance: all checks passed");
