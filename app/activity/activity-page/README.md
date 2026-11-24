# Messaging — Platinum Inbox prototype

HTML/CSS sketch of record-anchored messaging in Platinum. Open `index.html` with Live Server.

## Direction being tested

- **One Inbox page, two sections.** **Recent Activity** holds actions (jobs added to your boards, releases; jobs leaving a board aren't shown). **Messages** holds communication. The sidebar bell opens the page.
- **Watching is automatic.** Add a board to Messages (Messages ⋮ menu) and every job on it is watched. Most people add only their personal board; allocators may add their allocation board. No per-board settings.
- **Board sections group Customer → Job.** The customer row is the customer's own chat; its jobs sit under it.
- **Message dots, per chat** (not rolled up):
  - Red: you were mentioned in that chat, or it's a chat with you.
  - Grey: new messages that aren't about you.
  - Activity never gets a dot.
- **Chats** shows your 5 most recent (people and group chats), then See all.
- **Mentioned elsewhere** collects mentions in chats that aren't on your boards.
- **Search** shows every match — people, jobs, customers, messages — even ones that are hidden or not watched.
- **Messages live on exactly one record.** Opening a customer shows its chat plus a roll-up of its jobs (containment only; management-company relationships are out of scope for now).
- **@ mentions** work for people, jobs, and customers and create a "Mentioned in" backlink.
- **DMs that turn out to be about a job** can be moved to the job thread.
- Internal only. Customer-facing messaging (portals) is out of scope for now.

## Try this

1. Toggle **Unread** and **Mentions** above the sections.
2. Type `dinner` in **Search**: an unwatched job shows up too.
3. Messages ⋮ → check **Art Allocation Board**: a second board section appears.
4. **Harborview Hotels** (under Healey's Jobs) → customer chat + roll-up. Switch **By record / Timeline**; change **Showing**.
5. **232323 Dinner Menu** → job thread. Click a breadcrumb level; type `@` in the composer.
6. **Tim Hubman** → DM. Click **Move to job thread**, then open 232323.

## Repo setup

`shared/` is PL-SHARED as a git submodule:

```bash
git submodule add https://github.com/hpembridge/PL-SHARED.git shared
```

## Implementation notes

| Component | HTML (index.html) | CSS (messaging.css) |
|---|---|---|
| `InboxPage` | `<main class="inbox-page">` | `.inbox-page`, `.inbox-layout` |
| `InboxColumn` | `<!-- Inbox Column (left) -->` | `.inbox-column`, `.panel-header`, `.panel-link` |
| `RecentActivity` | `<!-- Recent Activity -->` | `.activity-panel`, `.activity-group`, `.activity-item` |
| `MessagesPanel` | `<!-- Messages -->` | `.messages-panel`, `.messages-tools` |
| `MessagesMenu` (mark all read, boards in Messages) | `<details class="menu">` | `.menu`, `.menu__panel`, `.menu__check` |
| `MessageSearch` + results | `.msg-search`, `[data-search-results]` | `.msg-search`, `.msg-search-results` |
| `FilterPills` | `.filter-pills` (Unread/Mentions + roll-up view toggle) | `.filter-pill` (same as notifications' `.notif-filter`) |
| `MessageSection` (Chats, Mentioned elsewhere) | `<details class="msg-section">` | `.msg-section`, `.msg-list`, `.msg-list__more` |
| `MessageRow` (repeat → `@for`) | `<li><button class="msg-row">` | `.msg-row`, `.msg-dot--mention`, `.msg-dot--activity`, `.presence` |
| `BoardSection` (repeat per added board) | `<section class="board-section">` | `.board-section` |
| `CustomerGroup` (repeat) | `<div class="customer-group">` | `.customer-group`, `.customer-group__toggle`, `.msg-list--jobs` |
| `ThreadPane` (job / DM / customer / new message) | `<section class="thread-pane">` | `.thread-pane`, `.thread-header`, `.thread-timeline` |
| `RecordBreadcrumb` | `<nav class="record-crumbs">` | `.record-crumbs` |
| `RecordLink` | `<a class="record-link">` | `.record-link`, `.record-icon` |
| `Message` / `EventRow` (repeat) | `<article class="message">`, `<div class="event">` | `.message`, `.mention`, `.event` |
| `MoveSuggestion` | `.move-suggestion` in a DM message | `.move-suggestion`, `.message__moved-stub` |
| `Composer` + `MentionMenu` | `<form class="composer">` | `.composer`, `.composer__hint`, `.mention-menu` |
| `CustomerRollup` | `<!-- Roll-up Pane -->` | `.rollup`, `.rollup-toolbar`, `.record-group` |

**Simulated in `messaging.js`** (would become Angular state / event handling):

- Selecting a row (click, or ↑/↓) → selected chat (route or signal); clears its dot; bell badge = chats with a red dot
- Unread / Mentions (`data-filter` on `.msg-sections`) → component state
- Search → a backend search across people, jobs, customers, and message text (static results filtered here)
- See all chats (`data-expanded`) and customer collapse (`aria-expanded`) → view state
- Board checkboxes → user setting; the board's jobs become the watched set
- Breadcrumb / record link `data-open-pane` → navigation; roll-up scope (`data-path`) → a backend query filter
- `@` menu → mention autocomplete; Move to job thread → API call that re-parents the message

**Flags (not invented as tokens):**

- Red mention dot uses `--color-red-300` through a local `--msg-mention`. The only red token is the error colour; a notification token is needed.
- `--fontsize-label` (10px) is below a 12px floor; meta here uses `--fontsize-body-sm`. The shared sidebar still uses 9–11.5px hard-coded sizes.
- Headings (`.type-heading-*`) use `--font-weight-bold` (700); everything else stays at 400/500/600.
- Menu width (260px), mention-menu width (320px), and their shadow are local values.
- `.avatar--sm` / `.avatar--md` should move into the avatar component.
- Red vs grey dots rely on colour; each dot has an `aria-label`, but sighted colour-blind users only see two dots.
