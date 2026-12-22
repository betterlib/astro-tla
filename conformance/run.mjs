import { execFileSync } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { checkActionSubmission } from "./action-submission.mjs";
import { withAdapterServer } from "./adapter-server.mjs";
import { launchBrowser } from "./browser.mjs";
import { checkFormSubmission } from "./form-submission.mjs";
import { checkIslandHydration } from "./island-hydration.mjs";
import { checkMiddleware } from "./middleware.mjs";
import { checkNavigationSequence } from "./navigation-sequence.mjs";
import { checkRuntimeNavigation } from "./runtime-navigation.mjs";
import { checkServerIsland } from "./server-island.mjs";
import { withStaticServer } from "./static-server.mjs";
import { checkStreamingNesting } from "./streaming-nesting.mjs";
import { checkStreamingOrder } from "./streaming-order.mjs";

const rootDir = path.dirname(
  fileURLToPath(new URL("../package.json", import.meta.url))
);
const fixtureDir = path.join(rootDir, "conformance", "fixture");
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
// The bin path moved between Astro majors; resolve it from the package.
const astroBin = path.join(
  rootDir,
  "node_modules",
  "astro",
  installed.bin.astro
);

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

// ViewTransition contract, checked against the pinned Astro build output:
// the persisted island carries the same persist id on both pages, and the
// ClientRouter bundle ships every lifecycle event the model orders.
const otherHtml = await readFile(
  path.join(fixtureDir, "dist", "other", "index.html"),
  "utf8"
);
const persistId = (page) =>
  page.match(/data-astro-transition-persist="([^"]+)"/)?.[1];
expect(
  "persisted island keeps its persist id across pages",
  persistId(html) !== undefined && persistId(html) === persistId(otherHtml)
);
const assetNames = await readdir(path.join(fixtureDir, "dist", "_astro"));
const routerAsset = assetNames.find((name) => name.startsWith("ClientRouter"));
const routerBundle = routerAsset
  ? await readFile(path.join(fixtureDir, "dist", "_astro", routerAsset), "utf8")
  : "";
for (const event of [
  "astro:before-preparation",
  "astro:after-preparation",
  "astro:before-swap",
  "astro:after-swap",
  "astro:page-load",
]) {
  expect(`ClientRouter ships ${event}`, routerBundle.includes(event));
}

// ServerIsland contract: build the adapter fixture, serve it, and check
// the shell, the fallback, and the deferred island response.
const serverFixtureDir = path.join(rootDir, "conformance", "fixture-server");
execFileSync(process.execPath, [astroBin, "build"], {
  cwd: serverFixtureDir,
  stdio: "inherit",
});

const shell = await readFile(
  path.join(serverFixtureDir, "dist", "client", "index.html"),
  "utf8"
);
expect(
  "server island shell ships fallback content",
  shell.includes('data-greeting="fallback"')
);
expect(
  "server island shell contains no personalised content",
  !shell.includes('data-greeting="personalised"')
);
expect(
  "server island swap is guarded on a successful HTML response",
  shell.includes("r.status !== 200")
);

const islandUrl = shell.match(/fetch\(["']([^"']+\/[^"']*)["']/)?.[1];
expect("server island shell fetches its island route", Boolean(islandUrl));

const browser = await launchBrowser();
try {
  await withStaticServer(path.join(fixtureDir, "dist"), async (origin) => {
    await checkIslandHydration(browser, origin, expect);
    for (const native of [true, false]) {
      await checkRuntimeNavigation(browser, origin, expect, { native });
      await checkNavigationSequence(browser, origin, expect, { native });
    }
  });
  await withAdapterServer(
    path.join(serverFixtureDir, "dist", "server", "entry.mjs"),
    async (origin) => {
      if (islandUrl) {
        const response = await fetch(`${origin}${islandUrl}`, {
          headers: { cookie: "name=senpai" },
        });
        const islandHtml = await response.text();
        expect(
          "server island route renders personalised content on demand",
          response.status === 200 &&
            (response.headers.get("content-type") ?? "").includes(
              "text/html"
            ) &&
            islandHtml.includes('data-greeting="personalised"') &&
            islandHtml.includes("Hello, senpai!")
        );
      }
      await checkServerIsland(browser, origin, expect);
      await checkMiddleware(origin, expect);
      await checkActionSubmission(browser, origin, expect);
      await checkFormSubmission(browser, origin, expect);
      await checkStreamingOrder(origin, expect);
      await checkStreamingNesting(origin, expect);
    }
  );
} finally {
  await browser.close();
}

if (failures > 0) {
  console.error(`conformance: ${failures} failure(s)`);
  process.exit(1);
}
console.log("conformance: all checks passed");
