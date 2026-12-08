import type { AddonHost, AgentComments, ItemHandle, PipeupAddon, Thread } from "pipeup";
import { type Link, startLink } from "./link";
import { openPaste, STYLES } from "./paste-view";
import { agentPrompt } from "./prompt";
import { listedAgents, questionOf, repliesUrl, startReplies } from "./replies";
import { pageSetting } from "@pipeup/kit";
import { version } from "../package.json"; // the add-on's own version, the package's

/** What this add-on borrows from the core's global: the page's comments, as an agent reads them. */
interface Core {
  comments(options?: { all?: boolean; edition?: boolean }): Promise<AgentComments>;
}
const core = (): Partial<Core> => (globalThis as { Pipeup?: Partial<Core> }).Pipeup ?? {};

const COPY = [
  "M10 8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z",
  "M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2",
];
const SEND = ["M21 12L3.5 4.5 6.2 12l-2.7 7.5zM6.2 12H13"];
const PASTE = [
  "M7 5h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
  "M10 3h4a1 1 0 0 1 1 1v2H9V4a1 1 0 0 1 1-1z",
  "M12 10v7m-3-3 3 3 3-3",
];

const SAYS =
  "Reads a replies file next to this page, and replies you paste from your agent. When the page is shown through pipeup watch, and only after you switch it on, it sends this page's comments to the program running on this computer. Nothing leaves this computer.";

const words = (e: unknown): string =>
  e instanceof Error ? e.message.replace(/^pipeup: /, "") : "Something went wrong";

/** Copies words to the clipboard, falling back to a hidden field inside Pipeup's own layer. */
async function copyText(text: string, into: HTMLElement): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    // Older browsers or blocked permission: fall back below.
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.cssText = "position:fixed;opacity:0;pointer-events:none";
  into.append(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  if (!ok) throw new Error("pipeup: your browser blocked copying");
}

