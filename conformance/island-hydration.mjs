import { withPage } from "./browser.mjs";

// Dispatched from script: a real click would scroll the island into view.
const clickAndRead = (page, name) =>
  page.evaluate(async (target) => {
    const button = document.querySelector(`[data-case="${target}"] button`);
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 100));
    return button.textContent;
  }, name);

const waitForHydration = (page, name) =>
  page.waitForSelector(`[data-case="${name}"] astro-island:not([ssr]) button`, {
    state: "attached",
  });

/** Checks the IslandHydration contract by clicking islands in a browser. */
export async function checkIslandHydration(browser, origin, expect) {
  const results = await withPage(
    browser,
    { viewport: { width: 1000, height: 600 } },
    async (page) => {
      await page.goto(`${origin}/hydration`);
      await Promise.all(
        ["load", "idle", "only"].map((name) => waitForHydration(page, name))
      );
      const immediate = [];
      for (const name of ["load", "idle", "only"]) {
        immediate.push([
          `a click on a hydrated client:${name} island is handled`,
          (await clickAndRead(page, name)) === `${name}: 1`,
        ]);
      }
      const triggered = [];
      for (const [name, trigger] of [
        [
          "visible",
          () => page.locator('[data-case="visible"]').scrollIntoViewIfNeeded(),
        ],
        ["media", () => page.setViewportSize({ width: 500, height: 600 })],
      ]) {
        const before = await clickAndRead(page, name);
        await trigger();
        await waitForHydration(page, name);
        triggered.push([
          `client:${name} loses clicks before its trigger and handles them after`,
          before === `${name}: 0` &&
            (await clickAndRead(page, name)) === `${name}: 1`,
        ]);
      }
      return [
        ...immediate,
        ...triggered,
        [
          "an island without a directive never handles a click",
          (await clickAndRead(page, "none")) === "none: 0",
        ],
      ];
    }
  );
  for (const [name, condition] of results) expect(name, condition);

  const staticHtml = await (await fetch(`${origin}/static`)).text();
  expect(
    "a page whose only component has no directive ships no script",
    staticHtml.includes("<button") && !staticHtml.includes("<script")
  );
}
