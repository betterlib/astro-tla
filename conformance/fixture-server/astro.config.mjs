import { defineConfig } from "astro/config";
import node from "@astrojs/node";

export default defineConfig({
  adapter: node({ mode: "standalone" }),
  // Without it, Astro ignores the Host header, and the origin check rejects
  // form posts that carry no Sec-Fetch-Site header.
  security: { allowedDomains: [{ hostname: "127.0.0.1" }] },
});
