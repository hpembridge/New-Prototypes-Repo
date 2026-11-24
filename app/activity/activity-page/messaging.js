/* ============================================================
   Messaging prototype — interaction simulation only.
   No data layer: every pane is static markup in index.html and
   this file only shows/hides it and flips state attributes.
   Everything here would become Angular state / event handlers.
   ============================================================ */

const column      = document.querySelector('.inbox-column');
const sections    = document.querySelector('[data-msg-sections]');
const panes       = document.querySelectorAll('.thread-pane');
const bell        = document.querySelector('.sb-bell');
const bellBadge   = document.querySelector('.sb-bell__badge');

/* ── Show one pane (Angular: router outlet / selected thread) ── */
function openPane(paneId, row = null) {
  panes.forEach(pane => { pane.hidden = pane.id !== paneId; });
  column.querySelectorAll('.msg-row').forEach(r => {
    r.setAttribute('aria-current', r === row ? 'true' : 'false');
  });
}

/* Opening a chat reads it: its dot goes away.
   Rows that open a real pane share read state (same chat in a
   board and in search). Placeholder rows only clear themselves. */
function selectRow(row) {
  const paneId = row.dataset.pane;
  const same = paneId === 'pane-placeholder'
    ? [row]
    : column.querySelectorAll(`.msg-row[data-pane="${paneId}"]`);
  same.forEach(r => r.querySelector('.msg-dot')?.remove());
  openPane(paneId, row);
  updateBell();
}

/* ── Bell badge = chats where you were mentioned ─────────── */
function updateBell() {
  // The sidebar bell was replaced by the shared side nav's Activity item,
  // which has no badge yet. Skip until a badge is added there.
  if (!bell || !bellBadge) return;
  const count = sections.querySelectorAll('.board-section:not([hidden]) .msg-dot--mention, .msg-section .msg-dot--mention').length;
  bellBadge.textContent = count;
  bellBadge.hidden = count === 0;
  bell.setAttribute('aria-label', `Inbox, ${count} mentions`);
}

column.addEventListener('click', event => {
  const row = event.target.closest('.msg-row');
  if (row) selectRow(row);
});

/* ── Arrow keys move through visible rows ────────────────── */
column.addEventListener('keydown', event => {
  if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
  const rows = [...column.querySelectorAll('.msg-row')].filter(r => r.offsetParent !== null);
  const index = rows.indexOf(document.activeElement);
  if (index === -1) return;
  event.preventDefault();
  const next = rows[index + (event.key === 'ArrowDown' ? 1 : -1)];
  if (next) { next.focus(); selectRow(next); }
});

/* ── Unread / Mentions filters (toggle; one at a time) ───── */
const msgFilters = document.querySelectorAll('[data-msg-filter]');
function setFilter(value) {
  if (value) sections.dataset.filter = value;
  else delete sections.dataset.filter;
  msgFilters.forEach(b => b.setAttribute('aria-pressed', b.dataset.msgFilter === value));
}
msgFilters.forEach(btn => {
  btn.addEventListener('click', () => {
    setFilter(sections.dataset.filter === btn.dataset.msgFilter ? null : btn.dataset.msgFilter);
  });
});
document.querySelector('[data-clear-msg-filter]').addEventListener('click', () => setFilter(null));

/* ── Search: shows every match, even hidden or unwatched ─── */
const search  = document.querySelector('[data-msg-search]');
const results = document.querySelector('[data-search-results]');
search.addEventListener('input', () => {
  const q = search.value.trim().toLowerCase();
  results.hidden = q === '';
  sections.hidden = q !== '';
  results.querySelectorAll('li').forEach(li => {
    li.hidden = !li.querySelector('.msg-row').dataset.searchText.includes(q);
  });
});

/* ── Chats: See all / Show fewer ─────────────────────────── */
const chatList = document.querySelector('[data-chat-list]');
const seeAll   = document.querySelector('[data-see-all-chats]');
seeAll.addEventListener('click', () => {
  const expanded = chatList.dataset.expanded !== 'true';
  chatList.dataset.expanded = expanded;
  seeAll.setAttribute('aria-expanded', expanded);
  seeAll.textContent = expanded ? 'Show fewer chats' : 'See all chats';
});

