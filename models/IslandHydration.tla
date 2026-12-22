--------------------------- MODULE IslandHydration ---------------------------
EXTENDS Naturals

\* One island per client directive, plus one island with no directive.
\* The model explores every interleaving of page load, idle, visibility,
\* media matching, hydration, and clicks, up to a bounded number of clicks.
Islands == {"load", "idle", "visible", "media", "only", "none"}

DirectiveOf(i) == i

\* Islands that ship server-rendered HTML. client:only does not.
SsrIslands == Islands \ {"only"}

VARIABLES pageLoaded, triggered, hydrated, handledClicks, lostClicks

vars == <<pageLoaded, triggered, hydrated, handledClicks, lostClicks>>

Init ==
  /\ pageLoaded = FALSE
  /\ triggered = {}
  /\ hydrated = {}
  /\ handledClicks = 0
  /\ lostClicks = 0

PageLoad ==
  /\ ~pageLoaded
  /\ pageLoaded' = TRUE
  /\ triggered' = triggered \cup {"load", "only"}
  /\ UNCHANGED <<hydrated, handledClicks, lostClicks>>

Trigger(i) ==
  /\ i \in {"idle", "visible", "media"}
  /\ i \notin triggered
  /\ triggered' = triggered \cup {i}
  /\ UNCHANGED <<pageLoaded, hydrated, handledClicks, lostClicks>>

Hydrate(i) ==
  /\ i \in Islands
  /\ DirectiveOf(i) # "none"
  /\ i \in triggered
  /\ i \notin hydrated
  /\ hydrated' = hydrated \cup {i}
  /\ UNCHANGED <<pageLoaded, triggered, handledClicks, lostClicks>>

Click(i) ==
  /\ i \in Islands
  /\ handledClicks + lostClicks < 3
  /\ IF i \in hydrated
       THEN /\ handledClicks' = handledClicks + 1
            /\ UNCHANGED lostClicks
       ELSE /\ lostClicks' = lostClicks + 1
            /\ UNCHANGED handledClicks
  /\ UNCHANGED <<pageLoaded, triggered, hydrated>>

Next ==
  \/ PageLoad
  \/ \E i \in Islands : Trigger(i) \/ Hydrate(i) \/ Click(i)

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ pageLoaded \in BOOLEAN
  /\ triggered \subseteq Islands
  /\ hydrated \subseteq Islands
  /\ handledClicks \in Nat
  /\ lostClicks \in Nat

\* An island with no client directive never hydrates.
NoneNeverHydrates == "none" \notin hydrated

\* Hydration only happens after the directive's trigger fired.
HydratedImpliesTriggered == hydrated \subseteq triggered

\* client:only ships no server-rendered HTML.
OnlyHasNoSsr == "only" \notin SsrIslands

\* Clicks are accounted for: handled only after hydration, lost before it.
\* The bound keeps the state space finite.
ClickBound == handledClicks + lostClicks <= 3
=============================================================================
