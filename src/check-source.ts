import { check } from "everystate";

export interface TraceStep {
  /** Name of the action taken, or null for the initial state. */
  action: string | null;
  /** Every variable after the action, as TLA+ text. */
  state: Record<string, string>;
}

export interface ModelCheck {
  model: string;
  status: string;
  ok: boolean;
  /** Name of the violated invariant or property, when one failed. */
  name?: string;
  message?: string;
  generated: number;
  distinct: number;
  depth: number;
  /** The counterexample from the initial state on, when one was found. */
  trace?: TraceStep[];
}

export function checkSource(
  model: string,
  source: string,
  config: string
): ModelCheck {
  const {
    result,
    model: { vars },
  } = check({ root: model, modules: { [model]: source }, config });
  return {
    model,
    status: result.status,
    ok: result.status === "ok",
    name: result.name,
    message: result.message,
    generated: result.generated,
    distinct: result.distinct,
    depth: result.depth,
    trace: result.trace?.map(({ action, state }) => ({
      action: action?.name ?? null,
      state: Object.fromEntries(vars.map(({ name }, i) => [name, state[i]])),
    })),
  };
}
