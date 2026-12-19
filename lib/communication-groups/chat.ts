/**
 * Group chat (owner 2026-12-19): the website's rules for reactions, @tags and choice questions, with no React
 * (unit-tested in tests/group-chat.test.mjs). The backend decides who may do what; these only choose what to show.
 */
import type { GroupReactionType } from "@/lib/api/communication-groups";

/** The reactions, in the order they are offered. */
export const REACTIONS: readonly { type: GroupReactionType; emoji: string; label: string }[] = [
  { type: "LIKE", emoji: "👍", label: "Like" },
  { type: "LOVE", emoji: "❤️", label: "Love" },
  { type: "CELEBRATE", emoji: "🎉", label: "Celebrate" },
  { type: "LAUGH", emoji: "😂", label: "Funny" },
  { type: "QUESTION", emoji: "❓", label: "I have the same question" },
];
export const reactionOf = (type: GroupReactionType) => REACTIONS.find((r) => r.type === type) ?? REACTIONS[0];

/** Choice questions: the backend's limits. */
export const POLL = { questionMax: 300, optionMax: 120, minOptions: 2, maxOptions: 10 } as const;

/** Why a choice question cannot be posted yet (null: ready). Empty option boxes are ignored. */
export function pollProblem(question: string, options: string[], closesAt?: string | null, now: Date = new Date()): string | null {
  const q = question.trim();
  if (q.length < 2) return "Write the question (at least 2 characters).";
  if (q.length > POLL.questionMax) return `A question can have at most ${POLL.questionMax} characters.`;
  const filled = options.map((o) => o.trim().replace(/\s+/g, " ")).filter(Boolean);
  if (filled.length < POLL.minOptions) return `Give at least ${POLL.minOptions} options.`;
  if (filled.length > POLL.maxOptions) return `A question can have at most ${POLL.maxOptions} options.`;
  const long = filled.find((o) => o.length > POLL.optionMax);
  if (long) return `An option can have at most ${POLL.optionMax} characters.`;
  const seen = new Set<string>();
  for (const o of filled) {
    if (seen.has(o.toLowerCase())) return `The option "${o}" is there twice. Remove one.`;
    seen.add(o.toLowerCase());
  }
  if (closesAt) {
    const d = new Date(closesAt);
    if (Number.isNaN(d.getTime())) return "Give the closing time as a date and time.";
    if (d.getTime() <= now.getTime()) return "The closing time must be in the future.";
  }
  return null;
}

/** The options as sent: trimmed, single spaces, empty boxes left out. */
export const pollOptions = (options: string[]) => options.map((o) => o.trim().replace(/\s+/g, " ")).filter(Boolean);

/** A share of the answers, rounded: 0 when nobody answered. */
export const percent = (count: number, total: number) => (total > 0 ? Math.round((count / total) * 100) : 0);

export type TextPart = { text: string; tag?: { username: string; userId: string | null } };

/**
 * A message's text split for display: each "@username" of a member the backend found tagged (and "@all" when it was
 * tagged) becomes a tag; everything else stays text. An e-mail address is never a tag.
 */
export function withTags(body: string, mentions: { id: string; username: string }[] = [], mentionsAll = false): TextPart[] {
  const known = new Map(mentions.map((m) => [m.username.toLowerCase(), m.id]));
  const parts: TextPart[] = [];
  let last = 0;
  for (const m of body.matchAll(/(^|[^a-z0-9._@-])@([a-z0-9._-]{2,40})/gi)) {
    const name = m[2].replace(/[.-]+$/, "");
    const key = name.toLowerCase();
    const isAll = key === "all" && mentionsAll;
    if (!isAll && !known.has(key)) continue;
    const start = (m.index ?? 0) + m[1].length;
    if (start > last) parts.push({ text: body.slice(last, start) });
    parts.push({ text: `@${name}`, tag: { username: key, userId: isAll ? null : known.get(key) ?? null } });
    last = start + 1 + name.length;
  }
  if (last < body.length) parts.push({ text: body.slice(last) });
  return parts;
}

/** The "@…" being typed just before the caret (for the suggestions), or null. */
export function tagBeingTyped(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const m = /(^|[^a-z0-9._@-])@([a-z0-9._-]{0,40})$/i.exec(before);
  if (!m) return null;
  return { start: caret - m[2].length - 1, query: m[2].toLowerCase() };
}

/** The text with the "@…" being typed replaced by "@username " and where the caret goes next. */
export function insertTag(text: string, caret: number, username: string): { text: string; caret: number } {
  const t = tagBeingTyped(text, caret);
  if (!t) return { text, caret };
  const inserted = `@${username} `;
  return { text: text.slice(0, t.start) + inserted + text.slice(caret), caret: t.start + inserted.length };
}

/** "Closes 19 Dec, 18:00" / "Closed" / null for an open question without a closing time. */
export function pollStatus(p: { open: boolean; closesAt: string | null }, format: (iso: string) => string): string | null {
  if (!p.open) return "Closed";
  return p.closesAt ? `Closes ${format(p.closesAt)}` : null;
}

/** A who-chose-what list as a CSV text (option, username, LMS role, answered at). */
export function votersCsv(options: { label: string; voters: { username: string | null; role: string | null; answeredAt: string }[] }[]): string {
  const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const rows = [["Option", "Username", "Role", "Answered at"]];
  for (const o of options) for (const v of o.voters) rows.push([o.label, v.username ? `@${v.username}` : "Former member", v.role ?? "", v.answeredAt]);
  return rows.map((r) => r.map(cell).join(",")).join("\n");
}
