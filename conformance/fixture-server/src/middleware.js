import { defineMiddleware, sequence } from "astro:middleware";

const traced = (name) =>
  defineMiddleware(async ({ locals, url }, next) => {
    if (!url.pathname.startsWith("/middleware")) return next();
    locals.order ??= [];
    locals.order.push(`${name}:in`);
    if (url.searchParams.get("respond") === name) return new Response(name);
    const response = await next();
    locals.order.push(`${name}:out`);
    response.headers.set("x-order", locals.order.join(" "));
    return response;
  });

export const onRequest = sequence(traced("a"), traced("b"), traced("c"));