export function createAddon(): PipeupAddon {
  return {
    id: "agents",
    api: 1,
    version,
    needs: ["menu", "status", "notify", "listnote", "dialog", "styles", "paste", "commentmark"],
    network: { when: "page-configured", to: ["page"], says: SAYS },
    setup(host: AddonHost) {
      const replies = startReplies(host);
      const offStyles = host.addStyles(STYLES);
      const openCount = () =>
        (host.document.threads() as readonly Thread[]).filter((t) => !t.resolved).length;
      const link: Link = startLink({
        snapshot: async () => {
          const c = core();
          if (!c.comments) throw new Error("pipeup: this page has no Pipeup to read comments from");
          const [open, all] = await Promise.all([c.comments(), c.comments({ all: true })]);
          return { v: 1, at: new Date().toISOString(), title: document.title, open, all };
        },
        changes: (fn) => host.document.onChange(fn),
        refresh: () => paint(),
      });

      /** The threads an agent opened with a question (§15h), each marked "Question" on its first comment. */
      let marked = new Set<string>();
      const questions = () => {
        const listed = listedAgents();
        const ids = new Set(
          host.document
            .ops()
            .filter((x) => questionOf(x) && listed.includes(x.body.author))
            .map((x) => x.body.thread),
        );
        const threads = (host.document.threads() as readonly Thread[]).filter((t) => ids.has(t.id));
        const next = new Set(threads.map((t) => t.root.id));
        if (host.has("commentmark")) {
          for (const id of marked) if (!next.has(id)) host.setCommentMark(id, null);
          for (const t of threads)
            host.setCommentMark(t.root.id, {
              text: "Question",
              tip: `${t.root.name.replace(/^AI assistant\s*·?\s*/, "") || "An agent"} asks this; answer in a reply`,
            });
        }
        marked = next;
        // Waiting: open, and nobody but an agent has written in it yet.
        return threads.filter((t) => !t.resolved && t.root.replies.every((r) => r.author === t.root.author))
          .length;
      };

      /** The agent whose replies were last pasted, until one answers by file or link. */
      let pasted = "";
      const agentName = () => replies.who() || link.agent || pasted;
      /** The quiet line in the menu and the control's tooltip, and the sentence under All comments. */
      const paint = () => {
        host.setStatus(
          replies.enabled || link.enabled
            ? {
                text: link.on()
                  ? `Sharing comments with ${agentName() || "your agent"}`
                  : `${agentName() || "An AI agent"} can answer comments here`,
              }
            : null,
        );
        const asks = questions();
        if (!replies.enabled) return host.setListNote(null);
        const t = replies.tally(host.document.threads() as readonly Thread[]);
        const who = agentName() || "An agent";
        const said = t.answered
          ? `${who} has answered ${t.answered} of ${t.open} open comments${t.addressed ? `; ${t.addressed} ${t.addressed === 1 ? "is" : "are"} marked addressed` : ""}`
          : "No replies from an agent yet";
        const skipped = replies.ignored();
        const text =
          (link.on() ? `Sharing with ${link.agent || "your agent"} · ` : "") +
          said +
          (asks ? ` · ${asks} ${asks === 1 ? "question waits" : "questions wait"} for your answer` : "") +
          (skipped ? ` · ${skipped} from other writers ignored` : "") +
          (t.stray
            ? ` · replies for ${t.stray} comment${t.stray === 1 ? "" : "s"} this page doesn't have`
            : "");
        host.setListNote({
          text,
          action: {
            label: "Check for replies",
            run: async () => {
              try {
                const n = await replies.check();
                host.notify(n ? `${n} new ${n === 1 ? "reply" : "replies"}` : "No new replies");
              } catch (e) {
                host.notify(words(e));
              } finally {
                paint();
              }
            },
          },
        });
      };

      const handles: ItemHandle[] = [
        host.addMenuItem({
          id: "prompt",
          icon: COPY,
          label: () => "Copy for my agent",
          hint: () => {
            const n = openCount();
            return `Your ${n} open comment${n === 1 ? "" : "s"}, and how to answer them`;
          },
          select: async () => {
            try {
              const c = core();
              if (!c.comments) throw new Error("pipeup: this page has no Pipeup to read comments from");
              // On a page that names its edition, this edition's open comments; the earlier editions' are counted.
              const [open, all, every] = await Promise.all([
                c.comments({ edition: true }),
                c.comments({ all: true, edition: true }),
                c.comments(),
              ]);
              await copyText(
                agentPrompt({
                  title: document.title,
                  url: location.href,
                  doc: host.document.id,
                  comments: open.markdown,
                  open: open.threads.length,
                  resolved: all.threads.length - open.threads.length,
                  edition: pageSetting("data-pipeup-edition")?.trim() || "",
                  earlier: every.threads.length - open.threads.length,
                  replies: repliesUrl(),
                  file: link.enabled ? link.file : "",
                  listed: listedAgents().length > 0,
                  version: (globalThis as { Pipeup?: { VERSION?: string } }).Pipeup?.VERSION,
                }),
                host.overlay(),
              );
              const n = open.threads.length;
              host.notify(`Copied ${n} open comment${n === 1 ? "" : "s"} for your agent`);
            } catch (e) {
              host.notify(words(e));
            }
          },
        }),
        host.addMenuItem({
          id: "paste",
          icon: PASTE,
          label: () => "Paste my agent's replies",
          hint: () => "Adds the answers your agent gave in a chat",
          select: () =>
            openPaste(
              host,
              (text) => copyText(text, host.overlay()),
              (n, who) => {
                if (who) pasted = who;
                host.notify(n ? `Added ${n} ${n === 1 ? "reply" : "replies"}` : "No replies added");
                paint();
              },
            ),
        }),
      ];
      if (link.enabled)
        handles.push(
          host.addMenuItem({
            id: "link",
            icon: SEND,
            label: () => "Share with my agent",
            hint: () =>
              "Sends this page's comments to the program running on this computer, and nothing else",
            checked: () => link.on(),
            select: async () => {
              try {
                await link.set(!link.on());
              } catch (e) {
                host.notify(words(e));
              }
              paint();
            },
          }),
        );

      const off = host.document.onChange(paint);
      paint();
      return () => {
        off();
        offStyles();
        replies.destroy();
        link.destroy();
      };
    },
  };
}
