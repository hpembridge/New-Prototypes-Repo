/* ============================================================
   Library Settings — behaviour
   ------------------------------------------------------------
   HTML:  library-settings.html
   CSS:   inventory.css → "Library settings — access",
          "Library settings — access aside";
          components/tooltip/tooltip.css
   JS:    this file

   Same screen shape as catalog settings: the name is the title,
   every change edits a working copy, and nothing is committed
   until Save Changes. Delete Library is the exception — it is
   confirmed and acts at once.

   Prototype-only: the mock people, groups and access data in
   inventory-data.js, and the Materials-specific Can Edit tree.
   Would become Angular: the grant row as an @for, the aside as a
   component editing a draft grant, the owner field as the team's
   user autocomplete, and Save Changes as a form submit.
   ============================================================ */
const INV = window.INVENTORY;
const SOURCE = window.LIBRARY_SETTINGS || {};
const libraryId = SOURCE.libraryId || 'lib-materials';
const backHref  = SOURCE.backHref  || 'inventory.html';

const library = INV.libraryById(libraryId);

/* A working copy of everything Save Changes commits. */
let draft = {
  name: library.name,
  access: JSON.parse(JSON.stringify(INV.loadLibraryAccess(libraryId)))
};

const templates = {
  row:       document.getElementById('accessRowTemplate'),
  person:    document.getElementById('personTemplate'),
  group:     document.getElementById('groupTemplate'),
  scopeLine: document.getElementById('scopeLineTemplate'),
  chip:      document.getElementById('principalChipTemplate'),
  option:    document.getElementById('principalOptionTemplate')
};

const saveBtn = document.getElementById('saveBtn');
const dirty = () => { saveBtn.disabled = false; };

document.querySelectorAll('[data-back]').forEach(link => { link.href = backHref; });

/* ── Principals ─────────────────────────────────────────────
   A grant names people and groups by id; both kinds resolve here. */
function principalById(id) {
  const person = INV.personById(id);
  if (person) return { kind: 'person', ...person };
  const group = INV.groupById(id);
  if (group) return { kind: 'group', ...group };
  return null;
}

function memberSummary(group) {
  const rest = group.count - group.sample.length;
  return rest > 0
    ? `${group.sample.join(', ')} and ${rest} more`
    : group.sample.join(', ');
}

/* ── Library name ──────────────────────────────────────────
   As on catalog settings: the back link, breadcrumb and browser
   title follow the field as it is typed. ------------------- */
const titleEl = document.getElementById('libraryTitle');

function renderLibraryName() {
  const name = draft.name.trim() || 'this library';
  document.getElementById('backLinkName').textContent = name;
  document.getElementById('crumbLibrary').lastChild.textContent = ' ' + name;
  document.title = `${name} — Library Settings`;
}

titleEl.value = draft.name;
titleEl.addEventListener('input', () => {
  draft.name = titleEl.value;
  titleEl.classList.remove('invalid');
  renderLibraryName();
  dirty();
});

/* ── Owner ─────────────────────────────────────────────────── */
const ownerSelect = document.getElementById('ownerSelect');

INV.PEOPLE.forEach(person => {
  ownerSelect.add(new Option(`${person.name} <${person.email}>`, person.id));
});
ownerSelect.value = draft.access.owner;

ownerSelect.addEventListener('change', () => {
  draft.access.owner = ownerSelect.value;
  dirty();
});

/* ── Scope ─────────────────────────────────────────────────
   The Can Edit tree in the aside is the source of truth for what
   a scope key is called, so the summary reads labels from it. */
const scopeTree = document.getElementById('scopeTree');
const leafBoxes   = [...scopeTree.querySelectorAll('[data-scope-leaf]')];
const parentBoxes = [...scopeTree.querySelectorAll('[data-scope-parent]')];

const labelOf = (box) => box.closest('.scope-option').querySelector('.scope-option__label').textContent;

/* 'Bookcloth > Swatches, Miscuts' for a partial catalog, 'Bookcloth'
   for a whole one, 'Endsheet' for a catalog without unit types. */
