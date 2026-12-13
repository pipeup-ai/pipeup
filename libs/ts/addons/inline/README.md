# @pipeup/inline

Ask your reviewers what you want to know, where you want to know it. You put **asks** in the content (open,
agree, or a choice of options), and reviewers answer them in place, without comment mode or a shortcut. Every answer
is an ordinary Pipeup comment, signed by the reviewer, so it shows in All comments, takes replies and reactions, and is
copied for AI, read by agents, shared and sent like any other. A block can also show its comments **in place**,
under it, instead of in the margin. Spec: [FUNCTIONAL_SPEC §11b](../../../../docs/FUNCTIONAL_SPEC.md); design:
[docs/design/inline-comments.md](../../../../docs/design/inline-comments.md).

## Add it

```html
<script src="https://cdn.jsdelivr.net/npm/pipeup/dist/pipeup.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@pipeup/inline/dist/inline.min.js"></script>
```

Or load the combined file, `pipeup+inline.min.js`. With a bundler:

```js
import { mount, use } from "pipeup";
import inline from "@pipeup/inline";

use(inline());
mount();
```

It needs a Pipeup with the `place` and `post` slots (0.9.0 or newer); with an older one it stays off
and says why.

## What it sends, and to whom

Nothing: the inline add-on uses no network. Answers are comments, kept and sent the way the page's other comments are.

## Asks

Mark the block with a name (`data-pipeup-id`, which stays the same when you change the question's words), the
question, and a kind. What you put inside is the **fallback**: it shows to anyone without the add-on, so write the
question there too, with a way to comment. With the add-on, the ask is drawn in place of that fallback, so keep
anything reviewers should still read (a requirement, a design) outside the ask, next to it.

```html
<!-- choice: two to six options, separated by |; data-pipeup-ask-other adds Other, which asks for words -->
<div
  data-pipeup-id="q-journeys"
  data-pipeup-ask="Is “Go through every comment” one journey or two?"
  data-pipeup-ask-kind="choice"
  data-pipeup-ask-options="One|Two"
  data-pipeup-ask-other
  data-pipeup-ask-needed
>
  <p>Is “Go through every comment” one journey or two? Comment on this with ⇧⌥C.</p>
</div>

<!-- agree: Agree (words optional, to confirm or steer) or Needs change (asks what).
     Keep the requirement outside the ask: the add-on hides everything inside it. -->
<p>FR-012: Reviewers can answer an ask without comment mode.</p>
<div data-pipeup-id="FR-012-agree" data-pipeup-ask="Agree with FR-012?" data-pipeup-ask-kind="agree">
  <p>Agree with FR-012? Comment on this with ⇧⌥C.</p>
</div>

<!-- open (the default): the reviewer answers in words -->
<div data-pipeup-id="q-name" data-pipeup-ask="What should we call this feature?">
  <p>What should we call this feature? Comment on this with ⇧⌥C.</p>
</div>
```

- **One answer per reviewer per ask.** Choosing again, or sending new words, changes their answer (shown as edited),
  never adds a second. Replies under an answer are a conversation, not more answers.
- **Nobody is steered.** Until a reviewer answers, an ask shows only its question and its buttons or box. After, it
  shows their answer with Change and, where others' comments are present (shared, live or added from files), how many
  answered and the count for each option. Counts name no one; the threads under the ask show who said what.
- **Asks you need.** `data-pipeup-ask-needed` counts the ask in Pipeup's menu ("1 of 2 asks answered"); the row lists
  the unanswered ones, each going to its ask.
- **Changing the question.** An answer given to earlier words says so ("Asked as: …"). Removing an ask leaves its
  answers as comments whose place is gone, with their question kept.
- **Hide comments.** An ask still shows its question and its buttons or box (they are your content), but no counts
  and no threads.
- A comment someone makes in comment mode on an ask's block is an ordinary comment, shown with the ask's threads but
  not counted.

## Matching the page

Asks are compact: a question and its buttons share one line where they fit, words go in a one-line field that grows
as the reviewer writes, and an answered ask is one line ("You said Yes · Change · Remove"). The question takes the
page's font. Pipeup's mark stays in every look, so reviewers can tell an ask is something to answer; the controls and
how they work by keyboard, touch and screen reader stay the same whatever the page sets.

### Customizing asks

Everything here is attributes and CSS; there is no script to write, and the names are stable from 1.2 on, like the
comment format.

**Two looks**, chosen on the ask's element with `data-pipeup-ask-look`:

- `box` (the default): a light tint of the accent, Pipeup's mark, the question line, then the controls; the author's
  own content inside the element is hidden while the add-on draws.
- `bare`: no box, no tint and no question line, only the mark and the controls after the element's own content,
  which stays visible and is the question the reviewer reads. For a requirement row, or a list of questions the page
  sets in its own type.

`data-pipeup-ask-label="hidden"` hides the question line in either look, for a page that shows the question itself.
In every look `data-pipeup-ask` still names the ask: the group a screen reader announces, the "Asked:" the panel and
Copy comments show, and what `pipeup read` lists.

```html
<!-- A requirement row: the words, then the buttons -->
<p>FR-016: An answer is one ordinary comment, signed by the reviewer.</p>
<div
  data-pipeup-id="FR-016-agree"
  data-pipeup-ask="Agree with FR-016?"
  data-pipeup-ask-kind="agree"
  data-pipeup-ask-look="bare"
>
  <p>Agree with FR-016?</p>
</div>

<!-- A box whose question the page sets itself -->
<h3>Should we launch in March?</h3>
<div
  data-pipeup-id="q-march"
  data-pipeup-ask="Should we launch in March?"
  data-pipeup-ask-kind="choice"
  data-pipeup-ask-options="Yes|No"
  data-pipeup-ask-label="hidden"
>
  <p>Should we launch in March? Comment on this with ⇧⌥C.</p>
</div>
```

**A variable for every visual decision**, set in the page's CSS on `:root` for every ask or on one ask's element:

| Variable                                                                                    | Default                                                     | Sets                                                     |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------- |
| `--pipeup-ask-accent`                                                                       | Pipeup's accent                                             | the mark, the chosen button, Send, links, the needed bar |
| `--pipeup-ask-font`                                                                         | the page's font at the ask                                  | the question and the controls                            |
| `--pipeup-ask-radius`                                                                       | `8px` box, `999px` buttons, `6px` field                     | corners                                                  |
| `--pipeup-ask-bg`                                                                           | 7% accent over the surface; `none` in bare                  | the box's fill                                           |
| `--pipeup-ask-border`                                                                       | `0`                                                         | the box's edge                                           |
| `--pipeup-ask-padding`                                                                      | `8px 12px`; `0` in bare                                     | inside the box                                           |
| `--pipeup-ask-gap`                                                                          | `6px 12px`                                                  | between question and controls, and between controls      |
| `--pipeup-ask-question-size`, `--pipeup-ask-question-weight`, `--pipeup-ask-question-color` | the page's size; `600`; the text colour                     | the question line                                        |
| `--pipeup-ask-button-bg`, `--pipeup-ask-button-border`, `--pipeup-ask-button-height`        | surface; 28% accent over the line; `28px` (`44px` by touch) | every button                                             |
| `--pipeup-ask-chosen-bg`, `--pipeup-ask-chosen-color`                                       | the accent; white (the text colour on a light accent)       | the chosen option, Send when ready                       |
| `--pipeup-ask-field-bg`, `--pipeup-ask-field-border`                                        | surface; 22% accent over the line                           | the field                                                |
| `--pipeup-ask-needed-mark`                                                                  | the accent; `none` hides it                                 | the thin bar while the ask is needed                     |

A grey accent never greys the controls: when the accent has no colour to speak of, the tint goes and the buttons,
the chosen button and Send take the page's text colour, outlined and full-ink.

**A part for every element**, for what a variable doesn't reach, styled with ordinary CSS on the `<pipeup-place>`
the add-on draws in: `ask`, `question`, `mark`, `controls`, `option`, `other`, `field`, `send`, `answered`, `said`
("You said Yes"), `change`, `remove`, `more` (the counts line) and `threads`.

**The ask's state on your element**: the add-on sets `data-pipeup-ask-state` to `needed` (marked needed, not yet
answered by this reviewer), `answered` or `open`, keeps it current, and removes it when turned off. The default needed
mark is a thin bar in the accent at the ask's start; style your own from the state.

