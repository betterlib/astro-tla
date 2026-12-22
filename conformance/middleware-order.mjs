/** Checks the MiddlewareOrder contract against the adapter server. */
export async function checkMiddlewareOrder(origin, expect) {
  const order = async (query) => {
    const response = await fetch(`${origin}/middleware${query}`);
    await response.arrayBuffer();
    return response.headers.get("x-order");
  };
  expect(
    "middleware runs in sequence order and unwinds in reverse",
    (await order("")) === "a:in b:in c:in page c:out b:out a:out"
  );
  expect(
    "a middleware that responds itself skips the rest and the page",
    (await order("?respond=b")) === "a:in b:in a:out"
  );
}
