-------------------------- MODULE StreamingNesting --------------------------
EXTENDS Naturals, Sequences

\* One on-demand page with an async parent and an async sibling after it. The
\* parent's own template has a nested component, and the page passes the
\* parent a slot holding a component and an expression.

Components == {"parent", "nested", "slotted", "sibling"}

VARIABLES rendersSlot, component, slotExpression, written

vars == <<rendersSlot, component, slotExpression, written>>

Document ==
  IF rendersSlot
    THEN <<"parent", "nested", "slotted", "sibling">>
    ELSE <<"parent", "nested", "sibling">>

Init ==
  /\ rendersSlot \in BOOLEAN
  /\ component = [c \in Components |-> "waiting"]
  /\ slotExpression = "waiting"
  /\ written = <<>>

StartPage ==
  /\ slotExpression = "waiting"
  /\ slotExpression' = "evaluated"
  /\ component' =
       [component EXCEPT !["parent"] = "running", !["sibling"] = "running"]
  /\ UNCHANGED <<rendersSlot, written>>

\* Only a finished parent frontmatter gives a template with children to start.
SettleParent ==
  /\ component["parent"] = "running"
  /\ component' =
       [component EXCEPT
         !["parent"] = "settled",
         !["nested"] = "running",
         !["slotted"] = IF rendersSlot THEN "running" ELSE "waiting"]
  /\ UNCHANGED <<rendersSlot, slotExpression, written>>

SettleOther(c) ==
  /\ c # "parent"
  /\ component[c] = "running"
  /\ component' = [component EXCEPT ![c] = "settled"]
  /\ UNCHANGED <<rendersSlot, slotExpression, written>>

Write ==
  /\ Len(written) < Len(Document)
  /\ component[Document[Len(written) + 1]] = "settled"
  /\ written' = Append(written, Document[Len(written) + 1])
  /\ UNCHANGED <<rendersSlot, component, slotExpression>>

Next ==
  \/ StartPage
  \/ SettleParent
  \/ \E c \in Components : SettleOther(c)
  \/ Write

Spec == Init /\ [][Next]_vars

TypeOK ==
  /\ rendersSlot \in BOOLEAN
  /\ component \in [Components -> {"waiting", "running", "settled"}]
  /\ slotExpression \in {"waiting", "evaluated"}
  /\ Len(written) \in 0..4

\* Nested and slotted components start only after the parent's frontmatter.
ChildrenWaitForParent ==
  \A c \in {"nested", "slotted"} :
    component[c] # "waiting" => component["parent"] = "settled"

\* A sibling starts together with the parent instead of after it.
SiblingStartsWithParent ==
  component["parent"] # "waiting" => component["sibling"] # "waiting"

\* A component in a slot the parent does not render never runs.
UnrenderedSlotStaysIdle ==
  ~rendersSlot => component["slotted"] = "waiting"

\* An expression in the slot is evaluated before the parent decides.
SlotExpressionRunsFirst ==
  component["parent"] # "waiting" => slotExpression = "evaluated"

\* The slot and the nested component stream in the parent's place.
WritesInDocumentOrder ==
  \A k \in 1..Len(written) : written[k] = Document[k]
=============================================================================
