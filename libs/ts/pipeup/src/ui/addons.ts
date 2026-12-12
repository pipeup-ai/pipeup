import type { Identity } from "../crypto/identity";
import type { Listener, PipeupDocument } from "../document";
import { animalName } from "../model/animals";
import type { SignedOp, Thread } from "../model/types";
import { avatar } from "./animals";
import { commentMarks, markAgain, threadMarks, threadNotes } from "./notes";
import { setComposerSource, SOURCE_CHANGED, type ComposerTool } from "./composer";
import type { Ctx } from "./context";
import { h } from "./dom";
import { boxOf } from "./field";
import type { ViewState } from "./here";
import { draw } from "./icons";
import { describeElement } from "../anchor/describe";
import { normalizeText } from "../util/encoding";

/** Bumped only for breaking changes to the add-on object, the host, AddonDocument or the data slots. */
export const ADDON_API = 1;

export type Teardown = () => void;
export type Off = () => void;

export type Capability =
  | "sync"
  | "menu"
  | "notify"
  | "note"
  | "composer"
  | "panel"
  | "styles"
  | "status"
  | "overlay"
  | "here"
  | "sign"
  | "listnote"
  | "commentmark"
  | "reactions"
  | "identity"
  | "dialog"
  | "paste"
  | "place"
  | "post";

const CAPABILITIES: readonly Capability[] = [
  "sync",
  "menu",
  "notify",
  "note",
  "composer",
  "panel",
  "styles",
  "status",
  "overlay",
  "here",
  "sign",
  "listnote",
  "commentmark",
  "reactions",
  "identity",
  "dialog",
  "paste",
  "place",
  "post",
];

export interface NetworkUse {
  when: "never" | "after-consent" | "page-configured";
  /** Hosts; "page" is an address the page names. */
  to: readonly string[];
  /** One plain sentence: what leaves the device, and who sees what. */
  says: string;
}

export interface AddonInfo {
  id: string;
  version: string;
  network: NetworkUse;
  /** waiting: registered, Pipeup not mounted yet (or unmounted). */
  state: "waiting" | "on" | "off" | "failed";
  /** Why it is off or failed, in words. */
  reason?: string;
}

export interface PipeupAddon {
  /** /^[a-z][a-z0-9-]{1,23}$/; also the source of everything it merges. */
  readonly id: string;
  /** The add-on API it was written for; must equal ADDON_API while 0.x. */
  readonly api: number;
  readonly version: string;
  /** Slots it can't work without. A missing one keeps it off, with a reason. */
  readonly needs: readonly Capability[];
  /** What it sends where: for people, docs and `pipeup check`. */
  readonly network: NetworkUse;
  /** Once per mount. May return a teardown for what the add-on itself opened. */
  setup(host: AddonHost): void | Teardown | Promise<void | Teardown>;
}

export type { Listener };

/** What add-ons see of the document: read only. Ops from elsewhere go in through `host.merge`. */
export interface AddonDocument {
  readonly id: string;
  /** This reviewer's public key: share sends only ops with author === me. */
  readonly me: string;
  /** This reviewer's name; "" until they add one (they show as their animal). */
  readonly name: string;
  threads(): readonly Thread[];
  ops(): readonly SignedOp[];
  /** The ways people chose to be reached (an email address, or `gh:<name>`), by writer's key. */
  contacts(): ReadonlyMap<string, string>;
  onChange(fn: Listener): Off;
}

export interface MenuItem {
  id: string;
  /** 24-unit SVG path data, drawn by Pipeup; never markup. */
  icon: readonly string[];
  /** Short: the menu is 290 px wide and truncates. */
  label(): string;
  /** Tooltip and aria-description. */
  hint(): string;
  /** Present: a switch row that keeps the menu open. */
  checked?(): boolean;
  /** Short end text, such as "3". */
  count?(): string;
  select(): void | Promise<void>;
}
export interface ItemHandle {
  update(): void;
  remove(): void;
}

export interface PanelOptions {
  label: string;
  onClose?(): void;
}
export interface PanelHandle {
  close(): void;
}

export interface Status {
  /** Plain words: "Live with 2 others". */
  text: string;
  people?: readonly { key: string; name: string; view?: ViewState }[];
}

/** A quiet line under the All comments header: words, and optionally one text button ("Check for replies"). */
export interface ListNote {
  text: string;
  action?: { label: string; run(): Promise<void> };
}

export interface UiSnapshot {
  /** Comments are showing. */
  shown: boolean;
  commentMode: boolean;
  /** All comments is open. */
  allOpen: boolean;
  dark: boolean;
  view: ViewState | undefined;
  /** null: not writing; "": the new-comment box; else that thread's reply line. */
  writing: string | null;
}

import type { ReactionPicker } from "./reactions";
import { setting } from "./settings";
export type { ReactionPicker } from "./reactions";
export type { ComposerHandle, ComposerTool, Dictation } from "./composer";

export interface DialogHandle {
  close(): void;
}

