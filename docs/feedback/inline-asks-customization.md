# Inline asks: let any page restyle them without changing Pipeup

Feedback from Designup (a host of Pipeup's inline add-on), received 1 December 2026, kept as it arrived. What Pipeup
makes of it: [FUNCTIONAL_SPEC.md](../FUNCTIONAL_SPEC.md) §11b ("The page's look"), the design note
[design/ask-looks.md](../design/ask-looks.md) and the visual spec [design/ask-looks.html](../design/ask-looks.html).

---

Grounded in what the inline add-on does at v1.1.0 (`libs/ts/addons/inline/src/addon.ts`).

## The problem

An ask's look is fixed inside its shadow root. A page can set only three things: `--pipeup-ask-accent`,
`--pipeup-ask-font` and `--pipeup-ask-radius`. Everything else is hard-coded in the add-on's CSS:

- the tinted box: `.box` background, padding and margin;
- the mark before the question;
- the question line, always shown, at weight 600;
- the button and field look;
- the answered line.

So a host like Designup can't make asks fit its pages. Three visible results:

- **The same words twice:** "Agree with FR-16?" sits above a requirement that already is the question.
- **Heavy questions:** a bold question line in a tinted box makes a long list of questions read like a heavy form.
- **Looks disabled:** with a neutral accent, the 7% tint turns grey and the controls look inactive.

## What to add

It should all be declarative and documented, so any agent can apply it from the README or `llms.txt`, with no
JavaScript and nothing new for the agent to learn.

1. **A look attribute:** `data-pipeup-ask-look="box|bare"`, default `box` (today's look).
   - `bare` draws no container, no tint and no question line, only the controls after the element's own content.
   - The element's own words are the question; the existing `data-pipeup-ask` stays as the accessible name and the
     stored question.
2. **Hide the question line in any look:** `data-pipeup-ask-label="hidden"`, for hosts that show the question
   themselves.
3. **A CSS variable for every visual decision,** documented with defaults and inherited from the host. For example:
   - `--pipeup-ask-bg` (with a tint amount, or `none`), `--pipeup-ask-padding`, `--pipeup-ask-gap`,
     `--pipeup-ask-border`;
   - `--pipeup-ask-question-size`, `--pipeup-ask-question-weight`, `--pipeup-ask-question-color`;
   - `--pipeup-ask-button-bg`, `--pipeup-ask-button-border`, `--pipeup-ask-button-height`, `--pipeup-ask-chosen-bg`,
     `--pipeup-ask-chosen-color`;
   - `--pipeup-ask-needed-mark` (for example a left bar colour, or `none`).
4. **`::part()` names on every element,** for what variables can't cover:
   `part="ask question mark controls option other field send answered change"`. Hosts can then style them with
   ordinary CSS, and the parts become a stable API.
5. **A clear "action needed" state that isn't heavy:** while the ask is needed, `data-pipeup-ask-state="needed|answered"`
   is reflected on the host element, so a page can mark it (for example with a left rule or a dot) in its own style.
   Pipeup's default should be a thin accent bar, not a filled box.
6. **A quieter answered state:** keep the existing single line ("You said Yes · Change"), styleable through
   `part="answered"`, with an option to show only "Change" next to the host's own text.
7. **Contrast stays safe:**
   - Derive the tint and the chosen colours from the accent with a contrast check, or document the minimum contrast.
   - Never let a neutral accent turn the controls grey: fall back to an outlined, full-ink look.
8. **Document it for agents:**
   - Add a "Customizing asks" section to the README and `llms.txt`: every attribute, variable and part, with defaults
     and one example each for `box`, `bare` and label hidden.
   - State that these are stable from 1.2 on, like the comment format.
   - `pipeup read --json` could report each ask's look, so an agent can check what it set.

## What must not change

- **Answers:** every answer is still an ordinary signed comment, and the stored ask format stays the same.
- **Controls:** keyboard, touch and screen-reader behaviour stays the same in every look.
- **Without the add-on:** the fallback still shows, and `unmount()` still leaves the page exactly as it was.

## Done when

- A page reaches each of these by attributes and CSS alone, with no Pipeup code change:
  - Designup's requirement rows: the words, then "Agree · Needs change" in plain outlined buttons, no box, no
    repeated label;
  - its Open questions list: a medium-weight question, light buttons and a thin bar while needed.
- Pipeup's own example pages show `box`, `bare` and label hidden side by side.
