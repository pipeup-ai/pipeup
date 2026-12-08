// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AddonHost, SignedOp, Thread } from "pipeup";
import { startLink } from "../src/link";
import { agentPrompt } from "../src/prompt";
import { listedAgents, questionOf, repliesUrl, startReplies } from "../src/replies";

const A = "A".repeat(43);
const B = "B".repeat(43);
const id = (n: string) => n.padEnd(43, "_");

describe("Copy for my agent", () => {
  const meta = {
    title: "Daily briefing",
    url: "file:///a/brief.html",
    doc: "doc-id-123",
    comments: "1. [t-4f2a] On Markets: Put the rates chart first. (Sam)",
    open: 1,
    resolved: 2,
    replies: "file:///a/brief.replies.js",
    listed: true,
  };

  it("carries the open comments, says where they live, and how to answer in a replies block", () => {
    const p = agentPrompt(meta);
    expect(p).toContain("They are not in the page's file");
    expect(p).toContain("## 1 open comment");
    expect(p).toContain("Put the rates chart first");
    expect(p).toContain("(2 resolved comments left out.)");
    expect(p).toContain("```pipeup-replies");
    expect(p).toContain("Never resolve, reopen, edit or delete");
  });

  it("on a page that names its edition, carries that edition's comments and counts the earlier ones left out", () => {
    const p = agentPrompt({ ...meta, edition: "2026-10-21", earlier: 2 });
    expect(p).toContain("## 1 open comment on the 2026-10-21 edition");
    expect(p).toContain("(2 resolved comments and 2 open comments on earlier editions left out.)");
    expect(agentPrompt({ ...meta, resolved: 0, earlier: 1 })).toContain(
      "(1 open comment on earlier editions left out.)",
    );
  });

  it("says how to sign with the page's document id, and carries no key", () => {
    const p = agentPrompt(meta);
    expect(p).toContain("reply --print --doc doc-id-123");
    expect(p).toContain("This page lists an agent's key");
    expect(p).not.toMatch(/[A-Za-z0-9_-]{43}/);
  });

  it("tells an agent whose key isn't listed to ask, then list itself on the page in one command, and carries no key", () => {
    const p = agentPrompt({ ...meta, listed: false });
    expect(p).toContain(
      "Ask me first; after my yes, run `npx --yes pipeup@1 agent --name <your name> --page /a/brief.html --yes`",
    );
    expect(p).not.toMatch(/[A-Za-z0-9_-]{43}/);
  });

  it("asks an agent to be listed only if it can keep a key", () => {
    const p = agentPrompt({ ...meta, listed: false });
    expect(p).toContain("If you keep a Pipeup key between sessions");
    expect(p).toContain("don't ask to be listed");
  });

  it("points an agent at the link's commands when a link is running", () => {
    expect(agentPrompt({ ...meta, file: "/a/brief.html" })).toContain(
      "npx --yes pipeup@1 comments /a/brief.html",
    );
  });

  it("asks npm for any release of the page's major version, never stops to ask, and a pre-release names itself", () => {
    const stable = agentPrompt({ ...meta, file: "/a/brief.html", listed: false, version: "0.8.2" });
    for (const c of ["comments /a/brief.html", "reply --page", "agent --name"])
      expect(stable).toContain(`npx --yes pipeup@0 ${c}`);
    expect(stable).not.toMatch(/npx pipeup|pipeup@0\.8/);
    expect(stable).not.toContain("If npm refuses");
    expect(stable).toContain("https://pipeup-ai.github.io/pipeup/skills/pipeup-apply/SKILL.md");
    const pre = agentPrompt({ ...meta, file: "/a/brief.html", listed: false, version: "0.9.0-beta.1" });
    expect(pre).toContain("npx --yes pipeup@0.9.0-beta.1 reply --page");
    expect(pre).toContain(
      "If npm refuses pipeup@0.9.0-beta.1, use pipeup@0: it answers these commands the same way.",
    );
    expect(pre).toContain("https://pipeup-ai.github.io/pipeup/next/skills/pipeup-apply/SKILL.md");
    expect(agentPrompt({ ...meta, version: "1.2.0" })).toContain("npx --yes pipeup@1 reply");
  });

  it("names the HTML file that runs Pipeup, never a file a viewer shows, and where the replies go", () => {
    const viewer = agentPrompt({
      ...meta,
      url: "file:///Users/sam/My%20wiki/viewer.html?file=syntheses/q3.md#top",
      replies: "file:///Users/sam/My%20wiki/viewer.replies.js",
    });
    expect(viewer).toContain("reply --page /Users/sam/My wiki/viewer.html --thread");
    expect(viewer).toContain("not a file it shows");
    expect(viewer).toContain(
      "writes /Users/sam/My wiki/viewer.replies.js, and your replies appear by themselves",
    );
    expect(viewer).not.toContain("q3.md --thread");
    // A folder's page is its index.html; Windows paths lose the leading slash.
    expect(agentPrompt({ ...meta, url: "file:///a/wiki/" })).toContain("--page /a/wiki/index.html");
    expect(agentPrompt({ ...meta, url: "file:///C:/wiki/viewer.html" })).toContain(
      "--page C:/wiki/viewer.html",
    );
    // Served from a site: the address it is served at.
    const site = agentPrompt({
      ...meta,
      url: "https://docs.example.test/wiki/viewer.html?file=q3.md",
      replies: "https://docs.example.test/wiki/viewer.replies.js",
    });
    expect(site).toContain("--page <the HTML file your site serves at /wiki/viewer.html>");
    expect(site).toContain("writes https://docs.example.test/wiki/viewer.replies.js");
  });
});

