--------------------------- MODULE MiddlewareError ---------------------------
EXTENDS Naturals

\* One request through sequence(m1, m2) on a site with an on-demand 500.astro,
\* where the page or one middleware throws every time it runs. Astro renders
\* the error page through the middleware, and without it if that throws too.

Count == 2
Middleware == 1..Count
Page == Count + 1

\* fault is what throws, and catcher the middleware with a try block around
\* await next(), with 0 for none. depth counts the middleware still open.
VARIABLES fault, catcher, pass, phase, depth, runs, resumed, status, body

vars == <<fault, catcher, pass, phase, depth, runs, resumed, status, body>>

Init ==
  /\ fault \in 0..Page
  /\ catcher \in 0..Count
  /\ pass = "request"
  /\ phase = "inward"
  /\ depth = 0
  /\ runs = [i \in Middleware |-> 0]
  /\ resumed = {}
  /\ status = 200
  /\ body = "none"

Enter ==
  /\ phase = "inward"
  /\ pass # "error-without-middleware"
  /\ depth < Count
  /\ depth' = depth + 1
  /\ runs' = [runs EXCEPT ![depth + 1] = @ + 1]
  /\ phase' = IF fault = depth + 1 THEN "throwing" ELSE "inward"
  /\ UNCHANGED <<fault, catcher, pass, resumed, status, body>>

RenderPage ==
  /\ phase = "inward"
  /\ pass = "request"
  /\ depth = Count
  /\ phase' = IF fault = Page THEN "throwing" ELSE "outward"
  /\ body' = IF fault = Page THEN "none" ELSE "page"
  /\ UNCHANGED <<fault, catcher, pass, depth, runs, resumed, status>>

RenderErrorPage ==
  /\ phase = "inward"
  /\ \/ pass = "error" /\ depth = Count
     \/ pass = "error-without-middleware"
  /\ phase' = "outward"
  /\ body' = "error-page"
  /\ UNCHANGED <<fault, catcher, pass, depth, runs, resumed, status>>

\* A middleware runs its code after await next() and returns.
Resume ==
  /\ phase = "outward"
  /\ depth > 0
  /\ depth' = depth - 1
  /\ resumed' = IF pass = "request" THEN resumed \cup {depth} ELSE resumed
  /\ UNCHANGED <<fault, catcher, pass, phase, runs, status, body>>

\* The try block is around next(), so it misses what its own middleware throws.
Catches(i) == catcher = i /\ fault # i

Unwind ==
  /\ phase = "throwing"
  /\ depth > 0
  /\ depth' = depth - 1
  /\ phase' = IF Catches(depth) THEN "outward" ELSE "throwing"
  /\ body' = IF Catches(depth) THEN "from-catch" ELSE body
  /\ UNCHANGED <<fault, catcher, pass, runs, resumed, status>>

StartErrorPass ==
  /\ phase = "throwing"
  /\ depth = 0
  /\ pass' = IF pass = "request" THEN "error" ELSE "error-without-middleware"
  /\ phase' = "inward"
  /\ status' = 500
  /\ UNCHANGED <<fault, catcher, depth, runs, resumed, body>>

Next ==
  \/ Enter
  \/ RenderPage
  \/ RenderErrorPage
  \/ Resume
  \/ Unwind
  \/ StartErrorPass

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ fault \in 0..Page
  /\ catcher \in 0..Count
  /\ pass \in {"request", "error", "error-without-middleware"}
  /\ phase \in {"inward", "throwing", "outward"}
  /\ depth \in 0..Count
  /\ runs \in [Middleware -> 0..2]
  /\ resumed \subseteq Middleware
  /\ status \in {200, 500}
  /\ body \in {"none", "page", "error-page", "from-catch"}

Done == phase = "outward" /\ depth = 0

Uncaught == Done /\ fault # 0 /\ body # "from-catch"

\* An error nobody catches ends in the error page with status 500.
UncaughtShowsErrorPage ==
  Uncaught => status = 500 /\ body = "error-page"

\* When the page throws, every middleware runs again for the error page.
PageErrorRunsMiddlewareTwice ==
  Uncaught /\ fault = Page => \A i \in Middleware : runs[i] = 2

\* A middleware that also throws for the error page is left out of it.
FailingMiddlewareIsSkipped ==
  Done /\ body = "error-page" /\ fault \in Middleware =>
    pass = "error-without-middleware"

\* An error skips the code after await next() all the way out.
ErrorSkipsCodeAfterNext == status = 500 => resumed = {}

\* Catching the error means no error page and no second middleware run.
CatchPreventsRerun ==
  body = "from-catch" =>
    \A i \in Middleware : runs[i] <= 1
=============================================================================
