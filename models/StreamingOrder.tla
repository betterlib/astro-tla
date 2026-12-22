--------------------------- MODULE StreamingOrder ---------------------------
EXTENDS Naturals, Sequences

\* One on-demand page with three async sibling components. The page
\* frontmatter runs first and may redirect. Otherwise the response starts,
\* the siblings settle in any order, and their HTML is written.

Count == 3

Components == 1..Count

VARIABLES pageResult, componentResult, status, settled, written, stream

vars == <<pageResult, componentResult, status, settled, written, stream>>

Init ==
  /\ pageResult \in {"render", "redirect"}
  /\ componentResult \in [Components -> {"html", "error"}]
  /\ status = 0
  /\ settled = {}
  /\ written = <<>>
  /\ stream = "waiting"

FinishFrontmatter ==
  /\ stream = "waiting"
  /\ status' = IF pageResult = "redirect" THEN 302 ELSE 200
  /\ stream' = IF pageResult = "redirect" THEN "complete" ELSE "open"
  /\ UNCHANGED <<pageResult, componentResult, settled, written>>

Settle(c) ==
  /\ stream = "open"
  /\ c \notin settled
  /\ settled' = settled \cup {c}
  /\ UNCHANGED <<pageResult, componentResult, status, written, stream>>

\* Settled HTML waits in a buffer until everything before it is written.
Write(c) ==
  /\ stream = "open"
  /\ c = Len(written) + 1
  /\ c \in settled
  /\ componentResult[c] = "html"
  /\ written' = Append(written, c)
  /\ stream' = IF c = Count THEN "complete" ELSE "open"
  /\ UNCHANGED <<pageResult, componentResult, status, settled>>

\* A throw, or a redirect returned by a component, comes too late to change
\* the response, so the stream breaks off.
BreakOff(c) ==
  /\ stream = "open"
  /\ c = Len(written) + 1
  /\ c \in settled
  /\ componentResult[c] = "error"
  /\ stream' = "broken"
  /\ UNCHANGED <<pageResult, componentResult, status, settled, written>>

Next ==
  \/ FinishFrontmatter
  \/ \E c \in Components : Settle(c) \/ Write(c) \/ BreakOff(c)

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ pageResult \in {"render", "redirect"}
  /\ componentResult \in [Components -> {"html", "error"}]
  /\ status \in {0, 200, 302}
  /\ settled \subseteq Components
  /\ Len(written) \in 0..Count
  /\ stream \in {"waiting", "open", "complete", "broken"}

\* HTML arrives in document order, however the components settle.
WritesInDocumentOrder == \A k \in 1..Len(written) : written[k] = k

\* A component's HTML is written only after it settled.
WritesOnlySettled == \A k \in 1..Len(written) : written[k] \in settled

\* A redirect from the page frontmatter sends no component HTML.
RedirectSendsNoComponents == status = 302 => written = <<>>

\* A complete page has every component; a failed one cannot be skipped.
CompleteMeansEveryComponent ==
  stream = "complete" /\ status = 200 => Len(written) = Count

\* Once the response started, no component can change its status.
StatusIsFinal == [][status # 0 => status' = status]_vars
=============================================================================
