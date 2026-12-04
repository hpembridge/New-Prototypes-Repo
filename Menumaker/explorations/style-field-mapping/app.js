/* ==========================================================
   Style → Library Field Mapping — prototype interactions
   ----------------------------------------------------------
   All structure lives in index.html. This file only handles:
   - drag and drop (library/tray → row, row → row, row → trash)
   - the insertion marker
   - library search
   - prefix/field match check
   - generic style picker + inherited (mirrored) rows
   - reset
   In Angular this maps to CDK drag-drop with connected lists.
   ========================================================== */

const app = document.querySelector('.mapping-app');
const mapping = document.querySelector('.style-mapping');
const trash = document.getElementById('trash');
const search = document.getElementById('library-search');
const libraryEmpty = document.getElementById('library-empty');
const resetButton = document.getElementById('reset-button');
const markerTemplate = document.getElementById('tpl-drop-marker');
const stringTemplate = document.getElementById('tpl-string-chip');
const inheritedTemplate = document.getElementById('tpl-inherited-row');

const GROUP_PREFIXES = { dessert: 'DESSERT', cocktail: 'COCKTAIL', wine: 'WINE' };
const EDITABLE_ROW = '.char-row:not(.char-row--mirror)';

/* Library field names, read from the panel markup */
const libraryFields = new Map(
  [...document.querySelectorAll('.library-panel .chip--field')].map((chip) => [chip.dataset.field, chip.textContent.trim()])
);

/* Snapshot each group's style list so Reset restores the GREP-derived starting state */
const initialGroups = new Map(
  [...document.querySelectorAll('.item-group__styles')].map((list) => [list, list.innerHTML])
);

const marker = markerTemplate.content.firstElementChild.cloneNode(true);
let drag = null; // { chip, fromRow }

/* ==========================================================
   Drag and drop
   ========================================================== */

app.addEventListener('dragstart', (event) => {
  const chip = event.target.closest('.chip[draggable="true"]');
  if (!chip || chip.closest('.char-row--mirror')) return;
  drag = { chip, fromRow: chip.closest('.char-row') };
  event.dataTransfer.effectAllowed = drag.fromRow ? 'move' : 'copy';
  event.dataTransfer.setData('text/plain', chip.dataset.field || chip.dataset.char || 'string');
  requestAnimationFrame(() => drag?.fromRow && chip.classList.add('chip--dragging'));
});

app.addEventListener('dragend', () => {
  drag?.chip.classList.remove('chip--dragging');
  clearDropState();
  drag = null;
});

function clearDropState() {
  marker.remove();
  document.querySelectorAll('.char-row--drag-over').forEach((row) => row.classList.remove('char-row--drag-over'));
  trash.classList.remove('trash--active');
}

/* Rows are matched by delegation so rows added later work too */
mapping.addEventListener('dragover', (event) => {
  const row = event.target.closest(EDITABLE_ROW);
  if (!drag || !row) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = drag.fromRow ? 'move' : 'copy';
  document.querySelectorAll('.char-row--drag-over').forEach((r) => r !== row && r.classList.remove('char-row--drag-over'));
  row.classList.add('char-row--drag-over');
  row.insertBefore(marker, insertionPoint(row, event.clientX, event.clientY));
});

mapping.addEventListener('dragleave', (event) => {
  const row = event.target.closest(EDITABLE_ROW);
  if (row && !row.contains(event.relatedTarget)) {
    row.classList.remove('char-row--drag-over');
    marker.remove();
  }
});

mapping.addEventListener('drop', (event) => {
  const row = event.target.closest(EDITABLE_ROW);
  if (!drag || !row) return;
  event.preventDefault();
  const placed = drag.fromRow ? drag.chip : copyFromSource(drag.chip);
  if (marker.parentElement === row) row.insertBefore(placed, marker);
  else row.append(placed);
  clearDropState();
  placed.querySelector('.chip__input')?.focus();
  refresh();
});

/** The chip the dragged item should land before (null = end of row). Never before the locked field. */
function insertionPoint(row, x, y) {
  const chips = [...row.querySelectorAll(':scope > .chip')].filter((c) => c !== drag.chip);
  for (const chip of chips) {
    if (chip.classList.contains('chip--locked')) continue;
    const box = chip.getBoundingClientRect();
    const sameLine = y >= box.top - 4 && y <= box.bottom + 4;
    if ((sameLine && x < box.left + box.width / 2) || y < box.top - 4) return chip;
  }
  return null;
}

/** Library and tray chips are copied; the string variable becomes an editable chip. */
function copyFromSource(source) {
  if (source.dataset.kind === 'string') {
    return stringTemplate.content.firstElementChild.cloneNode(true);
  }
  const copy = source.cloneNode(true);
  copy.hidden = false;
  copy.classList.remove('chip--dragging');
  copy.setAttribute('draggable', 'true');
  return copy;
}

/* ---------- Trash ---------- */

trash.addEventListener('dragover', (event) => {
  if (!drag?.fromRow) return; // only chips already in a row can be removed
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  trash.classList.add('trash--active');
});

trash.addEventListener('dragleave', () => trash.classList.remove('trash--active'));

trash.addEventListener('drop', (event) => {
  if (!drag?.fromRow) return;
  event.preventDefault();
  drag.chip.remove();
  clearDropState();
  refresh();
});

