import { withPage } from "./browser.mjs";

const FIXTURE_TITLE = "astro-tla conformance fixture";
const OTHER_TITLE = "astro-tla conformance fixture other";
const LIFECYCLE = [
  "astro:before-preparation",
  "astro:after-preparation",
  "astro:before-swap",
  "astro:after-swap",
  "astro:page-load",
];
// sessionStorage outlives a full page load, so the log covers both documents.
function recordLifecycle(events) {
  for (const type of events) {
    document.addEventListener(type, () => {
      const log = JSON.parse(sessionStorage.getItem("lifecycle") ?? "[]");
      log.push({ type, title: document.title });
      sessionStorage.setItem("lifecycle", JSON.stringify(log));
    });
  }
}

const readLifecycle = (page) =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem("lifecycle") ?? "[]"));

const readCounters = async (page) => ({
  persisted: await page.textContent('[data-case="persist"] button'),
  plain: await page.textContent('[data-case="load"] button'),
});

const waitForHydration = (page) =>
  page.waitForFunction(() =>
    ["persist", "load"].every((name) =>
      document.querySelector(
        `[data-case="${name}"] astro-island:not([ssr]) button`
      )
    )
  );

// Clicking from script avoids the hover that would make Astro prefetch.
const followLink = (page, href) =>
  page.evaluate((target) => {
    const link = document.createElement("a");
    link.href = target;
    document.body.append(link);
    link.click();
  }, href);

const same = (actual, expected) =>
  JSON.stringify(actual) === JSON.stringify(expected);

const CLICKED = { persisted: "persist: 2", plain: "load: 1" };
const RESET = { persisted: "persist: 0", plain: "load: 0" };

/** Checks the ViewTransition contract by navigating in a real browser. */
export async function checkRuntimeNavigation(browser, origin, expect) {
  const withClickedPage = (scenario) =>
    withPage(browser, {}, async (page) => {
      await page.addInitScript(recordLifecycle, LIFECYCLE);
      await page.goto(origin);
      await waitForHydration(page);
      await page.click('[data-case="persist"] button');
      await page.click('[data-case="persist"] button');
      await page.click('[data-case="load"] button');
      await page.waitForFunction(
        () =>
          document.querySelector('[data-case="load"] button').textContent ===
            "load: 1" &&
          document.querySelector('[data-case="persist"] button').textContent ===
            "persist: 2"
      );
      await page.evaluate(() => sessionStorage.removeItem("lifecycle"));
      return scenario(page);
    });

  const waitForOtherPage = async (page) => {
    await page.waitForFunction(
      (title) =>
        document.title === title &&
        JSON.parse(sessionStorage.getItem("lifecycle") ?? "[]").at(-1)?.type ===
          "astro:page-load",
      OTHER_TITLE
    );
    await waitForHydration(page);
  };

  const completed = () =>
    withClickedPage(async (page) => {
      await followLink(page, "/other");
      await waitForOtherPage(page);
      const log = await readLifecycle(page);
      return [
        [
          "navigation fires the lifecycle events in order",
          same(
            log.map(({ type }) => type),
            LIFECYCLE
          ),
        ],
        [
          "the page is swapped between before-swap and after-swap",
          same(
            log.map(({ title }) => title),
            [
              FIXTURE_TITLE,
              FIXTURE_TITLE,
              FIXTURE_TITLE,
              OTHER_TITLE,
              OTHER_TITLE,
            ]
          ),
        ],
        [
          "the swap keeps persisted state and recreates the plain island",
          same(await readCounters(page), {
            persisted: CLICKED.persisted,
            plain: RESET.plain,
          }),
        ],
      ];
    });

  // The second navigation stays pending, so any swap seen here could only
  // come from the superseded first one.
  const superseded = (supersedeAt) =>
    withClickedPage(async (page) => {
      const secondHeld = page.waitForRequest("**/other?second");
      await page.route("**/other?second", () => {});
      if (supersedeAt === "astro:before-preparation") {
        const firstHeld = page.waitForRequest("**/other?first");
        const firstAborted = page.waitForEvent("requestfailed", (request) =>
          request.url().endsWith("/other?first")
        );
        await page.route("**/other?first", () => {});
        await followLink(page, "/other?first");
        await firstHeld;
        await followLink(page, "/other?second");
        await firstAborted;
      } else {
        await page.evaluate((type) => {
          document.addEventListener(
            type,
            () => {
              const link = document.createElement("a");
              link.href = "/other?second";
              document.body.append(link);
              link.click();
            },
            { once: true }
          );
        }, supersedeAt);
        await followLink(page, "/other?first");
      }
      await secondHeld;
      // Long enough for a wrongly surviving navigation to reach its swap.
      await page.waitForTimeout(300);
      const types = (await readLifecycle(page)).map(({ type }) => type);
      return [
        [
          `a navigation superseded after ${supersedeAt} never swaps`,
          (await page.title()) === FIXTURE_TITLE &&
            types.includes(supersedeAt) &&
            types.filter((type) => type === "astro:before-preparation")
              .length === 2 &&
            !types.includes("astro:before-swap"),
        ],
        [
          `a navigation superseded after ${supersedeAt} keeps island state`,
          same(await readCounters(page), CLICKED),
        ],
      ];
    });

  const fullPageLoad = (cause, arrange) =>
    withClickedPage(async (page) => {
      await arrange(page);
      await followLink(page, "/other");
      await waitForOtherPage(page);
      const types = (await readLifecycle(page)).map(({ type }) => type);
      return [
        [
          `${cause} falls back to a full page load without a swap`,
          same(types, ["astro:before-preparation", "astro:page-load"]),
        ],
        [
          `${cause} resets persisted and plain islands`,
          same(await readCounters(page), RESET),
        ],
      ];
    });

  const results = await Promise.all([
    completed(),
    superseded("astro:before-preparation"),
    superseded("astro:after-preparation"),
    fullPageLoad("preventDefault() on before-preparation", (page) =>
      page.evaluate(() =>
        document.addEventListener("astro:before-preparation", (event) =>
          event.preventDefault()
        )
      )
    ),
    fullPageLoad("a failed page fetch", (page) =>
      page.route("**/other", (route) =>
        route.request().resourceType() === "fetch"
          ? route.abort()
          : route.continue()
      )
    ),
  ]);
  for (const [name, condition] of results.flat()) expect(name, condition);
}