function scopeLines(scope) {
  if (scope === 'all') return ['Everything'];
  const lines = [];

  parentBoxes.forEach(parent => {
    const children = leafBoxes.filter(b => b.dataset.parent === parent.dataset.scopeParent);
    const picked = children.filter(b => scope.includes(b.value));
    if (!picked.length) return;
    lines.push(picked.length === children.length
      ? labelOf(parent)
      : `${labelOf(parent)} > ${picked.map(labelOf).join(', ')}`);
  });

  leafBoxes.filter(b => !b.dataset.parent && scope.includes(b.value))
    .forEach(b => lines.push(labelOf(b)));

  return lines;
}

/* ── Access list ───────────────────────────────────────────── */
const grantsEl = document.getElementById('accessGrants');

function principalLabel(id) {
  const p = principalById(id);
  if (p.kind === 'person') {
    const el = templates.person.content.firstElementChild.cloneNode(true);
    el.querySelector('[data-name]').textContent = p.name;
    el.querySelector('[data-email]').textContent = `<${p.email}>`;
    return el;
  }
  const el = templates.group.content.firstElementChild.cloneNode(true);
  el.querySelector('[data-name]').textContent = p.name;
  el.querySelector('[data-count]').textContent = `${p.count} Users`;
  el.querySelector('[data-members]').textContent = memberSummary(p);
  return el;
}

function renderGrants() {
  grantsEl.replaceChildren();

  draft.access.grants.forEach(grant => {
    const row = templates.row.content.firstElementChild.cloneNode(true);
    row.dataset.grant = grant.id;

    const who = row.querySelector('[data-who]');
    grant.principals.forEach(id => who.appendChild(principalLabel(id)));

    const scopeEl = row.querySelector('[data-scope]');
    scopeLines(grant.scope).forEach(text => {
      const line = templates.scopeLine.content.firstElementChild.cloneNode(true);
      line.textContent = text;
      scopeEl.appendChild(line);
    });

    row.querySelector('[data-edit]').dataset.edit = grant.id;
    row.querySelector('[data-remove]').dataset.remove = grant.id;
    grantsEl.appendChild(row);
  });
}

/* Removing a grant is staged like every other change here, so it
   does not confirm — Cancel brings it back. */
grantsEl.addEventListener('click', (e) => {
  const edit = e.target.closest('[data-edit]');
  if (edit) { openAccess(edit.dataset.edit); return; }

  const remove = e.target.closest('[data-remove]');
  if (remove) {
    draft.access.grants = draft.access.grants.filter(g => g.id !== remove.dataset.remove);
    renderGrants();
    dirty();
  }
});

document.getElementById('addAccess').addEventListener('click', () => openAccess(null));

/* ── Access aside ──────────────────────────────────────────
   Edits a draft grant: `editing` is the grant id, or null when
   adding. ------------------------------------------------- */
const accessFlyout  = document.getElementById('accessFlyout');
const searchInput   = document.getElementById('principalSearch');
const resultsEl     = document.getElementById('principalResults');
const noneEl        = document.getElementById('principalNone');
const chosenEl      = document.getElementById('principalChosen');
const accessDoneBtn = document.getElementById('accessDone');

let editing = null;
let chosen  = [];

/* Who is already covered somewhere else on the page — the owner, and
   anyone in another grant. One person or group, one grant. */
function takenBy(id) {
  if (id === draft.access.owner) return 'Owner';
  const other = draft.access.grants.find(g => g.id !== editing && g.principals.includes(id));
  return other ? 'Already has edit access' : null;
}

function renderChosen() {
  chosenEl.replaceChildren();
  chosen.forEach(id => {
    const p = principalById(id);
    const chip = templates.chip.content.firstElementChild.cloneNode(true);
    chip.querySelector('[data-chip-icon]').classList.add(p.kind === 'group' ? 'fa-users' : 'fa-user');
    chip.querySelector('[data-chip-label]').textContent =
      p.kind === 'group' ? `${p.name} (${p.count})` : p.name;
    const x = chip.querySelector('[data-chip-remove]');
    x.dataset.chipRemove = id;
    x.setAttribute('aria-label', `Remove ${p.name}`);
    chosenEl.appendChild(chip);
  });
  chosenEl.hidden = chosen.length === 0;
}