/** This reviewer's identity, for an add-on that backs it up or replaces it (the add-on is trusted with it, as with any script on the page). */
export interface IdentityAccess {
  /** The identity was made portable: its key can be backed up. An ordinary one can't leave the browser. */
  readonly portable: boolean;
  /** The 32-byte seed of a portable identity; null for an ordinary one. */
  seed(): Promise<Uint8Array | null>;
  /** Keeps `key`, an extractable Ed25519 private key, as this browser's identity from the next load on. */
  use(key: CryptoKey): Promise<void>;
  /** Shares how to reach this reviewer (an email address or `gh:name`) with everyone who has the comments; false if it isn't one. */
  share(contact: string): Promise<boolean>;
  /** Stops sharing it. */
  unshare(): Promise<void>;
}

/** What the reviewer sent from an add-on's own place or panel (§11b): a new thread on a block, a reply, or a change to their own comment. */
export interface PostOptions {
  /** A new thread's block: an element the author marked for the add-on (`data-pipeup-ask` or `data-pipeup-inline`). */
  anchor?: Element;
  text: string;
  /** What the reviewer saw there (an ask's question), kept with a new thread instead of the block's own words. */
  excerpt?: string;
  /** The comment answered. */
  replyTo?: string;
  /** The reviewer's own comment, changed to `text`. */
  edit?: string;
  /** The reviewer's own comment, deleted as Delete does (a thread's first comment takes its replies); `text` is unused. */
  remove?: string;
}

/** Small values kept by whatever adds Pipeup (the browser extension's own storage), out of the site's reach. */
export interface Keep {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}

export interface AddonHost {
  readonly api: number;
  /** The core's version, for diagnostics only. */
  readonly version: string;
  readonly document: AddonDocument;
  /** The area people comment on. */
  readonly root: Element;
  /** This browser can't keep comments (they are held in memory). */
  readonly ephemeral: boolean;
  /**
   * Where this add-on keeps its choices when whatever added Pipeup keeps them (the browser extension), so the site can
   * neither read nor set them. Absent on a page that loads Pipeup itself.
   */
  readonly keep?: Keep;
  /** Aborted at teardown: pass it to fetch, timers and sockets. */
  readonly signal: AbortSignal;
  has(c: Capability): boolean;
  /** Says the add-on can't work here (no speech engine, nothing configured): it stays off, with this reason. */
  off(reason: string): void;
  /** Verifies and merges ops from elsewhere, as a feedback file's are; the source is this add-on's id. */
  merge(ops: readonly unknown[]): Promise<number>;
  addMenuItem(item: MenuItem): ItemHandle;
  notify(text: string): void;
  announce(text: string): void;
  setComposerNote(text: string | null): void;
  /**
   * Shows `text` at the end of a thread as a reply being written (an AI's, streaming in); null removes it. It is
   * only shown: the real reply is a signed op the add-on merges when it is finished.
   */
  setThreadNote(thread: string, text: string | null): void;
  /** A quiet line at the end of a thread, with a still AI ring ("Reviewed by AI · nothing to add"); null removes it. */
  setThreadMark(thread: string, text: string | null, again?: () => void): void;
  /**
   * A quiet mark on one comment, a root or a reply: under its words in an open thread, and as a small glyph beside its
   * time on a closed card, with `tip` as its tooltip ("Only in this browser"); null removes it. Capability `commentmark`.
   */
  setCommentMark(comment: string, mark: { text: string; tip?: string } | null): void;
  addComposerTool(tool: ComposerTool): Off;
  openPanel(content: Node, options: PanelOptions): PanelHandle;
  addStyles(css: string): Off;
  setStatus(status: Status | null): void;
  /** Shows (or, with null, removes) this add-on's line under the All comments header. */
  setListNote(note: ListNote | null): void;
  /** Offers the full set of emoji for reactions: the quick row then ends with a button that opens it. */
  setReactionPicker(picker: ReactionPicker | null): void;
  overlay(): HTMLElement;
  onFrame(fn: () => void): Off;
  /** What a comment on `at` would save. */
  where(at?: Node): ViewState | undefined;
  /** The rule threads follow: this view is where the reviewer is. */
  isHere(view?: ViewState): boolean;
  /** Goes to `view`; true once there. */
  go(view: ViewState): Promise<boolean>;
  /** Called at once, then on every change. */
  onUi(fn: (ui: UiSnapshot) => void): Off;
  avatar(key: string, name: string): HTMLElement;
  sign(name: string, data: string): Promise<string>;
  readonly identity: IdentityAccess;
  /** A small dialog over the page, labelled `label`; Escape closes it, and it goes with the add-on. */
  openDialog(content: Node, label: string): DialogHandle;
  /**
   * Adds an agent's reply the reviewer pasted (and, with `note`, marks the thread addressed): signed by the reviewer,
   * under the agent's name, so it shows as "pasted by you". It never resolves, reopens, edits or deletes.
   */
  paste(thread: string, agent: string, text: string, note?: string): Promise<void>;
  /**
   * A shadow root to draw in, inside `element`: one the author marked for add-ons (`data-pipeup-ask` or
   * `data-pipeup-inline`), and nothing else (it throws). The same element gives the same root. It follows Pipeup's
   * light and dark looks, comment mode leaves it to the add-on, and it is gone, with the page as it was, at teardown.
   */
  place(element: Element): ShadowRoot;
  /**
   * Posts what the reviewer wrote or chose and sent themselves, from this add-on's own place or panel: it is refused
   * (rejects) unless a press or key there started it. Resolves to the new comment's id (or, for `edit` and `remove`,
   * the one changed or deleted).
   */
  post(o: PostOptions): Promise<string>;
}

