import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { checkSource } from "./check-source.js";
import { loadCatalog } from "./index.js";

const readModel = (file: string) =>
  readFile(new URL(`../models/${file}`, import.meta.url), "utf8");

/** Each mutation breaks a model so that the named property is the first to fail. */
const mutations = [
  {
    model: "IslandHydration",
    property: "NoneNeverHydrates",
    from: `triggered \\cup {"load", "only"}`,
    to: `triggered \\cup {"load", "only", "none"}`,
  },
  {
    model: "IslandHydration",
    property: "HydratedImpliesTriggered",
    from: `/\\ i \\in triggered\n`,
    to: `/\\ i # "none"\n`,
  },
  {
    model: "IslandHydration",
    property: "OnlyAbsentUntilHydrated",
    from: `ServerRenders(i) == i # "only"`,
    to: `ServerRenders(i) == TRUE`,
  },
  {
    model: "IslandHydration",
    property: "HandledOnlyWhenHydrated",
    from: `IF i \\in hydrated\n`,
    to: `IF TRUE\n`,
  },
  {
    model: "IslandHydration",
    property: "HydratedClicksHandled",
    from: `IF i \\in hydrated\n`,
    to: `IF i \\in hydrated \\ {"visible"}\n`,
  },
  {
    model: "ServerIsland",
    property: "ShellStaysGeneric",
    from: `ShellSlot(v) == "fallback"`,
    to: `ShellSlot(v) == v`,
  },
  {
    model: "ServerIsland",
    property: "NoCrossVisitorContent",
    from: `![v] = response[v]]`,
    to: `![v] = CHOOSE w \\in Visitors : w # v]`,
  },
  {
    model: "ServerIsland",
    property: "SwapOnlyAfterRender",
    from: `request[v] = "rendered"`,
    to: `request[v] \\in {"rendered", "failed"}`,
  },
  {
    model: "ServerIsland",
    property: "FallbackUntilSwap",
    from: `page' = page\n`,
    to: `page' = [page EXCEPT ![v] = "none"]\n`,
  },
  {
    model: "ViewTransition",
    property: "SwapAfterPreparation",
    from: `/\\ step = 3\n`,
    to: `/\\ step \\in {1, 3}\n`,
  },
  {
    model: "ViewTransition",
    property: "SwapBeforeAfterSwap",
    from: `/\\ step = 3 => swapped\n`,
    to: ``,
  },
  {
    model: "ViewTransition",
    property: "OnlyRunningSwaps",
    from: `/\\ step \\in {1, 2}\n`,
    to: `/\\ step \\in 1..5\n`,
  },
  {
    model: "ViewTransition",
    property: "PersistedKeepsState",
    from: `count' = [count EXCEPT !["plain"] = 0]`,
    to: `count' = Zero`,
  },
  {
    model: "ViewTransition",
    property: "PlainRecreatedAtSwap",
    from: `count' = [count EXCEPT !["plain"] = 0]`,
    to: `count' = count`,
  },
  {
    model: "ViewTransition",
    property: "SupersededKeepsState",
    from: `/\\ outcome' = "superseded"\n  /\\ UNCHANGED <<step, swapped, count,`,
    to: `/\\ outcome' = "superseded"\n  /\\ count' = [count EXCEPT !["plain"] = 0]\n  /\\ UNCHANGED <<step, swapped,`,
  },
  {
    model: "ViewTransition",
    property: "FullPageLoadResetsAll",
    from: `/\\ count' = Zero\n`,
    to: `/\\ count' = [count EXCEPT !["plain"] = 0]\n`,
  },
  {
    model: "MiddlewareOrder",
    property: "EntersInOrder",
    from: `entered' = Append(entered, i)`,
    to: `entered' = Append(entered, Count + 1 - i)`,
  },
  {
    model: "MiddlewareOrder",
    property: "ExitsInReverse",
    from: `entered[Len(entered) - Len(exited)])`,
    to: `entered[Len(exited) + 1])`,
  },
  {
    model: "MiddlewareOrder",
    property: "PageNeedsEveryNext",
    from: `/\\ Len(entered) = Count\n`,
    to: ``,
  },
  {
    model: "MiddlewareOrder",
    property: "ResponseSkipsTheRest",
    from: `IF behaviour[i] = "next" THEN "inward" ELSE "outward"`,
    to: `IF i < Count THEN "inward" ELSE "outward"`,
  },
  {
    model: "MiddlewareOrder",
    property: "ExitsAfterInnerResponse",
    from: `/\\ direction = "outward"\n`,
    to: ``,
  },
  {
    model: "ActionSubmission",
    property: "AtMostOneRunPerCall",
    from: `/\\ call[c] = "sent"\n`,
    to: `/\\ call[c] \\in {"sent", "handled"}\n  /\\ runs[c] < 2\n`,
  },
  {
    model: "ActionSubmission",
    property: "ResolvesAfterItsRun",
    from: `/\\ call[c] = "handled"\n`,
    to: `/\\ call[c] \\in {"sent", "handled"}\n`,
  },
  {
    model: "ActionSubmission",
    property: "ReceivesOwnResult",
    from: `![c] = returned[c]]`,
    to: `![c] = total]`,
  },
  {
    model: "ActionSubmission",
    property: "IdenticalCallsBothRun",
    from: `total' = total + 1\n`,
    to: `total' = 1\n`,
  },
  {
    model: "StreamingOrder",
    property: "WritesInDocumentOrder",
    from: `/\\ c = Len(written) + 1\n  /\\ c \\in settled\n  /\\ componentResult[c] = "html"`,
    to: `/\\ Len(written) < Count\n  /\\ c \\in settled\n  /\\ componentResult[c] = "html"`,
  },
  {
    model: "StreamingOrder",
    property: "WritesOnlySettled",
    from: `/\\ c \\in settled\n  /\\ componentResult[c] = "html"`,
    to: `/\\ componentResult[c] = "html"`,
  },
  {
    model: "StreamingOrder",
    property: "RedirectSendsNoComponents",
    from: `THEN "complete" ELSE "open"\n  /\\ UNCHANGED <<pageResult, componentResult, settled`,
    to: `THEN "open" ELSE "open"\n  /\\ UNCHANGED <<pageResult, componentResult, settled`,
  },
  {
    model: "StreamingOrder",
    property: "CompleteMeansEveryComponent",
    from: `stream' = "broken"`,
    to: `stream' = "complete"`,
  },
  {
    model: "StreamingOrder",
    property: "StatusIsFinal",
    from: `/\\ stream' = "broken"\n  /\\ UNCHANGED <<pageResult, componentResult, status,`,
    to: `/\\ stream' = "broken"\n  /\\ status' = 302\n  /\\ UNCHANGED <<pageResult, componentResult,`,
  },
  {
    model: "FormSubmission",
    property: "OneRunPerSubmit",
    from: `/\\ entry = "post"\n`,
    to: `/\\ style # "router"\n`,
  },
  {
    model: "FormSubmission",
    property: "PlainReloadRunsAgain",
    from: `  /\\ resends' = resends + 1\n  /\\ sent' = sent + 1\n  /\\ waiting' = sent + 1\n`,
    to: `  /\\ resends' = resends + 1\n  /\\ sent' = sent\n  /\\ waiting' = sent\n`,
  },
  {
    model: "FormSubmission",
    property: "ShowsLatestResult",
    from: `shown' = IF style = "redirect" THEN 0 ELSE waiting\n`,
    to: `shown' = IF style = "redirect" THEN 0 ELSE 1\n`,
  },
  {
    model: "FormSubmission",
    property: "RedirectDropsResult",
    from: `shown' = IF style = "redirect" THEN 0 ELSE waiting\n`,
    to: `shown' = waiting\n`,
  },
  {
    model: "FormSubmission",
    property: "RouterReloadDropsResult",
    from: `/\\ shown' = 0\n  /\\ UNCHANGED <<style, submits, resends,`,
    to: `/\\ shown' = shown\n  /\\ UNCHANGED <<style, submits, resends,`,
  },
  {
    model: "MiddlewareNext",
    property: "AwaitedCodeWaits",
    from: `  /\\ call # "unawaited" => renders = started\n`,
    to: ``,
  },
  {
    model: "MiddlewareNext",
    property: "EveryCallRenders",
    from: `/\\ started = Planned\n`,
    to: `/\\ started > 0\n`,
  },
  {
    model: "MiddlewareNext",
    property: "NothingReachesOuter",
    from: `outerGot' = returns`,
    to: `outerGot' = "response"`,
  },
  {
    model: "MiddlewareError",
    property: "UncaughtShowsErrorPage",
    from: `status' = 500`,
    to: `status' = status`,
  },
  {
    model: "MiddlewareError",
    property: "PageErrorRunsMiddlewareTwice",
    from: `pass' = IF pass = "request" THEN`,
    to: `pass' = IF pass = "request" /\\ fault # Page THEN`,
  },
  {
    model: "MiddlewareError",
    property: "FailingMiddlewareIsSkipped",
    from: `pass = "error" /\\ depth = Count\n`,
    to: `pass = "error"\n`,
  },
  {
    model: "MiddlewareError",
    property: "ErrorSkipsCodeAfterNext",
    from: `/\\ resumed' = IF`,
    to: `/\\ resumed' = IF TRUE \\/`,
  },
  {
    model: "MiddlewareError",
    property: "CatchPreventsRerun",
    from: `phase' = IF Catches(depth) THEN "outward" ELSE "throwing"`,
    to: `phase' = "throwing"`,
  },
  {
    model: "MiddlewareRewrite",
    property: "OnlyTargetRenders",
    from: `rendered' = url\n`,
    to: `rendered' = "original"\n`,
  },
  {
    model: "MiddlewareRewrite",
    property: "NextPathContinues",
    from: `IF Rewrites /\\ method = "context" THEN`,
    to: `IF Rewrites THEN`,
  },
  {
    model: "MiddlewareRewrite",
    property: "ContextRewriteRestarts",
    from: `IF Rewrites /\\ method = "context" THEN`,
    to: `IF FALSE THEN`,
  },
  {
    model: "MiddlewareRewrite",
    property: "LaterRunsSeeTarget",
    from: `sawTarget' = Append(sawTarget, url = "target")`,
    to: `sawTarget' = Append(sawTarget, Rewrites)`,
  },
  {
    model: "MiddlewareRewrite",
    property: "ExitsInReverse",
    from: `Append(exited, open[Len(open)])`,
    to: `Append(exited, open[1])`,
  },
  {
    model: "StreamingNesting",
    property: "ChildrenWaitForParent",
    from: `!["sibling"] = "running"]`,
    to: `!["sibling"] = "running", !["nested"] = "running"]`,
  },
  {
    model: "StreamingNesting",
    property: "SiblingStartsWithParent",
    from: `, !["sibling"] = "running"]`,
    to: `]`,
  },
  {
    model: "StreamingNesting",
    property: "UnrenderedSlotStaysIdle",
    from: `IF rendersSlot THEN "running" ELSE "waiting"`,
    to: `"running"`,
  },
  {
    model: "StreamingNesting",
    property: "SlotExpressionRunsFirst",
    from: `slotExpression' = "evaluated"\n`,
    to: `slotExpression' = slotExpression\n`,
  },
  {
    model: "StreamingNesting",
    property: "WritesInDocumentOrder",
    from: `Append(written, Document[Len(written) + 1])`,
    to: `Append(written, Document[Len(Document) - Len(written)])`,
  },
  {
    model: "NavigationSequence",
    property: "KeepsStateWhileMatched",
    from: `IF HasIsland(page) /\\ HasIsland(target) THEN count`,
    to: `IF page = target THEN count`,
  },
  {
    model: "NavigationSequence",
    property: "SwapsInStartOrder",
    from: `swaps' = Append(swaps, current)`,
    to: `swaps' = Append(swaps, IF queued = 0 THEN current ELSE queued)`,
  },
  {
    model: "NavigationSequence",
    property: "LatestNavigationWins",
    from: `  /\\ phase' = IF queued = 0 THEN "idle" ELSE "preparing"\n`,
    to: `  /\\ phase' = "idle"\n`,
  },
  {
    model: "NavigationSequence",
    property: "SwapCannotBeDropped",
    from: `/\\ phase \\in {"idle", "preparing"}\n  /\\ started'`,
    to: `/\\ phase \\in {"idle", "preparing", "swapping"}\n  /\\ started'`,
  },
];

describe("model properties", () => {
  it.each(mutations)(
    "$model: $property fails on a broken model",
    async ({ model, property, from, to }) => {
      const source = await readModel(`${model}.tla`);
      expect(source.split(from).length - 1, "mutation target count").toBe(1);
      const result = checkSource(
        model,
        source.replace(from, () => to),
        await readModel(`${model}.cfg`)
      );
      expect(result.name, result.message ?? result.status).toBe(property);
    }
  );

  it("has a mutation for every checked property except TypeOK", async () => {
    const { contracts } = await loadCatalog();
    for (const { model } of contracts) {
      const config = await readModel(`${model}.cfg`);
      const checked = [...config.matchAll(/^(?:INVARIANT|PROPERTY) (\w+)$/gm)]
        .map(([, name]) => name)
        .filter((name) => name !== "TypeOK");
      const covered = mutations
        .filter((mutation) => mutation.model === model)
        .map(({ property }) => property);
      expect(covered.sort(), model).toEqual(checked.sort());
    }
  });
});
