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
\* A persisted island (transition:persist) keeps its state across the
\* swap; a plain island is recreated with fresh state. Preparation may
\* also be aborted before the swap, leaving both islands untouched.

VARIABLES step, swapped, persistedState, plainState, aborted

vars == <<step, swapped, persistedState, plainState, aborted>>

Init ==
  /\ step = 0
  /\ swapped = FALSE
  /\ persistedState = "original"
  /\ plainState = "original"
  /\ aborted = FALSE

Advance ==
  /\ ~aborted
  /\ step < 5
  /\ step' = step + 1
  /\ swapped' = (step + 1 >= 4)
  /\ persistedState' = IF step + 1 >= 4 THEN "kept" ELSE persistedState
  /\ plainState' = IF step + 1 >= 4 THEN "recreated" ELSE plainState
  /\ UNCHANGED aborted

Abort ==
  /\ ~aborted
  /\ step \in {1, 2}
  /\ aborted' = TRUE
  /\ UNCHANGED <<step, swapped, persistedState, plainState>>

Next == Advance \/ Abort

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ step \in 0..5
  /\ swapped \in BOOLEAN
  /\ persistedState \in {"original", "kept"}
  /\ plainState \in {"original", "recreated"}
  /\ aborted \in BOOLEAN

\* The swap happens only after preparation finished (step 2).
SwapAfterPreparation == swapped => step >= 4

\* astro:page-load (step 5) implies the swap already happened.
PageLoadAfterSwap == step = 5 => swapped

\* An aborted navigation never swaps.
AbortNeverSwaps == aborted => ~swapped

\* A persisted island keeps its state exactly when the swap happened.
PersistedSurvivesSwap == (persistedState = "kept") <=> swapped

\* A plain island is recreated exactly when the swap happened.
PlainRecreatedAtSwap == (plainState = "recreated") <=> swapped

\* An aborted navigation leaves both islands in their original state.
AbortKeepsOriginals ==
  aborted => persistedState = "original" /\ plainState = "original"
=============================================================================
