/** Makes the ClientRouter simulate transitions, as in browsers without them. */
export const removeNativeTransitions = (page) =>
  page.addInitScript(() => {
    delete Document.prototype.startViewTransition;
  });

// sessionStorage outlives a full page load, so the log covers both documents.
export function recordLifecycle(events) {
  for (const type of events) {
    document.addEventListener(type, () => {
      const log = JSON.parse(sessionStorage.getItem("lifecycle") ?? "[]");
      log.push({ type, title: document.title });
      sessionStorage.setItem("lifecycle", JSON.stringify(log));
    });
  }
}

export const readLifecycle = (page) =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem("lifecycle") ?? "[]"));

// Clicking from script avoids the hover that would make Astro prefetch.
export const followLink = (page, href) =>
  page.evaluate((target) => {
    const link = document.createElement("a");
    link.href = target;
    document.body.append(link);
    link.click();
  }, href);
