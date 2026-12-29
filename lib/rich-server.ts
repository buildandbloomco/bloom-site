import "server-only";
import sanitizeHtml from "sanitize-html";
import { isHtml, toHtml, toText } from "./rich";

/** Only the formatting the notebook toolbar can make survives: no links, images, scripts or styles. */
export function cleanBody(body: string, max: number) {
  if (!isHtml(body)) return body.slice(0, max);
  const html = sanitizeHtml(body, {
    allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "s", "h2", "h3", "ul", "ol", "li", "blockquote", "hr", "label", "input", "div", "span"],
    allowedAttributes: { ul: ["data-type"], li: ["data-type", "data-checked"], input: ["type", "checked"], ol: ["start"] },
    allowedSchemes: [],
    exclusiveFilter: (f) => f.tag === "input" && f.attribs.type !== "checkbox",
  });
  if (html.length > max) return html.slice(0, max).replace(/<[^>]*$/, "");
  return !toText(html).trim() && !/data-type="taskList"/.test(html) ? "" : html;
}
/** Safe HTML for showing a page read-only: checkboxes can't be ticked and are labeled for screen readers */
export function showBody(body: string) {
  const html = cleanBody(toHtml(body), 200000);
  return html.replace(/<input([^>]*)>/g, (_m, a: string) => `<input${a} tabindex="-1" aria-readonly="true" aria-label="${/checked/.test(a) ? "Done" : "Not done yet"}">`);
}