```css
:root {
  --pipeup-ask-accent: #1d1d1b;
  --pipeup-ask-button-bg: #f6f5f0;
  --pipeup-ask-button-border: #e2e0d8;
  --pipeup-ask-question-weight: 500;
}
pipeup-place::part(option) {
  letter-spacing: 0.01em;
}
[data-pipeup-ask-state="needed"] {
  border-left: 3px solid #1d1d1b;
  padding-left: 9px;
}
```

A host that wants only Change beside its own words hides the `said` and `remove` parts by CSS; the add-on itself
never hides Remove, which stays in the tab order and is announced.

An ask without a `data-pipeup-id`, or a choice with fewer than two or more than six options, is left as you wrote it,
with one line in the console naming it.

## Comments in place

```html
<figure data-pipeup-id="home-hero" data-pipeup-inline>…</figure>
```

Under the block, one quiet line ("3 comments · latest from Ada") opens its threads in place, to read and reply.
Everything else on a thread (resolve, reactions, copy, filters) is in All comments. These threads leave the margin.
Blocks you didn't mark keep their comments in the margin.

## What it changes on your page

Only inside the elements you marked: Pipeup adds one `<pipeup-place>` at the end of each (its content in its own
shadow root), marks the element `data-pipeup-placed`, and adds one rule that hides an ask's fallback while the add-on
draws it. Turning the add-on off, or Pipeup's `unmount()`, puts the page back exactly as it was.

## For agents

`pipeup read page.html` lists each ask after the comments, with its question, kind and every reviewer's latest
answer (`--json` gives them as `asks`). Agents may reply to an answer, as to any comment; an agent never answers an
ask.

## Try it

[`examples/inline/`](../examples/inline/) is a small review page with each kind of ask and a block with its comments in
place. Build the core and the add-ons, then open `examples/inline/index.html`.