function renderResults() {
  const query = searchInput.value.trim().toLowerCase();
  resultsEl.replaceChildren();

  if (!query) {
    resultsEl.hidden = true;
    noneEl.hidden = true;
    searchInput.setAttribute('aria-expanded', 'false');
    return;
  }

  const groups = INV.GROUPS.filter(g => g.name.toLowerCase().includes(query));
  const people = INV.PEOPLE.filter(p =>
    p.name.toLowerCase().includes(query) || p.email.toLowerCase().includes(query));
  const matches = [...groups.map(g => g.id), ...people.map(p => p.id)]
    .filter(id => !chosen.includes(id));

  matches.forEach(id => {
    const p = principalById(id);
    const item = templates.option.content.firstElementChild.cloneNode(true);
    const button = item.querySelector('[data-option]');
    button.dataset.option = id;
    item.querySelector('[data-option-icon]').classList.add(p.kind === 'group' ? 'fa-users' : 'fa-user');
    item.querySelector('[data-option-name]').textContent = p.name;

    const taken = takenBy(id);
    item.querySelector('[data-option-meta]').textContent =
      taken || (p.kind === 'group' ? `${p.count} users` : p.email);
    if (taken) button.setAttribute('aria-disabled', 'true');

    resultsEl.appendChild(item);
  });

  resultsEl.hidden = matches.length === 0;
  noneEl.hidden = matches.length > 0;
  searchInput.setAttribute('aria-expanded', String(matches.length > 0));
}

function pick(id) {
  if (!chosen.includes(id)) chosen.push(id);
  searchInput.value = '';
  searchInput.classList.remove('invalid');
  renderChosen();
  renderResults();
  searchInput.focus();
}

/* Parent boxes follow their children: all → checked, some →
   indeterminate, none → clear. */
function syncParents() {
  parentBoxes.forEach(parent => {
    const children = leafBoxes.filter(b => b.dataset.parent === parent.dataset.scopeParent);
    const on = children.filter(b => b.checked).length;
    parent.checked = on === children.length;
    parent.indeterminate = on > 0 && on < children.length;
  });
}

function setScope(scope) {
  leafBoxes.forEach(b => { b.checked = scope === 'all' || scope.includes(b.value); });
  syncParents();
}

function readScope() {
  const on = leafBoxes.filter(b => b.checked).map(b => b.value);
  return on.length === leafBoxes.length ? 'all' : on;
}

scopeTree.addEventListener('change', (e) => {
  const parent = e.target.closest('[data-scope-parent]');
  if (parent) {
    leafBoxes.filter(b => b.dataset.parent === parent.dataset.scopeParent)
      .forEach(b => { b.checked = parent.checked; });
  }
  syncParents();
  scopeTree.classList.remove('invalid');
});

function openAccess(grantId) {
  editing = grantId;
  const grant = draft.access.grants.find(g => g.id === grantId);
  chosen = grant ? grant.principals.slice() : [];

  document.getElementById('accessFlyoutTitle').textContent = grant ? 'Edit Access' : 'Give Edit Access';
  accessDoneBtn.textContent = grant ? 'Save Access' : 'Give Access';

  searchInput.value = '';
  searchInput.classList.remove('invalid');
  scopeTree.classList.remove('invalid');
  setScope(grant ? grant.scope : []);
  renderChosen();
  renderResults();

  accessFlyout.classList.add('open');
  searchInput.focus();
}

function closeAccess() {
  accessFlyout.classList.remove('open');
  editing = null;
  chosen = [];
}

