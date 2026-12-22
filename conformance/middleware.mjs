import { createJournal } from "./journal.mjs";

/** Checks the four middleware contracts against the adapter server. */
export async function checkMiddleware(origin, expect) {
  const run = async (plan, headers) => {
    const journal = createJournal(origin);
    const response = await fetch(`${origin}/middleware`, {
      headers: { "x-key": journal.key, "x-plan": plan, ...headers },
    });
    const body = await response.text();
    return {
      status: response.status,
      body,
      trace: (await journal.read()).join(" "),
    };
  };
  const pageThrows = { "x-page-throws": "true" };

  // MiddlewareOrder
  expect(
    "middleware runs in sequence order and unwinds in reverse",
    (await run("")).trace === "a:in b:in c:in page c:out b:out a:out"
  );
  expect(
    "a middleware that responds itself skips the rest and the page",
    (await run("b:respond")).trace === "a:in b:in a:out"
  );

  // MiddlewareNext
  expect(
    "calling next() twice runs the later middleware and the page twice",
    (await run("b:twice")).trace ===
      "a:in b:in c:in page c:out c:in page c:out b:out a:out"
  );
  // Astro versions differ in whether the outer middleware or the page is next.
  const unawaited = await run("b:unawaited");
  expect(
    "code after next() without await does not wait for the page",
    /\bb:out .*\bpage\b/.test(unawaited.trace)
  );
  expect(
    "a middleware that returns nothing gives undefined to the one around it",
    unawaited.trace.includes("a:out-without-response")
  );
  expect(
    "a middleware that returns nothing still answers with the page",
    unawaited.status === 200 && unawaited.body.includes("<p>page</p>")
  );

  // MiddlewareError
  const pageError = await run("", pageThrows);
  expect(
    "a page error runs every middleware again for the error page",
    pageError.trace ===
      "a:in b:in c:in page a:in b:in c:in 500 c:out b:out a:out"
  );
  expect(
    "a page error answers with status 500 and the error page",
    pageError.status === 500 && pageError.body.includes("<p>error page</p>")
  );
  const middlewareError = await run("b:throw");
  expect(
    "a middleware that throws twice is left out of the error page",
    middlewareError.status === 500 &&
      middlewareError.body.includes("<p>error page</p>") &&
      middlewareError.trace === "a:in b:in a:in b:in 500"
  );
  const caught = await run("b:catch", pageThrows);
  expect(
    "catching the error from next() prevents the error page and the rerun",
    caught.status === 200 &&
      caught.trace === "a:in b:in c:in page b:caught a:out"
  );

  // MiddlewareRewrite
  const nextPath = await run("b:next-path");
  expect(
    "next(path) continues with the remaining middleware",
    nextPath.body.includes("<p>target</p>") &&
      nextPath.trace === "a:in b:in c:in@target target c:out b:out a:out"
  );
  const rewritten = await run("b:context-rewrite");
  expect(
    "context.rewrite(path) runs every middleware again",
    rewritten.body.includes("<p>target</p>") &&
      rewritten.trace ===
        "a:in b:in a:in@target b:in@target c:in@target target c:out b:out a:out b:out a:out"
  );
}
