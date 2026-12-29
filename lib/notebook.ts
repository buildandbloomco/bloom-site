import "server-only";
import { kv } from "./kv";
import { newId } from "./crypto";
import { showBody } from "./rich-server";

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
  /** Set when you edit a shared page; cleared when the client edits it again */
  editedBy?: string | null;
}
export interface NotebookPrompt { id: string; text: string; sessionId: string; createdAt: string }
export interface Notebook { clientId: string; entries: NotebookEntry[]; prompts: NotebookPrompt[] }

const KEY = "bb:notebooks";
export const LIMITS = { entries: 500, title: 140, body: 80000, prompt: 400, prompts: 60 };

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
    entries: nb.entries.filter((e) => e.shared).map((e) => ({ ...e, html: showBody(e.body) })).sort((a, b) => (b.sharedAt ?? "").localeCompare(a.sharedAt ?? "")),
  };
}
export type SharedNotebook = ReturnType<typeof sharedView>;

/* ---------- Jadon's own notebook (admin) ---------- */
const ADMIN_KEY = "bb:notebook:admin";
const SEEN_KEY = "bb:notebook:seen";

export async function getMyNotebook(): Promise<{ entries: NotebookEntry[] }> {
  return (await kv().get<{ entries: NotebookEntry[] }>(ADMIN_KEY)) ?? { entries: [] };
}
export async function saveMyNotebook(nb: { entries: NotebookEntry[] }) { await kv().set(ADMIN_KEY, nb); }

export interface SharedPage extends NotebookEntry { clientId: string; seen: boolean }
/** Every page any client has shared with you, newest first. Private pages never leave a client's notebook. */
export async function allSharedPages(): Promise<SharedPage[]> {
  const [books, seen] = await Promise.all([kv().hgetall<Notebook>(KEY), kv().hgetall<string>(SEEN_KEY)]);
  const out: SharedPage[] = [];
  for (const [clientId, nb] of Object.entries(books)) {
    for (const e of nb?.entries ?? []) if (e.shared) out.push({ ...e, clientId, seen: seen[`${clientId}:${e.id}`] === e.updatedAt });
  }
  return out.sort((a, b) => (b.sharedAt ?? b.updatedAt).localeCompare(a.sharedAt ?? a.updatedAt));
}
/** Marks a shared page as read. If the client edits it later, it shows as new again. */
export async function markSeen(clientId: string, entryId: string, updatedAt: string) { await kv().hset(SEEN_KEY, `${clientId}:${entryId}`, updatedAt); }
export async function unseenShared() { return (await allSharedPages()).filter((p) => !p.seen).length; }

/* ---------- Your replies on a client's shared page ---------- */
/** Kept apart from the client's notebook so a reply can never touch their writing. */
export interface NotebookReply { id: string; entryId: string; body: string; createdAt: string; readAt: string | null }
const REPLY_KEY = "bb:notebook:replies";
export const REPLY_MAX = 4000;

export async function getReplies(clientId: string): Promise<NotebookReply[]> {
  return (await kv().hget<NotebookReply[]>(REPLY_KEY, clientId)) ?? [];
}
export async function saveReplies(clientId: string, list: NotebookReply[]) { await kv().hset(REPLY_KEY, clientId, list); }
export async function allReplies(): Promise<Record<string, NotebookReply[]>> {
  return (await kv().hgetall<NotebookReply[]>(REPLY_KEY)) ?? {};
}