const ID = /^[a-z][a-z0-9-]{1,23}$/;
/** The presses and keys that count as the reviewer acting (what the browser counts as a user activation). */
/** The parts of Pipeup's look an add-on's CSS uses, as `--pu-<name>`. */
const LOOK = ["text", "muted", "faint", "line", "surface", "soft", "hover", "shadow", "ease"];
const PRESSES = ["pointerdown", "pointerup", "keydown", "click"];
const RESERVED = new Set(["local", "file", "page", "user", "pipeup", "presence", "sync"]);
const ANNOUNCE_MS = 10_000;
/** The elements an author marks for add-ons to draw in (§11b). */
const MARKS = "[data-pipeup-ask],[data-pipeup-inline]";
const PLACED = "data-pipeup-placed";
/** The one rule Pipeup puts in the page: an ask's own content (its fallback) steps aside while an add-on draws it, except in the bare look, where it is the question. */
const ASIDE = `[data-pipeup-ask][${PLACED}]:not([data-pipeup-ask-look=bare])>:not(pipeup-place){display:none}`;

/**
 * Everything add-ons put on the page, held by the app (not by the views) so it survives layout rebuilds. Each
 * thing belongs to one add-on and is removed with it.
 */
export class Surface {
  /** Bumped when the set of menu rows changes. */
  rev = 0;
  readonly menuRows: MenuItem[] = [];
  readonly notes = new Map<string, string>();
  /** The threads each add-on is writing into, so its notes go with it. */
  private readonly writing = new Map<string, Set<string>>();
  private readonly marked = new Map<string, Set<string>>();
  private paint = 0;
  readonly statuses = new Map<string, Status>();
  readonly listNotes = new Map<string, ListNote>();
  /** The emoji picker an add-on brought, if any (the latest to set one). */
  picker: ReactionPicker | null = null;
  private pickerOwner = "";
  private readonly toolList: ComposerTool[] = [];
  private readonly frames = new Set<() => void>();
  private readonly uis = new Set<(ui: UiSnapshot) => void>();
  private readonly subs = new Set<(structure: boolean) => void>();
  private readonly overlays = new Map<string, HTMLElement>();
  private readonly pending = new Map<string, string>();
  /** How to take away each thing an add-on added, so everything one add-on added goes with it. */
  private readonly undo = new Map<string, Set<Off>>();
  private remote = { n: 0, who: new Set<string>() };
  private last = 0;
  private timer = 0;
  private uiKey = "";
  /** Where each add-on draws in the page: marked element → its <pipeup-place>. */
  private readonly places = new Map<string, Map<Element, HTMLElement>>();
  /** Each place's shadow root (closed, as Pipeup's own, when the host keeps Pipeup from the page). */
  private readonly placeRoots = new WeakMap<HTMLElement, ShadowRoot>();
  private aside: Off | null = null;
  private looked = false;
  /** Where the reviewer's latest press or key happened: `post` is only for what they sent from the add-on's own UI. */
  private pressed: EventTarget[] = [];
  private readonly onPress = (e: Event) => {
    if (e.isTrusted) this.pressed = e.composedPath();
  };

  constructor(
    readonly ctx: Ctx,
    private readonly shadow: ShadowRoot,
    private readonly after: Node,
  ) {
    setComposerSource({
      tools: () => this.toolList,
      note: () => [...this.notes.values()].at(-1) ?? null,
      reporting: () => this.statuses.size > 0,
    });
    for (const t of PRESSES) window.addEventListener(t, this.onPress, true);
  }

  subscribe(fn: (structure: boolean) => void): Off {
    this.subs.add(fn);
    return () => void this.subs.delete(fn);
  }

  private changed(structure: boolean): void {
    if (structure) this.rev++;
    for (const fn of [...this.subs]) fn(structure);
    // Writing lines and new-comment boxes already on screen pick up new tools and notes.
    for (const el of this.ctx.layer.querySelectorAll(".row, .draft"))
      el.dispatchEvent(new Event(SOURCE_CHANGED));
  }

  /** Remembers how to remove something an add-on added; returns the add-on's own `Off` for it. */
  private own(id: string, remove: Off): Off {
    const set = this.undo.get(id) ?? this.undo.set(id, new Set()).get(id)!;
    const off = () => void (set.delete(off) && remove());
    set.add(off);
    return off;
  }

  /** The add-ons' statuses, one line. */
  statusText(): string {
    return [...this.statuses.values()].map((s) => s.text).join(" · ");
  }

