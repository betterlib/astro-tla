---------------------------- MODULE ServerIsland ----------------------------
\* One server:defer island in a page shell that is rendered once, cached,
\* and shared by two visitors. Each visitor's browser then requests the
\* island separately and swaps it in only after a successful response.

Visitors == {"a", "b"}

\* What the island's slot holds in a shell rendered for visitor v.
\* server:defer renders the fallback there; without it, this would be v's
\* personalised content. Conformance checks this against the built shell.
ShellSlot(v) == "fallback"

\* page[v] is the slot as visitor v sees it; "none" before v visits.
\* Personalised content is represented by the visitor it was rendered for.
VARIABLES shell, request, response, page

vars == <<shell, request, response, page>>

Init ==
  /\ shell = "none"
  /\ request = [v \in Visitors |-> "idle"]
  /\ response = [v \in Visitors |-> "none"]
  /\ page = [v \in Visitors |-> "none"]

\* The first visit renders and caches the shell; later visits reuse it.
Visit(v) ==
  /\ page[v] = "none"
  /\ shell' = IF shell = "none" THEN ShellSlot(v) ELSE shell
  /\ page' = [page EXCEPT ![v] = shell']
  /\ UNCHANGED <<request, response>>

Fetch(v) ==
  /\ page[v] # "none"
  /\ request[v] = "idle"
  /\ request' = [request EXCEPT ![v] = "fetching"]
  /\ UNCHANGED <<shell, response, page>>

RenderOk(v) ==
  /\ request[v] = "fetching"
  /\ request' = [request EXCEPT ![v] = "rendered"]
  /\ response' = [response EXCEPT ![v] = v]
  /\ UNCHANGED <<shell, page>>

RenderFail(v) ==
  /\ request[v] = "fetching"
  /\ request' = [request EXCEPT ![v] = "failed"]
  /\ page' = page
  /\ UNCHANGED <<shell, response>>

\* The pinned Astro does not retry. Allowing it covers more behaviours,
\* which is safe for the properties below.
Retry(v) ==
  /\ request[v] = "failed"
  /\ request' = [request EXCEPT ![v] = "fetching"]
  /\ UNCHANGED <<shell, response, page>>

Swap(v) ==
  /\ request[v] = "rendered"
  /\ request' = [request EXCEPT ![v] = "swapped"]
  /\ page' = [page EXCEPT ![v] = response[v]]
  /\ UNCHANGED <<shell, response>>

Next ==
  \E v \in Visitors :
    Visit(v) \/ Fetch(v) \/ RenderOk(v) \/ RenderFail(v) \/ Retry(v) \/ Swap(v)

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ shell \in {"none", "fallback"} \cup Visitors
  /\ request \in [Visitors ->
       {"idle", "fetching", "rendered", "failed", "swapped"}]
  /\ response \in [Visitors -> {"none"} \cup Visitors]
  /\ page \in [Visitors -> {"none", "fallback"} \cup Visitors]

\* The cached shell never contains personalised island content.
ShellStaysGeneric == shell \notin Visitors

\* A visitor never sees content personalised for the other visitor.
NoCrossVisitorContent ==
  \A v \in Visitors : page[v] \notin Visitors \ {v}

\* The island swaps in only after it rendered successfully.
SwapOnlyAfterRender ==
  \A v \in Visitors : request[v] = "swapped" => response[v] = v

\* From the request until the swap, failures included, the fallback stays.
FallbackUntilSwap ==
  \A v \in Visitors :
    request[v] \in {"fetching", "rendered", "failed"} => page[v] = "fallback"
=============================================================================
