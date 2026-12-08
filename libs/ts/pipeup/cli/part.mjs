// The part of a page a question is about (spec §15h), read from the page's markup for `pipeup ask`: the element marked
// `data-pipeup-id="<id>"`, its text as the browser's textContent gives it, and the same fingerprint and snapshot the
// page would make for a comment on it. A fingerprint that doesn't match only shows the thread as moved.

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const RAW = new Set(["script", "style", "textarea", "title"]);
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : all;
    }
    return NAMED[e.toLowerCase()] ?? all;
  });

/** The browser's whitespace rule for fingerprints: runs of white space become one space, ends trimmed. */
export const normalize = (text) => text.replace(/\s+/g, " ").trim();

/** FNV-1a over the normalised text, as the page computes it. */
export function fingerprint(text) {
  const s = normalize(text);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The element marked with `id`: its tag name and its text (null when the page has no such element). Comments are
 * dropped; script and style text is kept, as textContent keeps it.
 */
export function partText(html, id) {
  const open = new RegExp(`<([a-z][\\w-]*)\\b[^>]*\\sdata-pipeup-id\\s*=\\s*(["'])${esc(id)}\\2[^>]*>`, "i").exec(html);
  if (!open) return null;
  const tag = open[1].toLowerCase();
  if (VOID.has(tag)) return { tag, text: "" };
  const from = open.index + open[0].length;
  const TOKEN = /<!--[\s\S]*?-->|<(\/?)([a-z][\w-]*)\b[^>]*?(\/?)>/gi;
  TOKEN.lastIndex = from;
  let depth = 1;
  let end = html.length;
  let text = "";
  let at = from;
  let raw = RAW.has(tag) ? tag : "";
  for (let m; (m = TOKEN.exec(html)); ) {
    const name = (m[2] ?? "").toLowerCase();
    if (raw) {
      if (m[1] && name === raw) {
        text += html.slice(at, m.index);
        at = TOKEN.lastIndex;
        raw = "";
        if (name === tag && !--depth) {
          end = m.index;
          break;
        }
      }
      continue;
    }
    text += decode(html.slice(at, m.index));
    at = TOKEN.lastIndex;
    if (!name || m[3] || VOID.has(name)) continue;
    if (m[1]) {
      if (name === tag && !--depth) {
        end = m.index;
        break;
      }
    } else {
      if (name === tag) depth++;
      if (RAW.has(name)) raw = name;
    }
  }
  if (end === html.length) text += decode(html.slice(at));
  return { tag, text };
}

/** The kind of thing it is, by tag, as the page names kinds (anchor clues); anything else is a box. */
const KIND = Object.fromEntries(
  [
    ["h", "h1 h2 h3 h4 h5 h6"],
    ["img", "img svg picture canvas"],
    ["button", "button"],
    ["link", "a"],
    ["field", "input select textarea"],
    ["media", "video audio iframe object embed"],
    ["p", "p li blockquote pre dd dt figcaption td th caption summary"],
  ].flatMap(([kind, tags]) => tags.split(" ").map((t) => [t, kind])),
);

/** The anchor a question is pinned to: the marked element itself, as a comment on it would be. */
export function anchorFor(html, id) {
  const found = partText(html, id);
  if (!found) return null;
  return {
    id,
    path: "",
    fingerprint: fingerprint(found.text),
    snapshot: normalize(found.text).slice(0, 500),
    kind: KIND[found.tag] ?? "box",
  };
}