  rowFor(id: string, item: MenuItem): ItemHandle {
    this.menuRows.push(item);
    this.changed(true);
    return {
      update: () => this.changed(false),
      remove: this.own(id, () => {
        this.menuRows.splice(this.menuRows.indexOf(item), 1);
        this.changed(true);
      }),
    };
  }

  /** Shows (or, with null, removes) the reply an add-on is writing into a thread; the views pick it up next frame. */
  setThread(id: string, thread: string, text: string | null): void {
    const mine = this.writing.get(id) ?? this.writing.set(id, new Set()).get(id)!;
    if (text === null) {
      threadNotes.delete(thread);
      mine.delete(thread);
    } else {
      threadNotes.set(thread, text);
      mine.add(thread);
    }
    this.repaint();
  }

  setMark(id: string, thread: string, text: string | null, again?: () => void): void {
    const mine = this.marked.get(id) ?? this.marked.set(id, new Set()).get(id)!;
    if (text === null) {
      markAgain.delete(thread);
      if (!threadMarks.delete(thread)) return;
      mine.delete(thread);
    } else {
      if (threadMarks.get(thread) === text && !!markAgain.get(thread) === !!again) return;
      threadMarks.set(thread, text);
      if (again) markAgain.set(thread, again);
      else markAgain.delete(thread);
      mine.add(thread);
    }
    this.repaint();
  }

  /** One mark per comment: the latest add-on to set it owns it, and only the owner's null (or removal) takes it away. */
  setCommentMark(id: string, comment: string, mark: { text: string; tip?: string } | null): void {
    const had = commentMarks.get(comment);
    if (mark === null) {
      if (had?.by !== id) return;
      commentMarks.delete(comment);
    } else {
      const text = String(mark.text);
      const tip = mark.tip === undefined ? undefined : String(mark.tip);
      if (had?.by === id && had.text === text && had.tip === tip) return;
      commentMarks.set(comment, { text, tip, by: id });
    }
    this.repaint();
  }

  private repaint(): void {
    if (this.paint) return;
    this.paint = window.requestAnimationFrame(() => {
      this.paint = 0;
      this.ctx.render();
    });
  }

  /** Sets (or, with null, removes) one add-on's note or status. */
  setIn<T>(map: Map<string, T>, id: string, value: T | null): void {
    if (value) map.set(id, value);
    else map.delete(id);
    this.changed(false);
  }

  setPicker(id: string, picker: ReactionPicker | null): void {
    if (picker) {
      this.picker = picker;
      this.pickerOwner = id;
    } else if (this.pickerOwner === id) {
      this.picker = null;
      this.pickerOwner = "";
    }
    this.changed(false);
  }

  addTool(id: string, tool: ComposerTool): Off {
    this.toolList.push(tool);
    this.changed(false);
    return this.own(id, () => {
      this.toolList.splice(this.toolList.indexOf(tool), 1);
      this.changed(false);
    });
  }

  /** Comments are closed: only the control shows, so a notice waits for the reviewer to open Pipeup. */
  private closed(): boolean {
    return this.ctx.state.hidden && !this.ctx.state.menu;
  }

  notice(id: string, text: string): void {
    if (this.closed()) this.pending.set(id, text);
    else this.ctx.toast(text);
  }

  /** Shows the latest notice kept while comments were closed. Called when the menu or comments open. */
  flush(): void {
    if (this.closed() || this.pending.size === 0) return;
    const text = [...this.pending.values()].at(-1)!;
    this.pending.clear();
    this.ctx.toast(text);
  }

  /** A reviewer is writing: a Pipeup line has words or focus. */
  private isWriting(): boolean {
    return (
      !!boxOf(this.shadow.activeElement) ||
      [...this.ctx.layer.querySelectorAll("textarea")].some((t) => t.value.trim() !== "")
    );
  }

  /**
   * An add-on's own words (state changes such as "Listening") are heard at once, while comments are showing:
   * they answer something the reviewer just did, so they don't wait for them to stop writing.
   */
  addSay(text: string): void {
    if (!this.ctx.state.hidden) this.ctx.say(text);
  }

  /** Other people's new comments are announced as one coalesced sentence. */
  heard(added: readonly SignedOp[], source: string): void {
    if (source === "local" || source === "") return;
    for (const { body } of added) {
      if (body.author === this.ctx.doc.me || (body.kind !== "create" && body.kind !== "reply")) continue;
      this.remote.n++;
      this.remote.who.add(body.name || animalName(body.author));
    }
    this.pump();
  }

  private pump(wait = Math.max(0, this.last + ANNOUNCE_MS - Date.now())): void {
    if (this.timer || !this.remote.n) return;
    this.timer = window.setTimeout(() => {
      this.timer = 0;
      // Nothing is announced while comments are closed or while the reviewer writes: it waits.
      if (this.ctx.state.hidden || this.isWriting()) return this.pump(1000);
      const { n, who } = this.remote;
      this.remote = { n: 0, who: new Set() };
      this.last = Date.now();
      this.ctx.say(
        `${n} new comment${n === 1 ? "" : "s"} from ${who.size === 1 ? [...who][0] : `${who.size} people`}`,
      );
    }, wait);
  }

