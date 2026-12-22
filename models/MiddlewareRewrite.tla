-------------------------- MODULE MiddlewareRewrite --------------------------
EXTENDS Naturals, Sequences

\* One request through sequence(m1, m2, m3), where one middleware rewrites it
\* to another page, either with next(path) or with context.rewrite(path).

Count == 3
Middleware == 1..Count

\* entered logs each middleware run and sawTarget the URL it saw. position is
\* the next middleware to run. open is the stack of those not returned yet.
VARIABLES
  method, by, url, position, entered, sawTarget, open, exited, rendered

vars ==
  <<method, by, url, position, entered, sawTarget, open, exited, rendered>>

Init ==
  /\ method \in {"next", "context"}
  /\ by \in Middleware
  /\ url = "original"
  /\ position = 1
  /\ entered = <<>>
  /\ sawTarget = <<>>
  /\ open = <<>>
  /\ exited = <<>>
  /\ rendered = "nothing"

\* The rewriting middleware leaves a request for the target page alone.
Rewrites == position = by /\ url = "original"

Enter ==
  /\ rendered = "nothing"
  /\ position <= Count
  /\ entered' = Append(entered, position)
  /\ sawTarget' = Append(sawTarget, url = "target")
  /\ open' = Append(open, position)
  /\ url' = IF Rewrites THEN "target" ELSE url
  /\ position' =
       IF Rewrites /\ method = "context" THEN 1 ELSE position + 1
  /\ UNCHANGED <<method, by, exited, rendered>>

RenderPage ==
  /\ rendered = "nothing"
  /\ position > Count
  /\ rendered' = url
  /\ UNCHANGED
       <<method, by, url, position, entered, sawTarget, open, exited>>

Exit ==
  /\ rendered # "nothing"
  /\ open # <<>>
  /\ exited' = Append(exited, open[Len(open)])
  /\ open' = SubSeq(open, 1, Len(open) - 1)
  /\ UNCHANGED <<method, by, url, position, entered, sawTarget, rendered>>

Next == Enter \/ RenderPage \/ Exit

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ method \in {"next", "context"}
  /\ by \in Middleware
  /\ url \in {"original", "target"}
  /\ position \in 1..(Count + 1)
  /\ Len(entered) \in 0..(2 * Count)
  /\ Len(sawTarget) = Len(entered)
  /\ Len(open) + Len(exited) = Len(entered)
  /\ rendered \in {"nothing", "original", "target"}

\* The original page never renders.
OnlyTargetRenders == rendered # "original"

\* next(path) carries on with the rest: no middleware runs twice.
NextPathContinues ==
  method = "next" => \A k \in 1..Len(entered) : entered[k] = k

\* context.rewrite(path) runs every middleware again from the first.
ContextRewriteRestarts ==
  method = "context" /\ rendered # "nothing" =>
    /\ Len(entered) = by + Count
    /\ \A k \in Middleware : entered[by + k] = k

\* Exactly the runs after the rewrite see the target URL.
LaterRunsSeeTarget == \A k \in 1..Len(entered) : sawTarget[k] = (k > by)

\* Code after await next() or await context.rewrite() still unwinds.
ExitsInReverse ==
  \A k \in 1..Len(exited) : exited[k] = entered[Len(entered) + 1 - k]
=============================================================================
