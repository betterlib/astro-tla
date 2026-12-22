--------------------------- MODULE MiddlewareNext ---------------------------
EXTENDS Naturals

\* One middleware and the ways it can call next(): awaiting it once, awaiting
\* it twice, or not awaiting it. It then returns a response or nothing.

\* renders counts pages rendered through this middleware. outerGot is what
\* await next() gives the middleware around it.
VARIABLES call, returns, started, renders, code, outerGot, responded

vars == <<call, returns, started, renders, code, outerGot, responded>>

Planned == IF call = "twice" THEN 2 ELSE 1

Init ==
  /\ call \in {"once", "twice", "unawaited"}
  /\ returns \in {"response", "nothing"}
  /\ call = "unawaited" => returns = "nothing"
  /\ started = 0
  /\ renders = 0
  /\ code = "before"
  /\ outerGot = "pending"
  /\ responded = FALSE

CallNext ==
  /\ code = "before"
  /\ started < Planned
  /\ renders = started
  /\ started' = started + 1
  /\ UNCHANGED <<call, returns, renders, code, outerGot, responded>>

RenderPage ==
  /\ renders < started
  /\ renders' = renders + 1
  /\ UNCHANGED <<call, returns, started, code, outerGot, responded>>

RunCodeAfter ==
  /\ code = "before"
  /\ started = Planned
  /\ call # "unawaited" => renders = started
  /\ code' = "after"
  /\ outerGot' = returns
  /\ UNCHANGED <<call, returns, started, renders, responded>>

\* Without a returned response, Astro waits for the one next() produces.
Respond ==
  /\ code = "after"
  /\ ~responded
  /\ renders = started
  /\ responded' = TRUE
  /\ UNCHANGED <<call, returns, started, renders, code, outerGot>>

Next == CallNext \/ RenderPage \/ RunCodeAfter \/ Respond

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ call \in {"once", "twice", "unawaited"}
  /\ returns \in {"response", "nothing"}
  /\ started \in 0..2
  /\ renders \in 0..started
  /\ code \in {"before", "after"}
  /\ outerGot \in {"pending", "response", "nothing"}
  /\ responded \in BOOLEAN

\* Code after an awaited next() runs once the page's response exists.
AwaitedCodeWaits == code = "after" /\ call # "unawaited" => renders = started

\* next() is not memoised: each call renders the page again.
EveryCallRenders == responded => renders = Planned

\* A middleware that returns nothing gives undefined to the one around it.
NothingReachesOuter ==
  code = "after" /\ returns = "nothing" => outerGot = "nothing"
=============================================================================