  ovFor(id: string): HTMLElement {
    let el = this.overlays.get(id);
    if (!el) {
      el = h("div", { class: "ov", "aria-hidden": "true", "data-addon": id });
      this.ctx.layer.insertBefore(el, this.after.nextSibling);
      this.overlays.set(id, el);
    }
    return el;
  }

  addSheet(id: string, css: string): Off {
    const Sheet = this.ctx.host.ownerDocument.defaultView?.CSSStyleSheet;
    // A constructed sheet works under a strict CSP; a <style> is the fallback for older browsers.
    const sheet =
      Sheet && "replaceSync" in Sheet.prototype && "adoptedStyleSheets" in this.shadow ? new Sheet() : null;
    if (sheet) {
      sheet.replaceSync(css);
      this.shadow.adoptedStyleSheets = [...this.shadow.adoptedStyleSheets, sheet];
    }
    const node = sheet ?? this.shadow.appendChild(h("style", {}, css));
    return this.own(id, () =>
      sheet
        ? (this.shadow.adoptedStyleSheets = this.shadow.adoptedStyleSheets.filter((x) => x !== sheet))
        : (node as HTMLElement).remove(),
    );
  }

  /** Adds a callback to one of the sets; the add-on's `Off` takes it away. */
  addTo<T>(id: string, set: Set<T>, fn: T): Off {
    set.add(fn);
    return this.own(id, () => set.delete(fn));
  }

  onTick(id: string, fn: () => void): Off {
    return this.addTo(id, this.frames, fn);
  }

  onSnap(id: string, fn: (ui: UiSnapshot) => void): Off {
    const off = this.addTo(id, this.uis, fn);
    this.call(this.uis, fn, this.uiState());
    return off;
  }

  uiState(): UiSnapshot {
    const { state } = this.ctx;
    const a = this.shadow.activeElement;
    return {
      shown: !state.hidden,
      commentMode: state.commenting,
      allOpen: state.listing,
      dark: this.ctx.layer.classList.contains("dark"),
      view: this.ctx.here.view(),
      writing: boxOf(a) ? (boxOf(a)!.closest<HTMLElement>("[data-thread]")?.dataset.thread ?? "") : null,
    };
  }

  /** The data-pipeup-id of each block an add-on draws in: its threads show there, not in the margin. */
  inPlace(): Set<string> {
    const ids = new Set<string>();
    for (const m of this.places.values())
      for (const el of m.keys()) ids.add(el.getAttribute("data-pipeup-id") ?? "");
    return ids;
  }

  place(id: string, el: Element): ShadowRoot {
    const mine = this.places.get(id) ?? this.places.set(id, new Map()).get(id)!;
    const had = mine.get(el);
    if (had) return this.placeRoots.get(had)!;
    if (
      !(el instanceof Element) ||
      !el.matches(MARKS) ||
      !this.ctx.root.contains(el) ||
      el.closest(`[${PLACED}]`)
    )
      throw new Error("pipeup: not an element marked for add-ons");
    const doc = el.ownerDocument;
    this.aside ??= this.pageSheet(doc, ASIDE);
    const box = doc.createElement("pipeup-place");
    const root = box.attachShadow({ mode: this.shadow.mode });
    this.placeRoots.set(box, root);
    const look =
      ":host{all:initial;display:block;font:14px/1.5 var(--pu-font,system-ui,sans-serif);color:var(--pu-text)}";
    const Sheet = doc.defaultView?.CSSStyleSheet;
    if (Sheet && "adoptedStyleSheets" in root) {
      const sheet = new Sheet();
      sheet.replaceSync(look);
      root.adoptedStyleSheets = [sheet];
    } else root.append(h("style", {}, look));
    this.colour(box);
    el.setAttribute(PLACED, "");
    el.append(box);
    mine.set(el, box);
    this.own(id, () => {
      box.remove();
      el.removeAttribute(PLACED);
      mine.delete(el);
      if (![...this.places.values()].some((m) => m.size)) {
        this.aside?.();
        this.aside = null;
      }
      this.repaint();
    });
    this.repaint();
    return root;
  }

  /** Gives a place Pipeup's look as it is now, light or dark: the colours and easing add-ons use (`--pu-text`…). */
  private colour(box: HTMLElement): void {
    const look = getComputedStyle(this.ctx.layer);
    for (const k of LOOK) box.style.setProperty(`--pu-${k}`, look.getPropertyValue(`--pu-${k}`));
  }

  /** A stylesheet for the page itself, without adding an element where it can (a constructed sheet). */
  private pageSheet(doc: Document, css: string): Off {
    const Sheet = doc.defaultView?.CSSStyleSheet;
    if (Sheet && "adoptedStyleSheets" in doc) {
      const sheet = new Sheet();
      sheet.replaceSync(css);
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
      return () => void (doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter((x) => x !== sheet));
    }
    const node = doc.head.appendChild(h("style", {}, css));
    return () => node.remove();
  }

