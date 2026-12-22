import { chromium } from "playwright-core";

export async function launchBrowser() {
  const failures = [];
  for (const channel of ["chrome", "msedge"]) {
    try {
      return await chromium.launch({ channel });
    } catch (error) {
      failures.push(error);
    }
  }
  throw new AggregateError(
    failures,
    `conformance needs Google Chrome or Microsoft Edge installed\n${failures.map(({ message }) => message).join("\n")}`
  );
}

/** Opens a page in its own context, so scenarios can run side by side. */
export async function withPage(browser, options, scenario) {
  const context = await browser.newContext(options);
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    return await scenario(page);
  } finally {
    await context.close();
  }
}