describe("a page's list of agents and its replies file", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("data-pipeup-agents");
    document.documentElement.removeAttribute("data-pipeup-replies");
  });

  it("lists public keys only, once each", () => {
    document.documentElement.setAttribute("data-pipeup-agents", `${A}, nonsense ${A} ${B}`);
    expect(listedAgents()).toEqual([A, B]);
  });

  it("finds no agents when the attribute is absent", () => {
    expect(listedAgents()).toEqual([]);
  });

  it("reads only a file on this site", () => {
    document.documentElement.setAttribute("data-pipeup-replies", "https://elsewhere.test/r.js");
    expect(repliesUrl()).toBeNull();
    document.documentElement.setAttribute("data-pipeup-replies", "notes.replies.js");
    expect(repliesUrl()).toMatch(/notes\.replies\.js$/);
  });
});

const op = (kind: string, author: string, name: string, thread = id("t1")): SignedOp =>
  ({
    sig: "",
    body: {
      v: 1,
      id: id(`o${Math.random()}`),
      kind,
      doc: "d",
      thread,
      author,
      name,
      clock: 1,
      at: 1,
      text: "x",
    },
  }) as unknown as SignedOp;

const fakeHost = (merged: SignedOp[][]) =>
  ({
    document: { id: "d", ops: () => [], threads: () => [] },
    merge: async (ops: SignedOp[]) => (merged.push(ops), ops.length),
    overlay: () => document.createElement("div"),
  }) as unknown as AddonHost;