  /** The reviewer's latest press or key was in this add-on's place or panel, and the browser still counts it. */
  private sentFrom(id: string): boolean {
    const boxes = [...(this.places.get(id)?.values() ?? [])];
    return (
      (navigator as { userActivation?: { isActive: boolean } }).userActivation?.isActive !== false &&
      this.pressed.some(
        (n) => boxes.includes(n as HTMLElement) || (n instanceof HTMLElement && n.dataset.addon === id),
      )
    );
  }

  async post(id: string, o: PostOptions): Promise<string> {
    if (!this.sentFrom(id)) throw new Error("pipeup: not sent by the reviewer here");
    const { doc, root, here } = this.ctx;
    if (o.remove) {
      await doc.remove(o.remove);
      return o.remove;
    }
    const text = String(o.text ?? "");
    if (o.edit) {
      await doc.edit(o.edit, text);
      return o.edit;
    }
    if (o.replyTo) return doc.reply(o.replyTo, text);
    const el = o.anchor;
    if (!el || !this.places.get(id)?.has(el) || !el.getAttribute("data-pipeup-id"))
      throw new Error("pipeup: not a marked block with a data-pipeup-id");
    const anchor = describeElement(el, root, undefined, here.view(el));
    if (o.excerpt) anchor.snapshot = normalizeText(o.excerpt).slice(0, 200);
    return doc.comment(anchor, text);
  }

  /** Runs once per animation frame, after the views; a callback that throws is removed. */
  frame(): void {
    const dark = this.ctx.layer.classList.contains("dark");
    if (dark !== this.looked) {
      this.looked = dark;
      for (const m of this.places.values()) for (const box of m.values()) this.colour(box);
    }
    for (const fn of [...this.frames]) this.call(this.frames, fn);
    if (this.uis.size === 0) return;
    const ui = this.uiState();
    const key = JSON.stringify(ui);
    if (key === this.uiKey) return;
    this.uiKey = key;
    for (const fn of [...this.uis]) this.call(this.uis, fn, ui);
  }

  private call<A extends unknown[]>(set: Set<(...a: A) => void>, fn: (...a: A) => void, ...args: A): void {
    try {
      fn(...args);
    } catch (e) {
      set.delete(fn);
      globalThis.reportError?.(e);
    }
  }

  /** A side panel: the rest of Pipeup's UI is inert while it is open; Escape closes it before anything else. */
  panel(id: string, content: Node, o: PanelOptions): PanelHandle {
    const layer = this.ctx.layer;
    const was = this.shadow.activeElement as HTMLElement | null;
    const close = h(
      "button",
      { class: "ib", type: "button", "aria-label": "Close" },
      draw(["M6 6l12 12M18 6L6 18"], 15),
    );
    const panel = h(
      "div",
      { class: "xp", role: "dialog", "aria-label": o.label, "data-addon": id },
      h("div", { class: "hd" }, h("span", {}, o.label), close),
      h("div", { class: "xb" }, content),
    );
    const others = [...layer.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !c.inert);
    for (const c of others) c.inert = true;
    layer.append(panel);
    void panel.offsetWidth;
    panel.classList.add("show");
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      e.preventDefault();
      end();
    };
    // Closing is once-only: through the handle, Escape, the button or the add-on going away.
    const end: Off = this.own(id, () => {
      window.removeEventListener("keydown", onKey, true);
      for (const c of others) c.inert = false;
      panel.classList.remove("show");
      panel.inert = true;
      window.setTimeout(() => panel.remove(), 300);
      was?.focus?.({ preventScroll: true });
      try {
        o.onClose?.();
      } catch (e) {
        globalThis.reportError?.(e);
      }
    });
    close.addEventListener("click", end);
    window.addEventListener("keydown", onKey, true);
    (panel.querySelector<HTMLElement>("button, input, textarea, select, a[href]") ?? panel).focus?.({
      preventScroll: true,
    });
    return { close: end };
  }

  dialog(id: string, content: Node, label: string): DialogHandle {
    this.ctx.layer.querySelector(".dlg")?.remove();
    const box = h("div", { class: "dlg", role: "dialog", "aria-label": label, "data-addon": id }, content);
    let off: Off = () => {};
    const close = () => {
      box.classList.remove("show");
      box.inert = true;
      window.setTimeout(off, 260);
    };
    box.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    });
    this.ctx.layer.append(box);
    void box.offsetWidth;
    box.classList.add("show");
    (box.querySelector("textarea, button.primary, button") as HTMLElement | null)?.focus({
      preventScroll: true,
    });
    off = this.own(id, () => box.remove());
    return { close };
  }

  /** Removes everything one add-on added. */
  clear(id: string): void {
    for (const off of [...(this.undo.get(id) ?? [])]) off();
    this.undo.delete(id);
    this.overlays.get(id)?.remove();
    this.overlays.delete(id);
    for (const m of [this.notes, this.statuses, this.listNotes, this.pending]) m.delete(id);
    this.setPicker(id, null);
    for (const thread of this.writing.get(id) ?? []) threadNotes.delete(thread);
    this.writing.delete(id);
    for (const thread of this.marked.get(id) ?? []) {
      threadMarks.delete(thread);
      markAgain.delete(thread);
    }
    this.marked.delete(id);
    this.places.delete(id);
    for (const [comment, m] of commentMarks) if (m.by === id) commentMarks.delete(comment);
    this.repaint();
    this.changed(true);
  }

  destroy(): void {
    for (const t of PRESSES) window.removeEventListener(t, this.onPress, true);
    window.clearTimeout(this.timer);
    setComposerSource(null);
    this.subs.clear();
  }
}

