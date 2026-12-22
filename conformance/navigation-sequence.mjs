import { withPage } from "./browser.mjs";
import {
  followLink,
  readLifecycle,
  recordLifecycle,
  removeNativeTransitions,
} from "./navigation.mjs";

const TITLES = {
  "/": "astro-tla conformance fixture",
  "/other": "astro-tla conformance fixture other",
  "/bare": "astro-tla conformance fixture bare",
};
const PERSISTED = '[data-case="persist"] astro-island:not([ssr]) button';

/** Checks the NavigationSequence contract with several navigations in a row. */
export async function checkNavigationSequence(
  browser,
  origin,
  expect,
  { native }
) {
  const withClickedPage = (scenario) =>
    withPage(browser, {}, async (page) => {
      if (!native) await removeNativeTransitions(page);
      await page.addInitScript(recordLifecycle, ["astro:page-load"]);
      await page.goto(origin);
      await page.waitForSelector(PERSISTED);
      await page.click(PERSISTED);
      // A full page load would lose this and reset the island by itself.
      await page.evaluate(() => {
        window.sameDocument = true;
      });
      return scenario(page);
    });

  const settledPages = async (page) =>
    (await readLifecycle(page)).map(({ title }) => title);

  const arrive = async (page, path, navigate) => {
    const loads = (await settledPages(page)).length;
    await navigate();
    await page.waitForFunction(
      ([title, before]) =>
        document.title === title &&
        JSON.parse(sessionStorage.getItem("lifecycle")).length > before,
      [TITLES[path], loads]
    );
  };
  const visit = (page, path) =>
    arrive(page, path, () => followLink(page, path));
  const readCount = async (page) => {
    await page.waitForSelector(PERSISTED);
    return page.textContent(PERSISTED);
  };
  const stayedInDocument = (page) =>
    page.evaluate(() => window.sameDocument === true);

  const persisted = withClickedPage(async (page) => {
    await visit(page, "/other");
    await page.click(PERSISTED);
    await visit(page, "/");
    const forward = await readCount(page);
    await arrive(page, "/other", () => page.evaluate(() => history.back()));
    const back = await readCount(page);
    return [
      "persisted state survives navigations, history traversal included",
      forward === "persist: 2" &&
        back === "persist: 2" &&
        (await stayedInDocument(page)),
    ];
  });

  const dropped = withClickedPage(async (page) => {
    await visit(page, "/bare");
    await visit(page, "/");
    return [
      "a page without the island drops its persisted state",
      (await readCount(page)) === "persist: 0" &&
        (await stayedInDocument(page)),
    ];
  });

  const swaps = ["astro:before-swap", "astro:after-swap"].map((type) =>
    withClickedPage(async (page) => {
      const loads = (await settledPages(page)).length;
      await page.evaluate((startAt) => {
        document.addEventListener(
          startAt,
          () => {
            const link = document.createElement("a");
            link.href = "/bare";
            document.body.append(link);
            link.click();
          },
          { once: true }
        );
      }, type);
      await arrive(page, "/bare", () => followLink(page, "/other"));
      const settled = (await settledPages(page)).slice(loads);
      return [
        `a navigation started at ${type} swaps in after the running one`,
        settled.join() === [TITLES["/other"], TITLES["/bare"]].join(),
      ];
    })
  );

  const suffix = native ? "" : " (simulated transitions)";
  for (const [name, condition] of await Promise.all([
    persisted,
    dropped,
    ...swaps,
  ])) {
    expect(`${name}${suffix}`, condition);
  }
}