describe("the replies the page takes", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("data-pipeup-agents");
    delete (globalThis as Record<string, unknown>).pipeupReplies;
  });

  it("keeps replies and addressed notes from listed agents, counts the rest, and learns the agent's name", async () => {
    document.documentElement.setAttribute("data-pipeup-agents", A);
    (globalThis as Record<string, unknown>).pipeupReplies = [
      {
        format: "pipeup-replies",
        doc: "d",
        ops: [
          op("reply", A, "AI assistant · Claude"),
          op("addressed", A, "AI assistant · Claude"),
          op("reply", B, "AI assistant · Sneaky"),
          op("react", A, "AI assistant · Claude"),
          op("resolve", A, "AI assistant · Claude"),
        ],
      },
      { format: "pipeup-replies", doc: "another-doc", ops: [op("reply", A, "AI assistant · Claude")] },
    ];
    const merged: SignedOp[][] = [];
    const replies = startReplies(fakeHost(merged));
    // A listed agent is looked for at once; the queue is drained by the first look.
    await vi.waitFor(() => expect(merged.length).toBe(1));
    expect(merged[0]!.map((o) => o.body.kind)).toEqual(["reply", "addressed", "react"]);
    expect(replies.ignored()).toBe(2);
    expect(replies.who()).toBe("Claude");
    replies.destroy();
  });

  it("takes a listed agent's questions once per id, the first asked, and never an unlisted one's (§15h)", async () => {
    const ask = (author: string, key: string | undefined, clock: number, text: string) => {
      const o = op("create", author, "AI assistant · Claude");
      const b = o.body as unknown as Record<string, unknown>;
      b.clock = clock;
      b.text = text;
      if (key !== undefined) b.question = { key };
      return o;
    };
    document.documentElement.setAttribute("data-pipeup-agents", A);
    (globalThis as Record<string, unknown>).pipeupReplies = [
      {
        format: "pipeup-replies",
        doc: "d",
        ops: [
          ask(A, "lift", 2, "Asked later"),
          ask(A, "lift", 1, "Asked first"),
          ask(A, "users", 3, "Who uses it?"),
          ask(B, "lift", 1, "Sneaky"),
          ask(A, undefined, 1, "A plain comment"),
          ask(A, "  ", 1, "No id"),
        ],
      },
    ];
    const merged: SignedOp[][] = [];
    const replies = startReplies(fakeHost(merged));
    await vi.waitFor(() => expect(merged.length).toBe(1));
    expect(merged[0]!.map((o) => o.body.text)).toEqual(["Asked first", "Who uses it?"]);
    expect(replies.ignored()).toBe(3);
    replies.destroy();
  });

  it("knows a question by its agent and id, and nothing else as one", () => {
    const q = op("create", A, "AI assistant · Claude");
    (q.body as unknown as Record<string, unknown>).question = { key: " lift " };
    expect(questionOf(q)).toBe(`${A} lift`);
    expect(questionOf(op("create", A, "Sam"))).toBe("");
    expect(questionOf(op("reply", A, "Sam"))).toBe("");
    expect(questionOf(null)).toBe("");
  });

  it("does nothing, and looks for nothing, when no agent is listed", async () => {
    const replies = startReplies(fakeHost([]));
    expect(replies.enabled).toBe(false);
    expect(await replies.check()).toBe(0);
    replies.destroy();
  });

  it("tallies the threads an agent answered and its replies for threads this page doesn't have", () => {
    document.documentElement.setAttribute("data-pipeup-agents", A);
    const host = {
      ...fakeHost([]),
      document: {
        id: "d",
        threads: () => [],
        ops: () => [op("reply", A, "AI assistant · Claude", id("gone"))],
      },
    } as unknown as AddonHost;
    const replies = startReplies(host);
    const t = (idv: string, byAgent: boolean, over = {}): Thread =>
      ({
        id: idv,
        resolved: false,
        root: { replies: byAgent ? [{ author: A }] : [] },
        ...over,
      }) as unknown as Thread;
    const tally = replies.tally([
      t("a", true, { addressed: { text: "ok" } }),
      t("b", false),
      t("c", true, { resolved: true }),
    ]);
    expect(tally).toEqual({ open: 2, answered: 1, addressed: 1, stray: 1 });
    replies.destroy();
  });
});

describe("the live link", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("data-pipeup-link");
    vi.unstubAllGlobals();
  });

  it("is absent unless the page is shown through a link, and then sends nothing until switched on", async () => {
    const off = startLink({ snapshot: async () => ({}), changes: () => () => {}, refresh() {} });
    expect(off.enabled).toBe(false);
    document.documentElement.setAttribute("data-pipeup-link", "/__pipeup/abcdefghijklmnop");
    const fetched: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => (fetched.push(url), { ok: true }));
    const link = startLink({ snapshot: async () => ({ v: 1 }), changes: () => () => {}, refresh() {} });
    expect(link.enabled).toBe(true);
    expect(link.on()).toBe(false);
    expect(fetched).toEqual([]);
    await link.set(true);
    expect(fetched).toEqual(["/__pipeup/abcdefghijklmnop/comments"]);
    expect(link.on()).toBe(true);
    await link.set(false);
    expect(link.on()).toBe(false);
  });

  it("says in words when the link can't be reached, and stays off", async () => {
    document.documentElement.setAttribute("data-pipeup-link", "/__pipeup/abcdefghijklmnop");
    vi.stubGlobal("fetch", async () => {
      throw new Error("down");
    });
    const link = startLink({ snapshot: async () => ({}), changes: () => () => {}, refresh() {} });
    await expect(link.set(true)).rejects.toThrow(/isn't reachable/);
    expect(link.on()).toBe(false);
  });

  it("ignores an address that isn't a link's", () => {
    document.documentElement.setAttribute(
      "data-pipeup-link",
      "https://elsewhere.test/__pipeup/abcdefghijklmnop",
    );
    expect(startLink({ snapshot: async () => ({}), changes: () => () => {}, refresh() {} }).enabled).toBe(
      false,
    );
  });
});