// ---- The registry: kept outside any one mount, so add-ons registered before Pipeup mounts wait for it. ----

interface Entry {
  addon: PipeupAddon;
  info: AddonInfo;
  /** Set while this add-on is on in the current mount. */
  stop?: () => void;
}

interface Live {
  surface: Surface;
  doc: PipeupDocument;
  root: Element;
  ephemeral: boolean;
  keep?: Keep;
  version: string;
  active: boolean;
  /** Keeps another identity for this browser, used from the next load. */
  onIdentity(identity: Identity): Promise<void>;
}

const entries = new Map<string, Entry>();
let live: Live | null = null;

/**
 * A Pipeup already on the page when this copy loaded (the classic build assigns its global only when it ends, so
 * this is read at load): the first copy owns the registry, the queue and the mount; this one hands over to it.
 */
export const firstCore: {
  VERSION: string;
  use(a: PipeupAddon): void;
  addons(): readonly AddonInfo[];
  mount(o?: unknown): Promise<unknown>;
} | null = (() => {
  const p = (globalThis as { Pipeup?: { VERSION?: string } }).Pipeup;
  return p?.VERSION ? (p as never) : null;
})();

export function addons(): readonly AddonInfo[] {
  return firstCore ? firstCore.addons() : [...entries.values()].map((e) => ({ ...e.info }));
}

/**
 * The page's own list of the add-ons that may run: data-pipeup-addons="share,my-addon" ("none" lets none run).
 * Without the attribute every add-on runs. It stops add-ons the author didn't choose; it can't stop a script that
 * can already edit the page.
 */
function allowed(id: string): boolean {
  const list = setting("data-pipeup-addons");
  return (
    list === null ||
    list
      .toLowerCase()
      .split(/[\s,]+/)
      .includes(id)
  );
}

/** Registers an add-on: it sets up now if Pipeup is mounted, else when it mounts. */
export function use(addon: PipeupAddon): void {
  if (firstCore) return firstCore.use(addon);
  const warn = (text: string) => console.warn(`pipeup: ${text}`);
  const a = addon as Partial<PipeupAddon> | null;
  if (
    !a ||
    typeof a !== "object" ||
    typeof a.id !== "string" ||
    !ID.test(a.id) ||
    RESERVED.has(a.id) ||
    typeof a.setup !== "function" ||
    typeof a.network?.says !== "string"
  )
    return warn(
      "an add-on needs an id of 2 to 24 lowercase letters, digits and dashes (not a reserved one), a setup function and a network statement",
    );
  if (entries.has(a.id)) return warn(`the add-on "${a.id}" is already registered; the second is ignored`);
  const info: AddonInfo = {
    id: a.id,
    version: String(a.version ?? ""),
    network: a.network,
    state: "waiting",
  };
  const missing = (a.needs ?? []).find((c) => !CAPABILITIES.includes(c));
  if (!allowed(a.id)) {
    info.state = "off";
    info.reason = "this page doesn't allow it";
    warn(`the add-on "${a.id}" is not in this page's data-pipeup-addons list, so it is off`);
  } else if (a.api !== ADDON_API) {
    info.state = "off";
    info.reason = `needs add-on API ${String(a.api)}; this Pipeup has ${ADDON_API}`;
  } else if (missing) {
    info.state = "off";
    info.reason = `this Pipeup has no ${missing} slot`;
  }
  const entry: Entry = { addon: addon as PipeupAddon, info };
  entries.set(a.id, entry);
  if (live?.active && info.state === "waiting") void startOne(entry, live);
}

/**
 * Takes the add-ons scripts queued before Pipeup loaded, and makes later pushes register at once. Idempotent;
 * returns false when another core owns the queue.
 */
export function drainQueue(): boolean {
  if (firstCore) return true;
  const g = globalThis as { pipeupAddons?: unknown };
  const q = g.pipeupAddons;
  if (Array.isArray(q)) for (const a of q) use(a as PipeupAddon);
  else if (q && typeof q === "object" && (q as { push?: unknown }).push !== use) return false;
  g.pipeupAddons = { push: use };
  return true;
}

