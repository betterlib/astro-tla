--------------------------- MODULE ViewTransition ---------------------------
EXTENDS Naturals

\* One client-side navigation under the ClientRouter.
\* Lifecycle events fire in a fixed order:
\*   0 idle
\*   1 astro:before-preparation
\*   2 astro:after-preparation
\*   3 astro:before-swap
\*   4 astro:after-swap
\*   5 astro:page-load
\* A persisted island keeps its state across the swap; a non-persisted
\* island is recreated. Preparation may also be aborted before the swap.

VARIABLES step, swapped, persistedStateKept, aborted

vars == <<step, swapped, persistedStateKept, aborted>>

Init ==
  /\ step = 0
  /\ swapped = FALSE
  /\ persistedStateKept = FALSE
  /\ aborted = FALSE

Advance ==
  /\ ~aborted
  /\ step < 5
  /\ step' = step + 1
  /\ swapped' = (step + 1 >= 4)
  /\ persistedStateKept' = (step + 1 >= 4)
  /\ UNCHANGED aborted

Abort ==
  /\ ~aborted
  /\ step \in {1, 2}
  /\ aborted' = TRUE
  /\ UNCHANGED <<step, swapped, persistedStateKept>>

Next == Advance \/ Abort

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ step \in 0..5
  /\ swapped \in BOOLEAN
  /\ persistedStateKept \in BOOLEAN
  /\ aborted \in BOOLEAN

\* The swap happens only after preparation finished (step 2).
SwapAfterPreparation == swapped => step >= 4

\* astro:page-load (step 5) implies the swap already happened.
PageLoadAfterSwap == step = 5 => swapped

\* An aborted navigation never swaps.
AbortNeverSwaps == aborted => ~swapped
=============================================================================
