---------------------------- MODULE ServerIsland ----------------------------
\* A cached page shell with one server:defer island.
\* The shell ships with fallback content. A separate request renders the
\* island on the server, and the result swaps in only after a successful
\* response. Personalised content must never enter the cached shell.

VARIABLES islandState, visible, renderedOnce, personalisedInShell

vars == <<islandState, visible, renderedOnce, personalisedInShell>>

Init ==
  /\ islandState = "fallback"
  /\ visible = "fallback"
  /\ renderedOnce = FALSE
  /\ personalisedInShell = FALSE

Fetch ==
  /\ islandState = "fallback"
  /\ islandState' = "fetching"
  /\ UNCHANGED <<visible, renderedOnce, personalisedInShell>>

RenderOk ==
  /\ islandState = "fetching"
  /\ islandState' = "rendered"
  /\ renderedOnce' = TRUE
  /\ UNCHANGED <<visible, personalisedInShell>>

RenderFail ==
  /\ islandState = "fetching"
  /\ islandState' = "failed"
  /\ UNCHANGED <<visible, renderedOnce, personalisedInShell>>

Retry ==
  /\ islandState = "failed"
  /\ islandState' = "fetching"
  /\ UNCHANGED <<visible, renderedOnce, personalisedInShell>>

Swap ==
  /\ islandState = "rendered"
  /\ islandState' = "swapped"
  /\ visible' = "island"
  /\ UNCHANGED <<renderedOnce, personalisedInShell>>

Next == Fetch \/ RenderOk \/ RenderFail \/ Retry \/ Swap

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ islandState \in {"fallback", "fetching", "rendered", "failed", "swapped"}
  /\ visible \in {"fallback", "island"}
  /\ renderedOnce \in BOOLEAN
  /\ personalisedInShell \in BOOLEAN

\* The cached shell never contains personalised island content.
ShellStaysGeneric == ~personalisedInShell

\* The island becomes visible only after it rendered successfully.
SwapOnlyAfterRender == visible = "island" => renderedOnce

\* Until the swap, the fallback is what the visitor sees.
FallbackUntilSwap == islandState # "swapped" => visible = "fallback"
=============================================================================