function describe(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

async function startOne(entry: Entry, l: Live): Promise<void> {
  const { addon, info } = entry;
  const ac = new AbortController();
  const offs = new Set<Off>();
  const { surface, doc } = l;
  const alive = () => !ac.signal.aborted;
  // After teardown, a host method does nothing, and what it returns does nothing either.
  const nothing = Object.assign(() => {}, { update() {}, remove() {}, close() {} });
  const live =
    <A extends unknown[], R>(f: (...a: A) => R) =>
    (...a: A) =>
      (alive() ? f(...a) : nothing) as R;
  const view: AddonDocument = {
    id: doc.id,
    me: doc.me,
    get name() {
      return doc.name;
    },
    threads: () => doc.threads(),
    ops: () => doc.ops(),
    contacts: () => doc.contacts(),
    onChange: (fn) => {
      const off = doc.onChange(fn);
      offs.add(off);
      return () => {
        off();
        offs.delete(off);
      };
    },
  };
  const id = addon.id;
  const host: AddonHost = {
    api: ADDON_API,
    version: l.version,
    document: view,
    root: l.root,
    ephemeral: l.ephemeral,
    ...(l.keep
      ? {
          keep: {
            get: (k: string) => l.keep!.get(`${id}:${k}`),
            set: (k: string, v: unknown) => l.keep!.set(`${id}:${k}`, v),
          },
        }
      : {}),
    signal: ac.signal,
    has: (c) => CAPABILITIES.includes(c),
    off: (reason) => {
      offReason = String(reason);
    },
    merge: (ops) => (alive() ? doc.merge(ops, id) : Promise.resolve(0)),
    addMenuItem: live((item) => surface.rowFor(id, item)),
    notify: live((text) => surface.notice(id, text)),
    announce: live((text) => surface.addSay(text)),
    setComposerNote: live((text) => surface.setIn(surface.notes, id, text)),
    setThreadNote: live((thread, text) => surface.setThread(id, thread, text)),
    setThreadMark: live((thread, text, again) => surface.setMark(id, thread, text, again)),
    setCommentMark: live((comment, mark) => surface.setCommentMark(id, comment, mark)),
    addComposerTool: live((tool) => surface.addTool(id, tool)),
    openPanel: live((content, o) => surface.panel(id, content, o)),
    addStyles: live((css) => surface.addSheet(id, css)),
    setStatus: live((status) => surface.setIn(surface.statuses, id, status)),
    setListNote: live((note) => surface.setIn(surface.listNotes, id, note)),
    setReactionPicker: live((picker) => surface.setPicker(id, picker)),
    overlay: () => surface.ovFor(id),
    onFrame: live((fn) => surface.onTick(id, fn)),
    where: (at) => surface.ctx.here.view(at),
    isHere: (v) => surface.ctx.here.holds(v),
    go: (v) => surface.ctx.here.navigate(v),
    onUi: live((fn) => surface.onSnap(id, fn)),
    avatar: (key, name) => {
      const el = avatar(key, name);
      el.classList.add("in");
      return el;
    },
    sign: (name, data) => doc.sign(`${id}/${name}`, data),
    identity: {
      portable: doc.portable,
      seed: () => doc.seed(),
      use: async (key) => {
        if (key.type !== "private" || key.algorithm.name !== "Ed25519" || !key.extractable)
          throw new Error("pipeup: an identity is an extractable Ed25519 private key");
        const { x } = await crypto.subtle.exportKey("jwk", key);
        await l.onIdentity({ publicKey: x!, privateKey: key });
      },
      share: (contact) =>
        doc.contact(contact).then(
          () => true,
          () => false,
        ),
      unshare: () => doc.uncontact(),
    },
    openDialog: live((content, label) => surface.dialog(id, content, label)),
    paste: (thread, agent, text, note) =>
      alive()
        ? doc.paste(thread, agent, text, note)
        : Promise.reject(new Error("pipeup: this add-on is off")),
    place: (el) => {
      if (!alive()) throw new Error("pipeup: this add-on is off");
      return surface.place(id, el);
    },
    post: (o) => (alive() ? surface.post(id, o) : Promise.reject(new Error("pipeup: this add-on is off"))),
  };
  let teardown: void | Teardown;
  let offReason: string | undefined;
  const stop = () => {
    if (!alive()) return;
    ac.abort();
    for (const off of [...offs]) off();
    try {
      teardown?.();
    } catch (e) {
      globalThis.reportError?.(e);
    }
    surface.clear(id);
    if (info.state === "on") info.state = "waiting";
  };
  entry.stop = stop;
  try {
    teardown = await addon.setup(host);
    if (!alive()) {
      // Unmounted while setting up: release what it opened.
      teardown?.();
      return;
    }
    if (offReason !== undefined) {
      stop();
      info.state = "off";
      info.reason = offReason;
      // The reason reaches authors and agents through addons(); one line in the console says it on the page too.
      console.warn(`pipeup: the add-on "${id}" is off: ${offReason}`);
      return;
    }
    info.state = "on";
    delete info.reason;
  } catch (e) {
    info.state = "failed";
    info.reason = describe(e);
    stop();
    info.state = "failed";
    globalThis.reportError?.(e);
  }
}

/** Sets up every waiting add-on for this mount, in registration order. Returns the function that tears them down. */
export function attachAddons(o: Omit<Live, "active">): () => void {
  const l: Live = { ...o, active: true };
  live = l;
  for (const e of entries.values()) if (e.info.state === "waiting") void startOne(e, l);
  return () => {
    l.active = false;
    if (live === l) live = null;
    for (const e of [...entries.values()].reverse()) {
      e.stop?.();
      delete e.stop;
    }
    o.surface.destroy();
  };
}
