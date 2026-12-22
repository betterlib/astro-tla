import { createJournal } from "./journal.mjs";

/** Checks the StreamingNesting contract against the adapter server. */
export async function checkStreamingNesting(origin, expect) {
  const render = async (query) => {
    const journal = createJournal(origin);
    const response = await fetch(`${origin}/nested?key=${journal.key}${query}`);
    const html = await response.text();
    return {
      html,
      parts: [...html.matchAll(/data-part="(\w+)"/g)]
        .map(([, name]) => name)
        .join(" "),
      journal: await journal.read(),
    };
  };
  const inOrder = (journal, ...entries) =>
    entries.every(
      (entry, i) =>
        journal.includes(entry) &&
        (i === 0 || journal.indexOf(entries[i - 1]) < journal.indexOf(entry))
    );

  const rendered = await render("");
  expect(
    "nested and slotted components start after the parent's frontmatter",
    inOrder(rendered.journal, "parent:end", "nested:start") &&
      inOrder(rendered.journal, "parent:end", "slotted:start")
  );
  expect(
    "a sibling starts without waiting for the parent",
    inOrder(rendered.journal, "sibling:start", "parent:end")
  );
  expect(
    "nested and slotted components stream in the parent's place",
    rendered.parts === "parent nested slotted sibling"
  );

  const hidden = await render("&hide-slot");
  expect(
    "a component in an unrendered slot never runs",
    hidden.parts === "parent nested sibling" &&
      !hidden.journal.includes("slotted:start")
  );
  expect(
    "an expression in an unrendered slot is still evaluated first",
    !hidden.html.includes("slot expression") &&
      inOrder(hidden.journal, "expression", "parent:start")
  );
}