accessDoneBtn.addEventListener('click', () => {
  const scope = readScope();

  /* A grant needs someone to give it to and something to edit. */
  if (!chosen.length) {
    searchInput.classList.add('invalid');
    searchInput.focus();
    window.toast('Add at least one user or group.', 'error');
    return;
  }
  if (scope !== 'all' && !scope.length) {
    scopeTree.classList.add('invalid');
    window.toast('Choose what they can edit.', 'error');
    return;
  }

  const grant = draft.access.grants.find(g => g.id === editing);
  if (grant) {
    grant.principals = chosen.slice();
    grant.scope = scope;
  } else {
    draft.access.grants.push({ id: `gr-${Date.now()}`, principals: chosen.slice(), scope });
  }

  closeAccess();
  renderGrants();
  dirty();
});

accessFlyout.addEventListener('click', (e) => {
  if (e.target === accessFlyout || e.target.closest('[data-close]')) { closeAccess(); return; }

  const option = e.target.closest('[data-option]');
  if (option) {
    if (option.getAttribute('aria-disabled') !== 'true') pick(option.dataset.option);
    return;
  }

  const x = e.target.closest('[data-chip-remove]');
  if (x) {
    chosen = chosen.filter(id => id !== x.dataset.chipRemove);
    renderChosen();
    renderResults();
    searchInput.focus();
  }
});

searchInput.addEventListener('input', renderResults);

/* Enter picks the first available match; Down walks into the list,
   Up walks back to the field. Backspace in an empty field removes
   the last chip. */
accessFlyout.addEventListener('keydown', (e) => {
  const options = [...resultsEl.querySelectorAll('[data-option]:not([aria-disabled="true"])')];

  if (e.target === searchInput) {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (options.length) pick(options[0].dataset.option);
    } else if (e.key === 'ArrowDown' && options.length) {
      e.preventDefault();
      options[0].focus();
    } else if (e.key === 'Backspace' && !searchInput.value && chosen.length) {
      chosen.pop();
      renderChosen();
      renderResults();
    }
    return;
  }

  const option = e.target.closest('[data-option]');
  if (!option) return;
  const index = options.indexOf(option);
  if (e.key === 'ArrowDown') { e.preventDefault(); options[Math.min(index + 1, options.length - 1)]?.focus(); }
  else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (index <= 0) searchInput.focus(); else options[index - 1].focus();
  }
});

/* ── Delete library ────────────────────────────────────────
   Same rule as the library panel: the last library cannot go. */
const confirmModal = document.getElementById('confirmModal');
const deleteBtn = document.getElementById('deleteLibrary');

deleteBtn.disabled = INV.LIBRARIES.length === 1;
if (deleteBtn.disabled) deleteBtn.title = 'A catalog needs at least one library';

deleteBtn.addEventListener('click', () => {
  const count = library.catalogs.length;
  document.getElementById('confirmTitle').textContent = `Delete ${library.name}?`;
  document.getElementById('confirmBody').textContent =
    `${count} catalog${count === 1 ? '' : 's'} and everything recorded in ${count === 1 ? 'it' : 'them'} will be deleted. This cannot be undone.`;
  confirmModal.classList.add('open');
});

confirmModal.addEventListener('click', (e) => {
  if (e.target === confirmModal || e.target.closest('[data-close-modal]')) {
    confirmModal.classList.remove('open');
  }
});

document.getElementById('confirmDelete').addEventListener('click', () => {
  const index = INV.LIBRARIES.findIndex(l => l.id === libraryId);
  if (index > -1) INV.LIBRARIES.splice(index, 1);
  window.location.href = backHref;
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (accessFlyout.classList.contains('open')) { closeAccess(); return; }
  if (confirmModal.classList.contains('open')) confirmModal.classList.remove('open');
});

/* ── Save ──────────────────────────────────────────────────── */
saveBtn.addEventListener('click', () => {
  const name = draft.name.trim();
  /* A library with no name would be unfindable in the picker. */
  if (!name) {
    titleEl.classList.add('invalid');
    titleEl.focus();
    window.toast('Give the library a name.', 'error');
    return;
  }

  library.name = name;
  INV.saveLibraries();
  INV.saveLibraryAccess(libraryId, JSON.parse(JSON.stringify(draft.access)));

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saved';
  setTimeout(() => { saveBtn.textContent = 'Save Changes'; }, 1600);
});

renderLibraryName();
renderGrants();