/* ── Customer groups: collapse / expand jobs ─────────────── */
document.querySelectorAll('.customer-group__toggle').forEach(btn => {
  btn.addEventListener('click', () => {
    const expanded = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', expanded);
    btn.setAttribute('aria-label', btn.getAttribute('aria-label').replace(/^(Collapse|Expand)/, expanded ? 'Collapse' : 'Expand'));
  });
});

/* ── Messages menu: mark all read + boards in Messages ───── */
document.querySelector('[data-mark-all-read]').addEventListener('click', event => {
  column.querySelectorAll('.msg-dot').forEach(dot => dot.remove());
  event.target.closest('details').open = false;
  updateBell();
});

// Adding a board = watching every job on it (Angular: user setting)
document.querySelectorAll('[data-board-toggle]').forEach(box => {
  box.addEventListener('change', () => {
    document.getElementById(box.dataset.boardToggle).hidden = !box.checked;
    updateBell();
  });
});

// Close the menu on outside click
document.addEventListener('click', event => {
  document.querySelectorAll('details.menu[open]').forEach(menu => {
    if (!menu.contains(event.target)) menu.open = false;
  });
});

/* ── Links that open another pane (crumbs, record links) ─── */
document.addEventListener('click', event => {
  const opener = event.target.closest('[data-open-pane]');
  if (!opener) return;
  event.preventDefault();
  const paneId = opener.dataset.openPane;
  const row = sections.querySelector(`.msg-row[data-pane="${paneId}"]`);
  if (row) selectRow(row); else openPane(paneId);

  // Breadcrumbs narrow the roll-up to that container
  if (opener.dataset.scope) setScope(opener.dataset.scope);
});

// Prototype only: other links don't navigate
document.querySelectorAll('a.record-link:not([data-open-pane]), .thread-header__actions a, a.panel-link')
  .forEach(link => link.addEventListener('click', event => event.preventDefault()));

/* ── Roll-up: scope select (containment only) ────────────── */
const scopeSelect = document.querySelector('[data-scope-select]');
const scopeName   = document.querySelector('[data-scope-name]');

function setScope(scope) {
  scopeSelect.value = scope;
  document.querySelectorAll('.rollup [data-path]').forEach(el => {
    const path = el.dataset.path;
    el.hidden = !(path === scope || path.startsWith(scope + '/'));
  });
  // Composer posts at the level in scope
  scopeName.textContent = scopeSelect.selectedOptions[0].textContent.replace(/ \(.*\)$/, '').replace('All of ', '');
}

scopeSelect.addEventListener('change', () => setScope(scopeSelect.value));

/* ── Roll-up: By record / Timeline ───────────────────────── */
const rollup = document.querySelector('.rollup');
const viewBtns = rollup.querySelectorAll('.filter-pill[data-view]');
viewBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    rollup.dataset.view = btn.dataset.view;
    viewBtns.forEach(b => b.setAttribute('aria-pressed', b === btn));
  });
});

/* ── Composer: @ opens the mention menu ──────────────────── */
document.querySelectorAll('[data-composer]').forEach(form => {
  const input = form.querySelector('.composer__input');
  const menu  = form.querySelector('.mention-menu');

  form.addEventListener('submit', event => {
    event.preventDefault();   // would post the message
    input.value = '';
    if (menu) menu.hidden = true;
  });

  if (!menu) return;

  input.addEventListener('input', () => {
    menu.hidden = !/(^|\s)@\S*$/.test(input.value);
  });

  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') menu.hidden = true;
  });

  menu.addEventListener('click', event => {
    const option = event.target.closest('[data-insert]');
    if (!option) return;
    input.value = input.value.replace(/@\S*$/, option.dataset.insert + ' ');
    menu.hidden = true;
    input.focus();
  });
});

/* ── DM → job thread: move a message ─────────────────────── */
document.querySelectorAll('[data-move-to]').forEach(btn => {
  btn.addEventListener('click', () => {
    btn.closest('.message').classList.add('is-moved');
    document.getElementById(btn.dataset.moveTo).hidden = false;
  });
});

document.querySelectorAll('[data-dismiss-move]').forEach(btn => {
  btn.addEventListener('click', () => btn.closest('.message').classList.add('is-move-dismissed'));
});

/* ── Initial state: nothing selected (pane-none) ──────────── */
updateBell();
