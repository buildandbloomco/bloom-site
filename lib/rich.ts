/** Notebook pages are stored as simple HTML (bold, lists, checklists). Older pages are plain text. */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const isHtml = (s: string) => /^\s*<(p|h[23]|ul|ol|blockquote|hr)[\s>]/i.test(s);
/** Plain text from before formatting existed becomes paragraphs */
export function toHtml(body: string) {
  if (!body) return "";
  if (isHtml(body)) return body;
  return body.split("\n").map((l) => `<p>${esc(l)}</p>`).join("");
}
/** Plain text for previews in lists and emails */
export function toText(body: string) {
  if (!isHtml(body)) return body;
  return body
    .replace(/<\/(p|h[23]|li|blockquote)>/gi, "\n").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/\n{2,}/g, "\n").trim();
}
