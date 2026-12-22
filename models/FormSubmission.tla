--------------------------- MODULE FormSubmission ---------------------------
EXTENDS Naturals, FiniteSets

\* One HTML form that posts to an action, submitted up to twice and reloaded
\* once. The page either renders the answer ("plain"), redirects after a
\* successful action ("redirect"), or uses the ClientRouter ("router").

MaxSubmits == 2
MaxReloads == 1

\* sent numbers the POST requests, and ran holds those the handler ran for.
\* waiting is the request the page waits for, and shown the one whose result
\* it displays, with 0 for none. entry is what a reload would repeat.
VARIABLES style, submits, reloads, resends, sent, ran, waiting, shown, entry

vars ==
  <<style, submits, reloads, resends, sent, ran, waiting, shown, entry>>

Init ==
  /\ style \in {"plain", "redirect", "router"}
  /\ submits = 0
  /\ reloads = 0
  /\ resends = 0
  /\ sent = 0
  /\ ran = {}
  /\ waiting = 0
  /\ shown = 0
  /\ entry = "get"

\* Submitting again drops the answer to the first request, not the request.
Submit ==
  /\ submits < MaxSubmits
  /\ submits' = submits + 1
  /\ sent' = sent + 1
  /\ waiting' = sent + 1
  /\ UNCHANGED <<style, reloads, resends, ran, shown, entry>>

RunHandler(r) ==
  /\ r \in 1..sent
  /\ r \notin ran
  /\ ran' = ran \cup {r}
  /\ UNCHANGED
       <<style, submits, reloads, resends, sent, waiting, shown, entry>>

\* The router pushes a history entry, which the browser reloads with a GET.
Answer ==
  /\ waiting \in ran
  /\ waiting' = 0
  /\ shown' = IF style = "redirect" THEN 0 ELSE waiting
  /\ entry' = IF style = "plain" THEN "post" ELSE "get"
  /\ UNCHANGED <<style, submits, reloads, resends, sent, ran>>

\* The router answers a failed fetch by loading the same URL with a GET.
LoseResponse ==
  /\ style = "router"
  /\ waiting # 0
  /\ waiting' = 0
  /\ shown' = 0
  /\ entry' = "get"
  /\ UNCHANGED <<style, submits, reloads, resends, sent, ran>>

ReloadGet ==
  /\ entry = "get"
  /\ waiting = 0
  /\ reloads < MaxReloads
  /\ reloads' = reloads + 1
  /\ shown' = 0
  /\ UNCHANGED <<style, submits, resends, sent, ran, waiting, entry>>

ReloadPost ==
  /\ entry = "post"
  /\ waiting = 0
  /\ reloads < MaxReloads
  /\ reloads' = reloads + 1
  /\ resends' = resends + 1
  /\ sent' = sent + 1
  /\ waiting' = sent + 1
  /\ UNCHANGED <<style, submits, ran, shown, entry>>

Next ==
  \/ Submit
  \/ \E r \in 1..(MaxSubmits + MaxReloads) : RunHandler(r)
  \/ Answer
  \/ LoseResponse
  \/ ReloadGet
  \/ ReloadPost

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ style \in {"plain", "redirect", "router"}
  /\ submits \in 0..MaxSubmits
  /\ reloads \in 0..MaxReloads
  /\ resends \in 0..MaxReloads
  /\ sent \in 0..(MaxSubmits + MaxReloads)
  /\ ran \subseteq 1..sent
  /\ waiting \in 0..sent
  /\ shown \in 0..sent
  /\ entry \in {"get", "post"}

\* With a redirect or the router, only a submit can run the handler.
OneRunPerSubmit == style # "plain" => Cardinality(ran) <= submits

\* Reloading a plain answer runs the handler once more than was submitted.
PlainReloadRunsAgain ==
  resends > 0 /\ waiting = 0 /\ ran = 1..sent => Cardinality(ran) > submits

\* A settled page never shows the result of a submission it gave up on.
ShowsLatestResult == waiting = 0 /\ shown # 0 => shown = sent

\* A redirected page cannot read the action result.
RedirectDropsResult == style = "redirect" => shown = 0

\* Reloading a page from the router loses the result it displayed.
RouterReloadDropsResult ==
  [][style = "router" /\ reloads' > reloads => shown' = 0]_vars
=============================================================================