/* String chips: keep mirrors in sync while typing */
mapping.addEventListener('input', (event) => {
  if (event.target.matches('.chip__input')) syncMirrors();
});

/* ==========================================================
   Generic style picker + inherited rows
   ----------------------------------------------------------
   A prefixed group can opt into a generic (unprefixed) style.
   The added row is a read-only mirror of the General row, so
   the generic style is only edited in one place.
   ========================================================== */

mapping.addEventListener('click', (event) => {
  const toggle = event.target.closest('.generic-picker__toggle');
  if (toggle) {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    closePickers();
    if (open) openPicker(toggle);
    return;
  }

  const option = event.target.closest('.generic-picker__option');
  if (option) {
    const group = option.closest('.item-group');
    addInheritedRow(group, option.dataset.style);
    closePickers();
    refresh();
    return;
  }

  const remove = event.target.closest('[data-action="remove-inherited"]');
  if (remove) {
    remove.closest('.style-row--inherited').remove();
    refresh();
  }
});

document.addEventListener('click', (event) => {
  if (!event.target.closest('.generic-picker')) closePickers();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closePickers();
});

function openPicker(toggle) {
  const group = toggle.closest('.item-group');
  const menu = document.getElementById(toggle.getAttribute('aria-controls'));
  const used = stylesUsedIn(group);
  menu.querySelectorAll('.generic-picker__option').forEach((option) => {
    option.disabled = used.has(option.dataset.style);
  });
  toggle.setAttribute('aria-expanded', 'true');
  menu.hidden = false;
  menu.querySelector('.generic-picker__option:not(:disabled)')?.focus();
}

function closePickers() {
  document.querySelectorAll('.generic-picker__toggle[aria-expanded="true"]').forEach((toggle) => {
    toggle.setAttribute('aria-expanded', 'false');
    document.getElementById(toggle.getAttribute('aria-controls')).hidden = true;
  });
}

/** Base style names a group already covers (its own prefixed styles + inherited ones). */
function stylesUsedIn(group) {
  return new Set([...group.querySelectorAll('.style-row')].map((row) => baseName(row)));
}

function addInheritedRow(group, styleName) {
  const row = inheritedTemplate.content.firstElementChild.cloneNode(true);
  row.dataset.style = styleName;
  row.dataset.group = group.dataset.group;
  row.dataset.inherits = styleName;
  row.querySelector('.style-row__inherited-name').textContent = styleName;
  row.querySelector('.char-row').setAttribute('aria-label', `Linked to generic ${styleName}, edit it in General`);
  group.querySelector('.item-group__styles').append(row);
}

/** Copy each General row's chips into the rows that inherit it, read-only. */
function syncMirrors() {
  document.querySelectorAll('.style-row--inherited').forEach((row) => {
    const source = document.querySelector(`.item-group[data-group="general"] .style-row[data-style="${row.dataset.inherits}"] .char-row`);
    const mirror = row.querySelector('.char-row--mirror');
    mirror.textContent = '';
    if (!source) return;
    source.querySelectorAll(':scope > .chip').forEach((chip) => {
      const copy = chip.cloneNode(true);
      copy.removeAttribute('draggable');
      copy.classList.remove('chip--dragging');
      const input = copy.querySelector('.chip__input');
      if (input) {
        input.value = chip.querySelector('.chip__input').value;
        input.readOnly = true;
        input.tabIndex = -1;
      }
      mirror.append(copy);
    });
  });
}

/* ==========================================================
   Library search
   ========================================================== */

search.addEventListener('input', () => {
  const query = search.value.trim().toLowerCase();
  let visible = 0;
  document.querySelectorAll('.field-group').forEach((group) => {
    let groupVisible = 0;
    group.querySelectorAll('.chip').forEach((chip) => {
      const match = chip.textContent.toLowerCase().includes(query);
      chip.hidden = !match;
      if (match) groupVisible += 1;
    });
    group.hidden = groupVisible === 0;
    visible += groupVisible;
  });
  libraryEmpty.hidden = visible > 0;
});

/* ==========================================================
   Prefix / field match check
   Style name minus its group prefix must equal a library field.
   ========================================================== */

function baseName(styleRow) {
  const prefix = GROUP_PREFIXES[styleRow.dataset.group];
  const style = styleRow.dataset.style;
  return prefix && !styleRow.dataset.inherits ? style.replace(new RegExp(`^${prefix}\\s+`), '') : style;
}

function updateMatchStatus() {
  document.querySelectorAll('.style-row:not(.style-row--inherited)').forEach((styleRow) => {
    const base = baseName(styleRow);
    const fieldKey = base.toLowerCase();
    const status = styleRow.querySelector('.match-status');
    const ok = libraryFields.has(fieldKey);
    status.textContent = ok ? `Matches ${libraryFields.get(fieldKey)}` : `No library field “${base}”`;
    status.classList.toggle('match-status--ok', ok);
    status.classList.toggle('match-status--warn', !ok);
  });
}

/* ==========================================================
   Reset + refresh
   ========================================================== */

function refresh() {
  syncMirrors();
  updateMatchStatus();
}

resetButton.addEventListener('click', () => {
  initialGroups.forEach((html, list) => { list.innerHTML = html; });
  closePickers();
  refresh();
});

refresh();
