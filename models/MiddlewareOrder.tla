--------------------------- MODULE MiddlewareOrder ---------------------------
EXTENDS Naturals, Sequences

\* One request through sequence(m1, m2, m3) and then the page. Each
\* middleware either awaits next() or returns its own response without it.

Count == 3

Middleware == 1..Count

VARIABLES behaviour, direction, entered, exited, page

vars == <<behaviour, direction, entered, exited, page>>

Init ==
  /\ behaviour \in [Middleware -> {"next", "respond"}]
  /\ direction = "inward"
  /\ entered = <<>>
  /\ exited = <<>>
  /\ page = "pending"

\* The code before next(), or all of a middleware that responds itself.
Enter ==
  /\ direction = "inward"
  /\ Len(entered) < Count
  /\ LET i == Len(entered) + 1 IN
       /\ entered' = Append(entered, i)
       /\ direction' = IF behaviour[i] = "next" THEN "inward" ELSE "outward"
  /\ UNCHANGED <<behaviour, exited, page>>

RenderPage ==
  /\ direction = "inward"
  /\ Len(entered) = Count
  /\ page' = "rendered"
  /\ direction' = "outward"
  /\ UNCHANGED <<behaviour, entered, exited>>

\* The innermost middleware still open returns its response.
Exit ==
  /\ direction = "outward"
  /\ Len(exited) < Len(entered)
  /\ exited' = Append(exited, entered[Len(entered) - Len(exited)])
  /\ UNCHANGED <<behaviour, direction, entered, page>>

Next == Enter \/ RenderPage \/ Exit

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ behaviour \in [Middleware -> {"next", "respond"}]
  /\ direction \in {"inward", "outward"}
  /\ Len(entered) \in 0..Count
  /\ Len(exited) \in 0..Count
  /\ page \in {"pending", "rendered"}

\* Middleware starts in the order it was passed to sequence().
EntersInOrder == \A k \in 1..Len(entered) : entered[k] = k

\* Code after await next() runs in the reverse order.
ExitsInReverse ==
  \A k \in 1..Len(exited) : exited[k] = entered[Len(entered) + 1 - k]

\* The page renders only when every middleware called next().
PageNeedsEveryNext ==
  page = "rendered" => \A i \in Middleware : behaviour[i] = "next"

\* Nothing after a middleware that responds itself runs.
ResponseSkipsTheRest ==
  \A i \in Middleware : behaviour[i] = "respond" => Len(entered) <= i

\* No code after await next() runs before the inner response exists.
ExitsAfterInnerResponse ==
  exited # <<>> =>
    \/ page = "rendered"
    \/ behaviour[entered[Len(entered)]] = "respond"
=============================================================================
