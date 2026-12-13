# Asks that take the page's look

Status: **built** (2026-12-12, for 1.2 on `next`). Functional requirements: [FUNCTIONAL_SPEC.md](../FUNCTIONAL_SPEC.md)
§11b, "Two looks, and a page's own styles" (§18 places it in 1.2). Visual spec: [ask-looks.html](ask-looks.html).
Asked for in [feedback/inline-asks-customization.md](../feedback/inline-asks-customization.md), from Designup.

## The problem

An ask's look is fixed inside its shadow root: a page can set three things (`--pipeup-ask-accent`,
`--pipeup-ask-font`, `--pipeup-ask-radius`) and nothing else. A host whose page already shows the question (a
requirement row; a list of open questions) gets the words twice, in a tinted box, in bold; and a grey accent makes the
7% tint grey and the controls look disabled. The host's agent can't fix any of it from the README.

## What is proposed

- **Two looks**, chosen on the author's element with `data-pipeup-ask-look="box|bare"`. `box` is today's. `bare`
  draws no container, tint or question line: the author's own content stays visible as the question, and the
  controls follow it, with Pipeup's mark small at their start. `data-pipeup-ask` still names the ask (group label,
  panel, Copy comments, `pipeup read`).
- **`data-pipeup-ask-label="hidden"`** hides the question line in either look.
- **A variable for every visual decision**, each with a default, inherited from the page:

  | Variable                                            | Default                                                       | What it sets                                                |
  | --------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------- |
  | `--pipeup-ask-accent`                               | Pipeup's accent                                               | the mark, the chosen button, Send, links, the needed bar    |
  | `--pipeup-ask-font`                                 | the page's font at the ask                                    | the question and the controls                               |
  | `--pipeup-ask-radius`                               | `8px` (box), `999px` (buttons), `6px` (field)                 | corners                                                     |
  | `--pipeup-ask-bg`                                   | 7% of the accent over the surface; `none` in bare             | the box's fill                                              |
  | `--pipeup-ask-border`                               | `0`                                                           | the box's edge                                              |
  | `--pipeup-ask-padding`                              | `8px 12px`; `0` in bare                                       | inside the box                                              |
  | `--pipeup-ask-gap`                                  | `6px 12px`                                                    | between the question and the controls, and between controls |
  | `--pipeup-ask-question-size` / `-weight` / `-color` | the page's size at the ask / `600` / the text colour          | the question line                                           |
  | `--pipeup-ask-button-bg` / `-border` / `-height`    | surface / 28% accent over the line / `28px` (`44px` by touch) | every button                                                |
  | `--pipeup-ask-chosen-bg` / `-color`                 | the accent / white                                            | the chosen option, Send when ready                          |
  | `--pipeup-ask-field-bg` / `-border`                 | surface / 22% accent over the line                            | the field                                                   |
  | `--pipeup-ask-needed-mark`                          | the accent; `none` hides it                                   | the thin bar while the ask is needed                        |

- **Parts** on every element: `ask`, `question`, `mark`, `controls`, `option`, `other`, `field`, `send`, `answered`,
  `said`, `change`, `remove`, `more`, `threads`. Hosts style them with `pipeup-place::part(option)` and so on,
  through the `<pipeup-place>` element's `exportparts`.
- **State on the author's element**: Pipeup sets `data-pipeup-ask-state="needed|answered|open"` and keeps it current
  as answers come and go; removed on teardown with `data-pipeup-placed`. The default needed mark is a 3px bar in the
  accent at the ask's start (box: inside the padding; bare: before the mark).
- **Grey-safe**: when the accent's chroma is near zero (or its contrast against the surface is below 3:1), the
  controls' edges, the chosen button and Send use the text colour (`--pu-text`) and the tint is dropped. Chosen
  buttons and Send always pick white or the text colour for their words by contrast against their fill.
- **Answered**: one line as today; bare has no question before "You said …". The line's words are `part="said"`, so a
  host that wants only Change beside its own text hides `said` and `remove` by CSS. Remove stays in the tab order
  and is announced, even when hidden by the host (hidden visually only is the host's call; the add-on never hides it).
- **Docs for agents**: a "Customizing asks" section in the add-on's README and `apps/site/llms.txt` (every attribute,
  variable and part, with one example each of box, bare and label hidden); the inline example page shows the three
  side by side; `pipeup read --json` adds `look` and `label` to each ask.
- **Stable from 1.2**: the names above are an interface, kept like the comment format.

## How it is built

Paths relative to `libs/ts/addons/inline/`.

- `src/asks.ts`: `Ask` gains `look: "box" | "bare"` and `label: boolean`; `readAsk` reads the two attributes
  (anything else falls back to `box` and shown).
- `src/addon.ts`: the CSS uses the variables above with its current values as fallbacks; `.box` becomes
  `.ask.box` / `.ask.bare`; `part` attributes on each element and `exportparts` on the host; `render()` sets
  `data-pipeup-ask-state` on `at` (Pipeup's core must allow a second attribute on the marked element: today
  `host.place` is the only writer, so either the add-on sets it directly inside the one element it may change, which
  AGENTS.md already permits for `data-pipeup-placed`, or `host.place` returns a setter). The grey check runs once per
  spot from `getComputedStyle(root.host).getPropertyValue("--ac")` resolved on a probe element.
- `README.md`, `apps/site/llms.txt`, `libs/ts/addons/examples/inline/index.html`: the section and the three looks.
- `libs/ts/pipeup/src/cli/read.ts` (or where `asks` is produced): `look` and `label` per ask.
- Size: the add-on's own budget; expected under +0.6 KB gzip. Core unchanged.
- Tests: unit (readAsk's two attributes, state values), browser (bare shows the author's content and no question
  line; label hidden; parts styleable from the page; state attribute set, kept current, removed on teardown; grey
  accent gives full-ink controls; keyboard and screen reader unchanged in bare).

## Open

- Whether `bare` should also drop Pipeup's mark when the host asks (`--pipeup-ask-mark: none`). Proposed: no; the
  mark is the one sign left that this is something to answer, and §11b says it always stays.
- Whether `data-pipeup-ask-state` belongs on the author's element (a second attribute Pipeup writes) or only as a
  part/class inside the shadow root. Proposed: the element, since a host styles its own surroundings (a row's rule)
  from it, which no part can reach.

## Change log

- 2026-12-01 — Proposed, from Designup's feedback; visual spec drawn; §11b and §18 written. Not built.
- 2026-12-12 — Built in the inline add-on, with tests (`e2e/inline.spec.ts`: bare and hidden label, the state on the element and its removal, variables, parts and the grey accent). Core's one page rule (`src/ui/addons.ts`) now leaves the bare look's content visible. The add-on's budget went from 6 to 7 KB (+0.5 KB measured). Parts are reached as `pipeup-place::part(…)`, since the author's element isn't the shadow host; the state attribute is set by the add-on directly, inside the one element it may change (AGENTS.md amended).
