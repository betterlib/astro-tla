import { readJournal } from "../lib/journal.js";

export const prerender = false;

export const GET = ({ url }) =>
  Response.json(readJournal(url.searchParams.get("key")));
