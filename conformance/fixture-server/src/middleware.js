import { defineMiddleware, sequence } from "astro:middleware";
import { record } from "./lib/journal.js";

const TARGET = "/middleware/target";

const traced = (name) =>
  defineMiddleware(async (context, next) => {
    const { request, url } = context;
    if (!url.pathname.startsWith("/middleware")) return next();
    const trace = (entry) => record(request.headers.get("x-key"), entry);
    const [planned, behaviour] = (request.headers.get("x-plan") ?? "").split(
      ":"
    );
    // context.rewrite() runs this again, so it must not rewrite the target.
    const proceed = () => {
      if (planned === name && url.pathname !== TARGET) {
        if (behaviour === "next-path") return next(TARGET);
        if (behaviour === "context-rewrite") return context.rewrite(TARGET);
      }
      return next();
    };
    trace(`${name}:in${url.pathname === TARGET ? "@target" : ""}`);
    if (planned === name) {
      switch (behaviour) {
        case "respond":
          return new Response(name);
        case "throw":
          throw new Error("middleware failed on purpose");
        case "catch":
          try {
            return await next();
          } catch {
            trace(`${name}:caught`);
            return new Response(name);
          }
        case "twice":
          await next();
          break;
        case "unawaited":
          next();
          trace(`${name}:out`);
          return;
      }
    }
    const response = await proceed();
    trace(response ? `${name}:out` : `${name}:out-without-response`);
    return response;
  });

export const onRequest = sequence(traced("a"), traced("b"), traced("c"));
