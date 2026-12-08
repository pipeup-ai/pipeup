# Design: questions an agent asks (§15h)

**Status:** Built · **Spec:** [FUNCTIONAL_SPEC §15h](../FUNCTIONAL_SPEC.md) · **Related:** [agent-replies.md](agent-replies.md),
[agents-addon.md](agents-addon.md), [agent-paste.md](agent-paste.md)

## Problem
An agent working on a page often needs a decision only the author can make. It can only answer threads a person
starts, so its questions get written into the page itself, which spoils the page.

## Approach
A question is an ordinary signed `create` op whose author is a listed agent, with one extra body field:

```json
"question": { "key": "brief-why-now", "choices": ["Stripe", "Adyen"], "proposed": 0 }
```

- **Core is unchanged.** `isWellFormed` accepts a `create` from any key, and `canonicalJson` signs every body field, so
  `question` is covered by the signature and the op id. `fold` ignores it; the thread is a normal thread whose root is
  the agent's, drawn with the AI marking because its name is `AI assistant · <name>`.
- **The words** are the question, then the choices as a list with the proposed one marked
  (`1. Stripe (proposed)`), written by the command so every reader (Copy for my agent, `pipeup read`, the panel) sees
  the same text. `question.choices` keeps them as data.
- **The anchor** is `{ id, path: "", fingerprint, snapshot, kind }` for the marked element. `pipeup ask` reads the
  element's text from the page's HTML (a small balanced-tag scan, entities decoded, scripts and styles kept as
  `textContent` keeps them) and computes the same FNV-1a fingerprint as the browser. A wrong fingerprint only shows the
  thread as moved.

### The agents add-on
- `replies.ts › take()` keeps a `create` from a listed agent when `body.question.key` is a non-empty string, and only
  the first per author and key (earliest clock, then id), also against questions already in the document, so writing
  a question again never adds a thread. Other creates are ignored and counted.
- `addon.ts` marks each question's root with `setCommentMark(root, { text: "Question", tip })` (capability
  `commentmark`), refreshed on every change. All comments' sentence counts questions waiting for an answer.
- `paste.ts` reads `question:` and `at:` fields in a replies block. A signed question becomes a `question` entry
  (its thread is new, so it is never "gone"); an unsigned one is shown as not added, asking the agent to sign it.
  `paste-view.ts` merges signed questions with the signed replies.

### The command line
`pipeup ask <page> --at <data-pipeup-id> --id <key> [--choice A --choice B --propose 1] "<words>"`
- Writes to the same replies file as `reply`, signed with the agent's key; with `--print`, prints a signed block.
- The same key already in the file: writes nothing and says so (the first question stands).
- Refuses a page that doesn't run Pipeup, and an `--at` that names no marked element, in words.

## Withdrawing
The agent marks the question addressed with "No longer needed" (`pipeup reply --addressed`); the person resolves it.
Nothing hides threads, so core needs no new slot.

## Size
The agents add-on is 7.67 KB gzip with questions: taking, marking and counting questions, and the
pasted-question lines. Its budget moves 7.5 → 8 KB (`libs/ts/addons/scripts/build-all.mjs`); only pages with an agent load it.

## Tests
- `agents/test/agents.test.ts`: takes questions from listed agents, ignores others and creates without a key, keeps
  one per key.
- `agents/test/paste.test.ts`: signed questions are added, unsigned ones are not.
- `pipeup/e2e/agent-cli.spec.ts`: `pipeup ask` writes a question the page shows on its part, with the Question mark,
  and a second `ask` with the same key adds nothing; `--print` prints a block that pastes.

## Change log
- 2026-12-08: created; built §15h.
- 2026-12-08: agents add-on budget 7.5 → 8 KB; a stable clock sort keeps a replies file's order for equal clocks.
