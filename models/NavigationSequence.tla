------------------------- MODULE NavigationSequence -------------------------
EXTENDS Naturals, Sequences, FiniteSets

\* Up to three client-side navigations between two pages that share a
\* persisted counter island and a third page without it. Each navigation may
\* start at any point of the one before.

Pages == {"home", "other", "bare"}
HasIsland(p) == p # "bare"

MaxNavigations == 3
MaxClicks == 2

\* Navigations are numbered by start. current is the one in progress, and
\* queued one that started during a swap, with 0 for none. history logs
\* clicks and visits to the bare page.
VARIABLES
  page, started, current, target, phase, queued, queuedTarget, swaps,
  count, clicks, history

vars ==
  <<page, started, current, target, phase, queued, queuedTarget, swaps,
    count, clicks, history>>

Init ==
  /\ page = "home"
  /\ started = 0
  /\ current = 0
  /\ target = "home"
  /\ phase = "idle"
  /\ queued = 0
  /\ queuedTarget = "home"
  /\ swaps = <<>>
  /\ count = 0
  /\ clicks = 0
  /\ history = <<>>

\* A navigation still preparing is dropped for the new one.
Navigate(p) ==
  /\ started < MaxNavigations
  /\ phase \in {"idle", "preparing"}
  /\ started' = started + 1
  /\ current' = started + 1
  /\ target' = p
  /\ phase' = "preparing"
  /\ UNCHANGED
       <<page, queued, queuedTarget, swaps, count, clicks, history>>

\* Too late to drop the running one, so the new one waits for its swap.
NavigateDuringSwap(p) ==
  /\ started < MaxNavigations
  /\ phase = "swapping"
  /\ started' = started + 1
  /\ queued' = started + 1
  /\ queuedTarget' = p
  /\ UNCHANGED
       <<page, current, target, phase, swaps, count, clicks, history>>

FinishPreparation ==
  /\ phase = "preparing"
  /\ phase' = "swapping"
  /\ UNCHANGED
       <<page, started, current, target, queued, queuedTarget, swaps,
         count, clicks, history>>

Swap ==
  /\ phase = "swapping"
  /\ page' = target
  /\ swaps' = Append(swaps, current)
  /\ count' = IF HasIsland(page) /\ HasIsland(target) THEN count ELSE 0
  /\ history' =
       IF HasIsland(target) THEN history ELSE Append(history, "bare")
  /\ current' = queued
  /\ target' = queuedTarget
  /\ phase' = IF queued = 0 THEN "idle" ELSE "preparing"
  /\ queued' = 0
  /\ UNCHANGED <<started, queuedTarget, clicks>>

Click ==
  /\ HasIsland(page)
  /\ clicks < MaxClicks
  /\ clicks' = clicks + 1
  /\ count' = count + 1
  /\ history' = Append(history, "click")
  /\ UNCHANGED
       <<page, started, current, target, phase, queued, queuedTarget, swaps>>

Next ==
  \/ \E p \in Pages : p # page /\ (Navigate(p) \/ NavigateDuringSwap(p))
  \/ FinishPreparation
  \/ Swap
  \/ Click

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ page \in Pages
  /\ started \in 0..MaxNavigations
  /\ current \in 0..started
  /\ target \in Pages
  /\ phase \in {"idle", "preparing", "swapping"}
  /\ queued \in 0..started
  /\ queuedTarget \in Pages
  /\ Len(swaps) \in 0..MaxNavigations
  /\ count \in 0..MaxClicks
  /\ clicks \in 0..MaxClicks

ClicksSinceBare ==
  Cardinality({k \in 1..Len(history) :
    \A j \in k..Len(history) : history[j] = "click"})

\* The island counts every click since the last page without it.
KeepsStateWhileMatched == HasIsland(page) => count = ClicksSinceBare

\* Navigations that swap do so in the order they started.
SwapsInStartOrder ==
  \A k \in 1..(Len(swaps) - 1) : swaps[k] < swaps[k + 1]

\* Once everything settled, the page is the one navigated to last.
LatestNavigationWins ==
  phase = "idle" /\ started > 0 => swaps[Len(swaps)] = started

\* A navigation that reached its swap always completes it.
SwapCannotBeDropped ==
  [][phase = "swapping" => current' = current \/ page' = target]_vars
=============================================================================
