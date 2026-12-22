import { withPage } from "./browser.mjs";

const visit = (browser, origin, name, arrange = async () => {}) =>
  withPage(browser, {}, async (page) => {
    await page
      .context()
      .addCookies([{ name: "name", value: name, url: origin }]);
    await arrange(page);
    const answered = page.waitForResponse("**/_server-islands/**");
    await page.goto(origin);
    await answered;
    await page.waitForTimeout(200);
    return page.locator("[data-greeting]").allTextContents();
  });

/** Checks the ServerIsland contract with two visitors and a failed render. */
export async function checkServerIsland(browser, origin, expect) {
  const [ada, bob, failed] = await Promise.all([
    visit(browser, origin, "ada"),
    visit(browser, origin, "bob"),
    visit(browser, origin, "eve", (page) =>
      page.route("**/_server-islands/**", (route) =>
        route.fulfill({
          status: 500,
          contentType: "text/html",
          body: '<p data-greeting="error">broken</p>',
        })
      )
    ),
  ]);
  expect(
    "each visitor sees their own server island in place of the fallback",
    ada.join() === "Hello, ada!" && bob.join() === "Hello, bob!"
  );
  expect(
    "the fallback stays after a failed server island render",
    failed.join() === "Hello!"
  );
}
