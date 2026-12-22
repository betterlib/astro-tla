import { randomUUID } from "node:crypto";

/** A fresh key under which the server fixture journals one scenario. */
export const createJournal = (origin) => {
  const key = randomUUID();
  return {
    key,
    read: async () => (await fetch(`${origin}/journal?key=${key}`)).json(),
  };
};
