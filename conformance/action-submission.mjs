import { withPage } from "./browser.mjs";

/** Checks the ActionSubmission contract through the generated client. */
export async function checkActionSubmission(browser, origin, expect) {
  await withPage(browser, {}, async (page) => {
    await page.goto(`${origin}/actions`);
    await page.waitForFunction(() => "actions" in window);
    // Astro 5 treats a call without an argument as a form post, which its
    // origin check rejects for the 127.0.0.1 host used here.
    const countRuns = () =>
      page.evaluate(async () => (await window.actions.countRuns({})).data);

    const double = await page.evaluate(() =>
      Promise.all([
        window.actions.meet({ label: "same" }),
        window.actions.meet({ label: "same" }),
      ])
    );
    expect(
      "identical concurrent action calls each run the handler",
      double
        .map(({ data }) => data?.run)
        .sort()
        .join() === "1,2" && (await countRuns()) === 2
    );

    const reordered = await page.evaluate(async () => {
      const resolved = [];
      const call = async (label, waitFor) => {
        const { data } = await window.actions.answerAfter({ label, waitFor });
        resolved.push(`${label}=${data?.label}`);
      };
      await Promise.all([call("first", "second"), call("second")]);
      return resolved;
    });
    expect(
      "an action call answered out of order still gets its own result",
      reordered.join() === "second=second,first=first"
    );

    const before = await countRuns();
    await page.route(/\/_actions\/record/, async (route) => {
      await route.fetch();
      await route.abort();
    });
    const outcome = await page.evaluate(() =>
      window.actions.record({}).then(
        () => "resolved",
        () => "rejected"
      )
    );
    expect(
      "an action call whose response is lost rejects without a retry",
      outcome === "rejected" && (await countRuns()) === before + 1
    );
  });
}
