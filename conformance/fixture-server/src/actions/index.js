import { defineAction } from "astro:actions";
import { createGates } from "../lib/gates.js";

const gates = createGates();
let runs = 0;

export const server = {
  countRuns: defineAction({ handler: () => runs }),
  record: defineAction({ handler: () => ({ run: ++runs }) }),
  // Answers only once two calls are in, so merged calls would time out.
  meet: defineAction({
    handler: async () => {
      const run = ++runs;
      if (run === 2) gates.open("both-in");
      await gates.waitFor("both-in");
      return { run };
    },
  }),
  answerAfter: defineAction({
    handler: async ({ label, waitFor }) => {
      if (waitFor) await gates.waitFor(waitFor);
      // Leaves time for this answer to arrive before the one waiting on it.
      setTimeout(() => gates.open(label), 200);
      return { label };
    },
  }),
};
