# Quote a fragment of a message and ask about it (task thread + manager chat)

Status: **design, revision 2: open questions decided, ready for implementation** (phase 1). No issue yet. Prior art checked on
2026-11-20: no issue, PR, discussion, spec or branch covers it. The closest are #1283 (comments on
diff lines, shipped) and #1194 (copy a whole message, shipped).

## Problem

On the Changes tab the user can select one or more diff lines, leave a note on each, and send them
to the agent as one review (#1283). The conversation has no equivalent. To ask about one sentence
of a long agent answer, the user copies it by hand (#1194 copies only the whole message), pastes
it into the composer, adds `>` marks and explains where it came from. With several fragments this
is tedious. The agent also gets no hint of which message the text came from.

## Goals

- Select text in any message of the transcript and turn it into a **quote** in one action.
- Several quotes per message, from different messages, each with an optional note. The same model
  as diff comments.
- The agent receives every quote with its source (whose message, when) and the user's note.
- The sent message renders the quotes as cards. A card jumps back to the quoted message.
- Works with mouse, keyboard and touch, in the task thread and in the manager chat.

Non-goals: inline comment threads anchored in the transcript, highlights that stay on the source
message after sending, and quoting tool output or terminal panes (phase 2 at the earliest).

## Design

### 1. Selecting

- A `selectionchange` listener scoped to the transcript (one per view, debounced to one frame)
  watches for a non-collapsed selection that lies **entirely inside one message body**:
  `[data-slot="assistant-message"]`, `[data-slot="user-bubble"]`, or the manager's message element.
  A selection across two messages, or partly outside one, offers nothing. This is the same rule
  as a diff range, which never spans two files.
- Excluded: code-block copy buttons, the bubble action row, tool rows, cards. Selecting inside a
  fenced code block is allowed and keeps it as code (§ 3).
- **Desktop**: a small floating toolbar sits 8 px above the selection's last client rect (below
  it when it would leave the viewport), with two actions:
  - **Quote**: adds the quote with an empty note and focuses the composer.
  - **Ask about this**: adds the quote and opens its note editor at once (the diff-comment
    popover pattern from `line-comments.tsx`).
  It uses the existing popover primitives. It closes on Esc, a collapsed selection, scroll of the
  source out of view, or a click elsewhere. Esc returns focus to the selection's message.
- **Touch** (`no-hover:`): the native selection callout owns the space above the selection, so
  the toolbar is placed **below** it. On phones it also docks in the composer toolbar as a "Quote
  selection" chip while a valid selection exists. Both are 44 px targets.
- **Keyboard**: a selection made with Shift+arrows shows the same toolbar, and Tab from the
  selection reaches its first button. No new shortcut: the existing ones
  (`use-task-switch-shortcut.ts`, the composer's) stay as they are.
- The existing "click does nothing while text is selected" guards
  (`task-workspace.tsx` reference opener, `line-comments.tsx`) already stop a selection from
  triggering row clicks. The toolbar must not break them.

### 2. What a quote holds

```ts
interface MessageQuote {
  id: string
  /** Where it came from: the thread row key (`turn-seq-<n>:assistant`, `task`, …) or the
   *  manager message id. Used for the jump back only. */
  source: { kind: 'run-row' | 'manager-message'; key: string }
  role: 'assistant' | 'user' | 'manager'
  /** ISO timestamp of the quoted message, when known. */
  ts?: string
  /** The selected text as the user saw it (`Selection.toString()` of the rendered message),
   *  blank edges trimmed with `trimBlankEdges`, capped at QUOTE_MAX. */
  excerpt: string
  /** True when the selection lay inside one <pre><code>: the excerpt is then fenced, not quoted. */
  code: boolean
  body: string // the user's note, may be empty
}
```

- **Rendered text, not Markdown source.** The user selects what they see, and mapping a DOM range
  back to Markdown source offsets is fragile (streaming, Mermaid, tables). Rendered text is
  what the user meant. The agent can still read the full message from its own context. Rejected:
  `data-source-offset` attributes on every Markdown node (every renderer would need them, and a
  streaming re-render would break them).
- `QUOTE_MAX = 2000` characters per quote and `QUOTES_MAX = 12` per message. The same reasons as
  `RANGE_EXCERPT_MAX` / `DESIGN_PICKS_MAX`: every quote lives in one draft entry capped at
  `DRAFT_TEXT_MAX`, and a rejected write is silent. A longer selection is cut with `…`, and the
  toolbar says "Quote (first 2000 characters)".
- Quoting the same range twice adds nothing: the duplicate test is same source + same excerpt.

### 3. What the agent receives

`withMessageQuotes(text, quotes)`, a sibling of `withDiffComments`. The typed text leads, so
`/skill` expansion and `commentsRideWith` keep working, and the block follows:

````md
Quoted from the conversation:

- From your message (14:02):

  > The migration keeps the old column until the backfill finishes.

  Why keep it? Can't we drop it in the same migration?

- From my earlier message (13:40):

  ```
  npm run db:migrate -- --dry
  ```
````

- In a **task**, the source label is written from the agent's side: `your message` (assistant),
  `my earlier message` (user), `the task description` (row `task`). In the **manager chat**:
  `your message` (manager), `my earlier message` (user).
- A prose excerpt is a `>` blockquote, with every line prefixed. A code excerpt uses the
  backtick-safe `fence()` already in `diff-comments.ts`. The note is its own paragraph, never part
  of the quote. This is the same lazy-continuation trap #1283 fixed for diff comments.
- `QUOTES_HEADING = 'Quoted from the conversation:'` is the parse anchor. `parseQuotesMessage`
  reads the block back so the transcript renders cards, and anything it does not recognise renders
  as plain Markdown, as `parseReviewMessage` does today.
- **Together with diff comments**, one send carries both blocks: typed text, then the quotes, then
  the review. Each block is parsed on its own. `messageWithReview`'s 100 000-character guard
  covers the combined message, and its error names both kinds ("…with 2 quotes and 3 diff
  comments attached…").
- A backend slash command (`/compact`, …) keeps its quotes exactly as it keeps diff comments
  (`commentsRideWith`): they stay in the tray and are not sent as its arguments.

### 4. Composer tray and persistence

- The quotes appear as chips in the composer, in the slot `DiffCommentChips` already uses,
  before the diff comments. A chip shows a role icon, the first ~60 characters, and a note marker.
  Clicking it opens the note editor (edit/remove). The ↗ button jumps to the source (§ 5).
- **Task**: a new draft surface, `message-quotes`. It is a JSON list exactly like `diff-comments`
  and `design-picks`: three-way merged across windows, cleared only by a successful send, kept by
  a failed one. Contract change: add `message-quotes` to `DRAFT_SURFACE_RE` in
  `packages/contract/src/drafts.ts`, plus a parity test and a `BACKWARD_COMPATIBILITY.md` note
  (additive: an older cockpit ignores an unknown surface it never lists). `DRAFT_MAX_SURFACES` (16)
  still has room.
- **Manager chat**: drafts there are in-memory per session (`manager-chat.tsx` `drafts` map). The
  quotes follow the same rule: a per-manager in-memory list that survives switching chats and is
  lost on reload, exactly like the typed text beside it. Moving manager drafts to the server is a
  separate change.
- **Manager commands**: `parseManagerCommand` matches only a message that is nothing but `/name`.
  Appending quotes would quietly turn `/new` into a plain chat message. So a message that parses
  as a manager command is sent without quotes, and they stay in the tray. This is the manager's
  counterpart of `commentsRideWith`.
- A new hook `useMessageQuotes(scope)` reuses the `useDiffComments` store machinery. Extract the
  generic part (`serialize`, `mergeComments`, the per-run chain) into
  `composer/json-list-draft.ts` instead of copying it a third time (diff comments and design notes
  are the first two).

### 5. In the transcript

- A sent message whose text holds a quotes block renders the lead as Markdown, then a
  `QuoteCardsBlock`. A card shows the role label, the time, the excerpt (blockquote or code), and
  the note. Its header is a button: **Jump to message**.
- The jump reuses the my-messages reveal (`use-my-messages-nav.ts`: `ensureLoaded`,
  `elementFor`, the #2218 ring and wash). Assistant rows need a row-key → element lookup like
  `userRowKey`. Phase 1 adds `assistantRowKey(seq)` and `data-row-key` on assistant message
  elements. The manager chat already has both halves: `data-message-id` on
  `manager-assistant`/`manager-user` and the reveal in `use-manager-my-messages.ts`. Only plain
  reply text is quotable there. Ask cards, task reports, command rows and approvals are excluded. If the source is no longer loadable (compacted, deleted), a toast says "That message
  is no longer in this transcript", and nothing scrolls.
- The source message itself gets no permanent highlight. Highlights would have to survive
  re-renders and virtualisation for little value. After a jump, the quoted text is matched in the
  revealed message (a TreeWalker text search, first match; not `window.find`) and briefly marked
  with the same violet wash. With no match, only the message ring shows.

## Edge cases

| Case | Behaviour |
| --- | --- |
| Message still streaming | Quoting is allowed. The excerpt is what was selected at that moment. |
| Selection includes a rendered Mermaid diagram or image | Only the text nodes count. If none remain, nothing is offered. |
| Quoted message is from an earlier session (Continue) | It is in the same run's NDJSON, and the jump pages back as usual. |
| Run is closed and cannot be continued | The toolbar still offers Quote. The chip waits in the draft, like diff comments. |
| Remote (hosted) cockpit | Same behaviour. It uses no new route and no new capability. |
| Queued run (#472) | Quotes ride the queued message like diff comments. The fold at dequeue keeps them in the text. |
| `CEZ_DRY_RUN=1` | Fully exercisable: the mock agent produces assistant messages to quote. |

## Zero config / safety

No setting and no env var. It adds one validated draft-surface name, and no new route, network
call or process. The excerpt is the user's own rendered text going into the user's own message, so
it is no new prompt-injection path beyond what copy-paste already allows.

## Phases

1. **Phase 1, task thread AND manager chat** (owner, 2026-11-20). `message-quotes.ts` (types,
   `formatMessageQuotes`, `parseQuotesMessage`, caps). The shared JSON-list draft helper. The
   contract surface plus parity/BC updates. One selection toolbar (`components/quote-selection/`)
   and one chips/cards pair, fed by a per-view adapter in the shape of the my-messages one
   (`sourceOf(node)`, `ensureLoaded(key)`, `elementFor(key)`, a quotes store: draft-backed for a
   task, in-memory for a manager). Combined send with diff comments (task only). Transcript cards
   and the jump back in both views.
2. Later, only if asked: quoting tool output, and server-side manager drafts.

## Tests

- Unit (vitest): format/parse round-trip (prose, code with ``` inside, multi-line, empty note,
  note that opens with a fence), the combined block with diff comments and its length guard, caps
  and dedupe, the selection-in-one-message rule (across two messages → nothing), the slash-command
  ride rule, draft merge across two windows, and the unknown-block fallback to Markdown.
- Contract: the `message-quotes` surface accepted, and `drafts-api.test.ts` extended.
- Prove-red: the parser test against the old `parseReviewMessage`-only renderer (AGENTS.md
  § "Prove the regression test fails without the fix").
- Manager: `/new` with quotes attached stays a command and keeps the quotes. Quotes survive a chat
  switch. Ask cards and task reports offer no toolbar.
- e2e (`quote-fragments.e2e.ts`, dry run, task and manager): select text in an assistant message,
  Ask about this, type a note, send, see the card, jump back. Phone viewport: the composer chip
  path. Screenshots before/after on desktop and phone.

## Decisions (owner, 2026-11-20)

1. Toolbar placement: a floating toolbar at the selection, plus the composer "Quote selection"
   chip on touch.
2. The user may quote their own messages too.
3. The manager chat ships in phase 1, together with the task thread.
