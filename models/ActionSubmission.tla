-------------------------- MODULE ActionSubmission --------------------------
EXTENDS Naturals

\* Two identical calls to one action from client code, as a double click
\* makes. The network may reorder requests and responses, or lose either.

Calls == {"first", "second"}

\* runs[c] counts handler runs for call c, and total counts all of them.
\* The handler returns the new total, so returned[c] identifies its run.
VARIABLES call, runs, total, returned, received

vars == <<call, runs, total, returned, received>>

Zero == [c \in Calls |-> 0]

Init ==
  /\ call = [c \in Calls |-> "idle"]
  /\ runs = Zero
  /\ total = 0
  /\ returned = Zero
  /\ received = Zero

Submit(c) ==
  /\ call[c] = "idle"
  /\ call' = [call EXCEPT ![c] = "sent"]
  /\ UNCHANGED <<runs, total, returned, received>>

RunHandler(c) ==
  /\ call[c] = "sent"
  /\ call' = [call EXCEPT ![c] = "handled"]
  /\ runs' = [runs EXCEPT ![c] = @ + 1]
  /\ total' = total + 1
  /\ returned' = [returned EXCEPT ![c] = total + 1]
  /\ UNCHANGED received

Receive(c) ==
  /\ call[c] = "handled"
  /\ call' = [call EXCEPT ![c] = "resolved"]
  /\ received' = [received EXCEPT ![c] = returned[c]]
  /\ UNCHANGED <<runs, total, returned>>

\* The caller sees the same failure whether or not the handler ran.
LoseConnection(c) ==
  /\ call[c] \in {"sent", "handled"}
  /\ call' = [call EXCEPT ![c] = "rejected"]
  /\ UNCHANGED <<runs, total, returned, received>>

Next ==
  \E c \in Calls :
    Submit(c) \/ RunHandler(c) \/ Receive(c) \/ LoseConnection(c)

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ call \in [Calls ->
       {"idle", "sent", "handled", "resolved", "rejected"}]
  /\ runs \in [Calls -> 0..2]
  /\ total \in 0..4
  /\ returned \in [Calls -> 0..4]
  /\ received \in [Calls -> 0..4]

\* Astro never retries a call.
AtMostOneRunPerCall == \A c \in Calls : runs[c] <= 1

\* A call resolves only after its own handler run.
ResolvesAfterItsRun == \A c \in Calls : call[c] = "resolved" => runs[c] = 1

\* A call resolves with the result of its own run, not the other call's.
ReceivesOwnResult ==
  \A c \in Calls : call[c] = "resolved" => received[c] = returned[c]

\* Identical calls are not merged: when both resolve, the handler ran twice.
IdenticalCallsBothRun ==
  (\A c \in Calls : call[c] = "resolved") => total = 2
=============================================================================
