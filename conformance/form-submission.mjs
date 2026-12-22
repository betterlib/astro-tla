import { withPage } from "./browser.mjs";
import { createJournal } from "./journal.mjs";

const waitUntil = async (condition) => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (await condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("condition stayed false for 5s");
};

/** Checks the FormSubmission contract by posting forms in a real browser. */
export async function checkFormSubmission(browser, origin, expect) {
  const withForm = (style, scenario) =>
    withPage(browser, {}, async (page) => {
      const journal = createJournal(origin);
      await page.goto(`${origin}/form/${style}`, { waitUntil: "networkidle" });
      await page.fill('[name="key"]', journal.key);
      // Raw mouse input neither waits for the navigation it causes nor runs
      // script that the navigation could interrupt.
      const { x, y, width, height } = await page
        .locator("button")
        .boundingBox();
      return scenario(page, {
        submit: () => page.mouse.click(x + width / 2, y + height / 2),
        countRuns: async () => (await journal.read()).length,
        // Each style changes the query once it was answered. Waiting for the
        // navigation itself would fail when a second submit cancels the first.
        waitForAnswer: () =>
          page.waitForFunction(
            () => location.search !== "" && document.readyState === "complete"
          ),
        readResult: () => page.textContent("#result"),
      });
    });

  const reload = (style) =>
    withForm(style, async (page, form) => {
      await form.submit();
      await form.waitForAnswer();
      const answered = [await form.readResult(), await form.countRuns()];
      await page.reload();
      return [...answered, await form.readResult(), await form.countRuns()];
    });

  const double = (style) =>
    withForm(style, async (page, form) => {
      await page.fill('[name="holdFirst"]', "yes");
      await form.submit();
      await waitUntil(async () => (await form.countRuns()) === 1);
      await form.submit();
      await form.waitForAnswer();
      return [await form.readResult(), await form.countRuns()];
    });

  const lost = withForm("router", async (page, form) => {
    await page.route(/\/form\/router\/?\?/, async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      await route.fetch();
      await route.abort();
    });
    const fallback = page.waitForRequest(
      (request) => request.isNavigationRequest() && request.method() === "GET"
    );
    await form.submit();
    await fallback;
    await form.waitForAnswer();
    return [await form.readResult(), await form.countRuns()];
  });

  const [plain, redirect, router, doublePlain, doubleRouter, lostRouter] = (
    await Promise.all([
      reload("plain"),
      reload("redirect"),
      reload("router"),
      double("plain"),
      double("router"),
      lost,
    ])
  ).map((outcome) => outcome.join());

  expect(
    "reloading an answered form post runs the handler again",
    plain === "1,1,2,2"
  );
  expect(
    "a redirect after the action keeps a reload from running it again",
    redirect === "none,1,none,1"
  );
  expect(
    "with the ClientRouter a reload drops the result without a new run",
    router === "1,1,none,1"
  );
  expect(
    "submitting a plain form twice runs both and shows the latest result",
    doublePlain === "2,2"
  );
  expect(
    "submitting a ClientRouter form twice runs both and shows the latest result",
    doubleRouter === "2,2"
  );
  expect(
    "a lost ClientRouter form response loads the page without a new run",
    lostRouter === "none,1"
  );
}
