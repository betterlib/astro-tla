--------------------------- MODULE IslandHydration ---------------------------
EXTENDS Naturals

\* One island per client directive, plus one island with no directive.
\* The model explores every interleaving of page load, idle, visibility,
\* media matching, hydration, and clicks, up to a bounded number of clicks.
Islands == {"load", "idle", "visible", "media", "only", "none"}

MaxClicks == 3

\* Assumption, checked by conformance: client:only alone skips server rendering.
ServerRenders(i) == i # "only"

\* rendered holds the islands whose component HTML is on the page.
VARIABLES pageLoaded, triggered, rendered, hydrated, handledClicks,
  lostClicks, handledIslands

vars == <<pageLoaded, triggered, rendered, hydrated, handledClicks,
  lostClicks, handledIslands>>

Init ==
  /\ pageLoaded = FALSE
  /\ triggered = {}
  /\ rendered = {i \in Islands : ServerRenders(i)}
  /\ hydrated = {}
  /\ handledClicks = 0
  /\ lostClicks = 0
  /\ handledIslands = {}

PageLoad ==
  /\ ~pageLoaded
  /\ pageLoaded' = TRUE
  /\ triggered' = triggered \cup {"load", "only"}
  /\ UNCHANGED <<rendered, hydrated, handledClicks, lostClicks, handledIslands>>

\* Astro arms these triggers only once the island script runs. Letting them
\* fire at any time allows more behaviours than Astro does, which is safe
\* for the properties below.
Trigger(i) ==
  /\ i \in {"idle", "visible", "media"}
  /\ i \notin triggered
  /\ triggered' = triggered \cup {i}
  /\ UNCHANGED <<pageLoaded, rendered, hydrated, handledClicks, lostClicks, handledIslands>>

Hydrate(i) ==
  /\ i \in triggered
  /\ i \notin hydrated
  /\ hydrated' = hydrated \cup {i}
  /\ rendered' = rendered \cup {i}
  /\ UNCHANGED <<pageLoaded, triggered, handledClicks, lostClicks, handledIslands>>

\* Only component HTML that is on the page can be clicked.
Click(i) ==
  /\ i \in rendered
  /\ handledClicks + lostClicks < MaxClicks
  /\ IF i \in hydrated
       THEN /\ handledClicks' = handledClicks + 1
            /\ handledIslands' = handledIslands \cup {i}
            /\ UNCHANGED lostClicks
       ELSE /\ lostClicks' = lostClicks + 1
            /\ UNCHANGED <<handledClicks, handledIslands>>
  /\ UNCHANGED <<pageLoaded, triggered, rendered, hydrated>>

Next ==
  \/ PageLoad
  \/ \E i \in Islands : Trigger(i) \/ Hydrate(i) \/ Click(i)

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ pageLoaded \in BOOLEAN
  /\ triggered \subseteq Islands
  /\ rendered \subseteq Islands
  /\ hydrated \subseteq Islands
  /\ handledClicks \in 0..MaxClicks
  /\ lostClicks \in 0..MaxClicks
  /\ handledIslands \subseteq Islands

\* An island with no client directive never hydrates.
NoneNeverHydrates == "none" \notin hydrated

\* Hydration only happens after the directive's trigger fired.
HydratedImpliesTriggered == hydrated \subseteq triggered

\* A client:only component is absent from the page until it hydrates.
OnlyAbsentUntilHydrated == "only" \in rendered => "only" \in hydrated

\* A click is handled only by an island that has hydrated. Hydration is
\* never undone, so every island that handled a click is still hydrated.
HandledOnlyWhenHydrated == handledIslands \subseteq hydrated

\* Every click on a hydrated island is handled.
HydratedClicksHandled ==
  [][\A i \in hydrated : Click(i) => handledClicks' = handledClicks + 1]_vars
=============================================================================
