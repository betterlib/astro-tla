--------------------------- MODULE ViewTransition ---------------------------
EXTENDS Naturals

\* One client-side navigation under the ClientRouter, with clicks on two
\* counter islands interleaved. The event order is an input to the model,
\* read from Astro's router source:
\*   0 idle
\*   1 astro:before-preparation
\*   2 astro:after-preparation
\*   3 astro:before-swap
\*   4 astro:after-swap
\*   5 astro:page-load
\* The swap itself runs between steps 3 and 4.

\* "persisted" has transition:persist and a match on the new page.
Islands == {"persisted", "plain"}

MaxClicks == 2

\* count is each island's own state. clicks is every click it received, and
\* clicksBeforeReset those received before a swap or full page load.
VARIABLES step, swapped, outcome, count, clicks, clicksBeforeReset

vars == <<step, swapped, outcome, count, clicks, clicksBeforeReset>>

Zero == [i \in Islands |-> 0]

Init ==
  /\ step = 0
  /\ swapped = FALSE
  /\ outcome = "running"
  /\ count = Zero
  /\ clicks = Zero
  /\ clicksBeforeReset = Zero

FireEvent ==
  /\ outcome = "running"
  /\ step < 5
  /\ step = 3 => swapped
  /\ step' = step + 1
  /\ UNCHANGED <<swapped, outcome, count, clicks, clicksBeforeReset>>

Swap ==
  /\ outcome = "running"
  /\ step = 3
  /\ ~swapped
  /\ swapped' = TRUE
  /\ count' = [count EXCEPT !["plain"] = 0]
  /\ clicksBeforeReset' = clicks
  /\ UNCHANGED <<step, outcome, clicks>>

\* A newer navigation aborts this one. The router ignores the abort once
\* it has started the transition.
Supersede ==
  /\ outcome = "running"
  /\ step \in {1, 2}
  /\ outcome' = "superseded"
  /\ UNCHANGED <<step, swapped, count, clicks, clicksBeforeReset>>

\* preventDefault() on astro:before-preparation, or a failed page fetch,
\* makes the router hand the navigation to the browser as a full page load.
FullPageLoad ==
  /\ outcome = "running"
  /\ step = 1
  /\ outcome' = "full-page-load"
  /\ count' = Zero
  /\ clicksBeforeReset' = clicks
  /\ UNCHANGED <<step, swapped, clicks>>

Click(i) ==
  /\ clicks[i] < MaxClicks
  /\ count' = [count EXCEPT ![i] = @ + 1]
  /\ clicks' = [clicks EXCEPT ![i] = @ + 1]
  /\ UNCHANGED <<step, swapped, outcome, clicksBeforeReset>>

Next ==
  \/ FireEvent
  \/ Swap
  \/ Supersede
  \/ FullPageLoad
  \/ \E i \in Islands : Click(i)

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ step \in 0..5
  /\ swapped \in BOOLEAN
  /\ outcome \in {"running", "superseded", "full-page-load"}
  /\ count \in [Islands -> 0..MaxClicks]
  /\ clicks \in [Islands -> 0..MaxClicks]
  /\ clicksBeforeReset \in [Islands -> 0..MaxClicks]

\* The swap happens only after preparation finished.
SwapAfterPreparation == swapped => step >= 3

\* astro:after-swap and astro:page-load fire only after the swap.
SwapBeforeAfterSwap == step >= 4 => swapped

\* A navigation that was superseded or left to the browser never swaps.
OnlyRunningSwaps == swapped => outcome = "running"

\* Without a full page load, a persisted island never loses a click.
PersistedKeepsState ==
  outcome # "full-page-load" => count["persisted"] = clicks["persisted"]

\* After the swap, a plain island counts only the clicks made since.
PlainRecreatedAtSwap ==
  swapped => count["plain"] = clicks["plain"] - clicksBeforeReset["plain"]

\* A superseded navigation leaves both islands' state untouched.
SupersededKeepsState == outcome = "superseded" => count = clicks

\* A full page load resets both islands, transition:persist or not.
FullPageLoadResetsAll ==
  outcome = "full-page-load" =>
    \A i \in Islands : count[i] = clicks[i] - clicksBeforeReset[i]
=============================================================================
