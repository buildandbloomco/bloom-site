import "server-only";
import { kv } from "./kv";
import { newId } from "./crypto";

/**
 * A client's notebook. Entries are private to the client unless they turn on "Share with Jadon".
 * Private entries are never sent to the admin side: only sharedView() is used there.
 */
export interface NotebookEntry {
  id: string;
  title: string;
  body: string;
  /** Plan session this entry is about, or "" */
  sessionId: string;
  /** The prompt it answers, or "" */
  promptId: string;
  shared: boolean;
  sharedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface NotebookPrompt { id: string; text: string; sessionId: string; createdAt: string }
export interface Notebook { clientId: string; entries: NotebookEntry[]; prompts: NotebookPrompt[] }

const KEY = "bb:notebooks";
export const LIMITS = { entries: 500, title: 140, body: 20000, prompt: 400, prompts: 60 };

export async function getNotebook(clientId: string): Promise<Notebook> {
  const nb = await kv().hget<Notebook>(KEY, clientId);
  return { clientId, entries: nb?.entries ?? [], prompts: nb?.prompts ?? [] };
}
export async function saveNotebook(nb: Notebook) { await kv().hset(KEY, nb.clientId, nb); }

export function newEntry(promptId = "", sessionId = ""): NotebookEntry {
  const now = new Date().toISOString();
  return { id: newId(), title: "", body: "", sessionId, promptId, shared: false, sharedAt: null, createdAt: now, updatedAt: now };
}

export function newPrompt(text: string, sessionId: string): NotebookPrompt {
  return { id: newId(), text: text.trim().slice(0, LIMITS.prompt), sessionId, createdAt: new Date().toISOString() };
}

/** Prompts the client has not written an entry for yet */
export function openPrompts(nb: Notebook) {
  const answered = new Set(nb.entries.map((e) => e.promptId).filter(Boolean));
  return nb.prompts.filter((p) => !answered.has(p.id));
}

/** What the admin side may see: prompts, and only the entries the client chose to share */
export function sharedView(nb: Notebook) {
  return {
    prompts: nb.prompts,
    answered: nb.entries.filter((e) => e.promptId).map((e) => e.promptId),
    entries: nb.entries.filter((e) => e.shared).sort((a, b) => (b.sharedAt ?? "").localeCompare(a.sharedAt ?? "")),
  };
}
export type SharedNotebook = ReturnType<typeof sharedView>;
