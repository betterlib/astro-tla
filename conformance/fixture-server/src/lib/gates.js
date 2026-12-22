const TIMEOUT_MS = 3000;

/** Named gates that async code can open and wait for, failing after a timeout. */
export function createGates() {
  const gates = new Map();
  const gate = (name) => {
    if (!gates.has(name)) gates.set(name, Promise.withResolvers());
    return gates.get(name);
  };
  return {
    open: (name) => gate(name).resolve(),
    waitFor: (name) =>
      Promise.race([
        gate(name).promise,
        new Promise((_, reject) =>
          setTimeout(
            () => reject(new Error(`gate ${name} stayed closed`)),
            TIMEOUT_MS
          )
        ),
      ]),
  };
}
