// Signed review threads use the same file and identity as agent replies. No browser or server is required.
import { writeFile } from "node:fs/promises";

const decode = (s) =>
  s.replace(/&(?:#(x[0-9a-f]+|\d+)|quot|apos|lt|gt|amp|nbsp);/gi, (m, n) => {
    if (n) {
      const cp = n[0].toLowerCase() === "x" ? parseInt(n.slice(1), 16) : Number(n);
      return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "�";
    }
    return { "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">", "&amp;": "&", "&nbsp;": " " }[
      m.toLowerCase()
    ];
  });

/** Finds a marked block, balancing nested tags. Scripts, styles and HTML comments are never anchors or words. */
export function blockText(html, id) {
  const clean = html.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  const tags = [...clean.matchAll(/<\/?([a-z][\w:-]*)\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)];
  const marked = tags.filter(
    (m) =>
      !m[0].startsWith("</") &&
      decode(
        /\sdata-pipeup-id\s*=\s*(?:"([^"]*)"|'([^']*)')/i
          .exec(m[0])
          ?.slice(1)
          .find((x) => x !== undefined) ?? "",
      ) === id,
  );
  if (marked.length !== 1)
    throw new Error(
      marked.length
        ? `anchor ${id} appears more than once; give each block a unique data-pipeup-id`
        : `no block has data-pipeup-id="${id}"; use a stable id from this page`,
    );
  const start = marked[0];
  let end = start.index + start[0].length;
  if (
    !/\/>$/.test(start[0]) &&
    !/^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i.test(start[1])
  ) {
    let depth = 1;
    for (const t of tags.filter(
      (t) => t.index > start.index && t[1].toLowerCase() === start[1].toLowerCase(),
    )) {
      depth += t[0].startsWith("</") ? -1 : /\/>$/.test(t[0]) ? 0 : 1;
      if (!depth) {
        end = t.index;
        break;
      }
    }
    if (depth) throw new Error(`the block ${id} has no closing tag; close it before commenting`);
  }
  return decode(clean.slice(start.index + start[0].length, end).replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

export async function comment(args, helpers) {
  const { core, pageDoc, readPage, loadAgent, signedName, readReplies } = helpers;
  if (typeof args.page !== "string" || typeof args.anchor !== "string" || !args.anchor || !args._[0]?.trim())
    throw new Error('use comment --page <page.html> --anchor <data-pipeup-id> "<words>"');
  const { id: doc, listed, replies } = await pageDoc(args.page);
  const { identity, name } = await loadAgent();
  if (!listed.includes(identity.publicKey))
    throw new Error(
      `this page does not list your agent. Ask the owner to add this public key to data-pipeup-agents: ${identity.publicKey}`,
    );
  const text = blockText(await readPage(args.page), args.anchor);
  const quote = typeof args.quote === "string" ? args.quote.trim() : "";
  const offset = quote ? text.indexOf(quote) : -1;
  if (quote && offset < 0)
    throw new Error("the quoted words are not in this block; quote words from the current page");
  const { computeOpId, signOp, checkOp, fingerprint } = await core();
  const ops = await readReplies(replies, doc);
  const body = {
    v: 1,
    kind: "create",
    id: "",
    thread: "",
    doc,
    author: identity.publicKey,
    name: signedName(name),
    clock: Math.max(Math.floor(Date.now() / 1000), ...ops.map((o) => o.body.clock + 1)),
    at: Date.now(),
    text: args._[0].trim(),
    anchor: {
      id: args.anchor,
      path: "",
      fingerprint: fingerprint(text),
      snapshot: text.slice(0, 500),
      ...(quote
        ? {
            quote: {
              exact: quote,
              prefix: text.slice(Math.max(0, offset - 32), offset),
              suffix: text.slice(offset + quote.length, offset + quote.length + 32),
            },
          }
        : {}),
    },
  };
  body.id = await computeOpId(body);
  body.thread = body.id;
  const op = await signOp(body, identity);
  if (!(await checkOp(op)))
    throw new Error(
      "the comment or anchor is too long or invalid; use at most 10,000 characters and a block id of at most 200 characters",
    );
  await writeFile(
    replies,
    `(globalThis.pipeupReplies ||= []).push(${JSON.stringify({ format: "pipeup-replies", v: 1, doc, ops: [...ops, op] })});\n`,
  );
  console.log(`Created thread ${body.id} in ${replies}. The owner resolves; reply with --thread ${body.id}.`);
}
