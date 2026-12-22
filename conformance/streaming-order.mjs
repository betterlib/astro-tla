async function readUntilBroken(response) {
  let html = "";
  const decoder = new TextDecoder();
  try {
    for await (const chunk of response.body) {
      html += decoder.decode(chunk, { stream: true });
    }
  } catch {
    // The server broke the stream off; what arrived so far is the result.
  }
  return html;
}

const partsIn = (html) =>
  [...html.matchAll(/data-part="(\w+)" data-settled="(\d)"/g)]
    .map(([, name, settled]) => `${name}:${settled}`)
    .join(" ");

/** Checks the StreamingOrder contract against the adapter server. */
export async function checkStreamingOrder(origin, expect) {
  const request = (query) =>
    fetch(`${origin}/stream${query}`, { redirect: "manual" });

  const complete = await request("?mode=reversed");
  expect(
    "components that settle in reverse still stream in document order",
    complete.status === 200 &&
      partsIn(await complete.text()) === "first:3 second:2 third:1"
  );

  const redirected = await request("?mode=page-redirect");
  expect(
    "a redirect from the page frontmatter sends no component HTML",
    redirected.status === 302 &&
      redirected.headers.get("location") === "/" &&
      partsIn(await redirected.text()) === ""
  );

  for (const mode of ["component-throw", "component-redirect"]) {
    const broken = await request(`?mode=${mode}`);
    const html = await readUntilBroken(broken);
    expect(
      `a ${mode.replace("-", " ")} breaks the stream off without changing the status`,
      broken.status === 200 &&
        !broken.headers.has("location") &&
        partsIn(html) === "first:1" &&
        !html.includes("</html>")
    );
  }
}
