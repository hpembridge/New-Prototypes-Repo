# Shared component catalog

Every class here is global (loaded by `index.css`). Use them as-is; don't redefine them in component CSS.
Need a variation? Add a modifier here rather than overriding locally.

---

## Type — `base.css`

| Class | Size / line height | Weight |
| --- | --- | --- |
| `.type-heading-h1` … `.type-heading-h6` (and `h1`–`h6`) | 60 / 48 / 40 / 32 / 24 / 20px | bold |
| `.type-body-lg` | 20 / 32 | light |
| `.type-body-md` | 16 / 24 | light |
| `.type-body-sm` | 12 / 20 | light |
| `.type-body-label` | 10 / 12 | light |
| `.semibold`, `.uppercase` | modifiers | |

```html
<p class="type-body-md semibold">Job title</p>
<span class="type-body-sm">Last modified 11/17/2026</span>
```

---

## Avatars — `components/avatars.css`

```html
<span class="avatar avatar--sales" title="Sales rep">JP</span>
```

Rounded square, 24px tall, widens to fit 2–3 initials. Role colors: `.avatar--sales`, `.avatar--billing`.

## Buttons — `components/buttons.css`

```html
<button class="btn-primary">Save</button>
<!-- Destructive confirm (delete, discard, reprint) -->
<button class="btn-primary btn-danger">Delete</button>
<button class="btn-secondary">Cancel</button>
<button class="btn-ghost"><i class="fa-regular fa-plus"></i> Add</button>
<button class="submit-btn">Submit</button>

<!-- Square icon button (28px). Always give it a title or aria-label. -->
<button class="icon-btn" title="Edit"><i class="fa-regular fa-pencil"></i></button>

<!-- Borderless icon inside text or a row -->
<button class="inline-icon-btn" aria-label="Copy"><i class="fa-regular fa-copy"></i></button>
```

```html
<!-- Full-width "+ Add" button under a list of rows -->
<button class="btn-add-sub"><i class="fa-solid fa-plus"></i> Add Insert Size</button>
```

`:disabled` is styled on all of them. `.disabled-link` disables an `<a>`.

---

### Icon buttons

```html
<button class="icon-btn" title="Edit"><i class="fa-regular fa-pen"></i></button>
<button class="icon-btn danger" title="Delete"><i class="fa-regular fa-trash-can"></i></button>
```

Add `.danger` to any icon button that deletes or removes something: it turns red on hover. `<confirmation-modal-btn-icon>` already does this.

### Text-style buttons

| Class | Use |
| --- | --- |
| `.back-link` | "Back to …" link above a page title |
| `.text-link` | Inline text that acts as a button |
| `.chip-x` | Small remove "x" on a chip |

## Callouts — `components/callouts.css`

```html
<div class="callout callout--warning">
    <p>Changes you made won't be saved.</p>
</div>
```

## Forms — `components/forms.css`

### Field

```html
<div class="form-group">
    <label class="form-label" for="po">PO Number</label>
    <input class="form-input" id="po" type="text" placeholder="e.g. WLVPO0313696">
    <p class="form-help">Optional help text</p>
    <p class="form-error">PO Number is required</p>
</div>
```

- `<select class="form-select">` gets the same look plus a chevron.
- `<textarea class="form-input">` resizes vertically.
- Invalid state: add `.is-invalid` to the input or select.
- Validation message waiting to show: add `.hidden-section` to the `.form-error`. It stays invisible but keeps its space, so fields don't jump when it appears.

### Fields from `libs/shared/special-input-elements`

These components draw the same field box as `.form-input`, so they line up with text inputs:

- `app-dropdown`, `app-searchable-dropdown`, `app-suggestion-input`: `.form-input` sits on the wrapper; `:focus-within` gives the focus border and `hasError` adds `.is-invalid`. Their option lists hover with `--bg-hover`.
- `number-input-with-arrows`: compact stepper (↑↓ on the right, 12px text). Use it in dense rows and grids. Set the increment per use with `[step]`.
- `plus-minus-number-input`: roomier stepper (− field +, 16px text). Use it where the number is the main input.
- `input-with-action-btn`: field with an attached primary button.
- Stepper buttons sit on `--bg-subtle` and hover to `--bg-subtle-hover`.

### Inline toggle (switch with its label, no border)

```html
<label class="inline-toggle">
    <boolean-toggle-switch [(ngModel)]="isRequired"></boolean-toggle-switch>
    <span>Required</span>
</label>
```

### Label with a "Required" flag

```html
<div class="form-group">
    <div class="form-label-row">
        <label class="form-label">Vendor</label>
        <span class="form-required" *ngIf="!vendorId">Required <i class="fa-solid fa-triangle-exclamation"></i></span>
    </div>
    ...
</div>
```

### Stack of fields (24px apart, `--form-field-gap`)

```html
<div class="form-stack">
    <div class="form-group">…</div>
    <div class="form-group">…</div>
</div>
```

Side flyouts already space their direct children by `--form-field-gap`.

### Rows

```html
<div class="form-row form-row-2">   <!-- or form-row-3 -->
    <div class="form-group">…</div>
    <div class="form-group">…</div>
</div>
```

### Section (labeled group of fields)

```html
<div class="form-section">
    <div class="form-section-header">
        <span>Board Details</span>
        <!-- optional actions on the right -->
        <button class="icon-btn" title="Clear"><i class="fa-regular fa-trash-can"></i></button>
    </div>
    <div class="check-grid">…</div>
</div>
```

Sections after the first get a divider above the header. Wrap fields in `.form-section-body` when they need their own 12px stack.

### Checkbox grid

```html
<div class="check-grid">   <!-- 3 columns; add check-grid-2 for 2 -->
    <label><input type="checkbox"> Perf</label>
    <label><input type="checkbox"> Drill</label>
</div>
```

### Selectable options: one look everywhere

`.check-option`, `.check-grid label` and `.toggle-row` share one set of rules in `forms.css`: bordered row, grey hover, green (success) when selected. Only the layout around them differs. Don't restyle these states in a page stylesheet.

A `.check-option` can carry a title and a sub line:

```html
<label class="check-option">
    <input type="checkbox" [checked]="isMain">
    <div class="check-option-text">
        <div class="check-option-title">Main Address</div>
        <div class="check-option-sub">Currently assigned to 123 Main St</div>
    </div>
</label>
```

### Checkbox list (one selectable row per item)

Use for pickers with a long list (vendors, contacts). Use `.check-grid` for short sets of options.

```html
<div class="check-list">
    <label class="check-option"><input type="checkbox"> Majilite</label>
    <label class="check-option"><input type="checkbox"> Ecofibers</label>
</div>
```

If the row has its own `(click)` handler that toggles the value, make it a `<div>`, not a `<label>`: a label also clicks the checkbox, so the handler runs twice.

### Row select (checkbox that selects a table row or list item)

Not an option row: no border or selected background. Put `.row-select` on the `<input>`; the cell around it keeps its own layout.

```html
<th><input type="checkbox" class="row-select" title="Select all" [checked]="allSelected" (click)="toggleAll()"></th>
...
<td><input type="checkbox" class="row-select" [checked]="selected.has(row.id)" (click)="toggleRow(row)"></td>
```

Every checkbox is teal by default (`base.css`); option rows turn green. Don't set `accent-color` or style `input[type="checkbox"]` in a page stylesheet.

### Step progress (multi-step modals and asides)

```html
<div class="steps">
    <div class="steps-row">
        <button class="step" [class.active]="tab === 'details'">Details</button>
        <button class="step" [class.active]="tab === 'billing'">
            Billing <i class="fa-solid fa-circle-exclamation step-flag" title="Required information missing"></i>
        </button>
    </div>
    <div class="steps-rail"><div class="steps-rail-fill" [style.width.%]="progress"></div></div>
</div>
<div class="step-panel" [class.active]="tab === 'details'">…</div>
```

Required field marker: `<span class="required-mark">*</span>` after the label text.

### Toggle row (on/off setting)

```html
<div class="toggle-row" [class.on]="taxExempt" (click)="taxExempt = !taxExempt">
    <span class="toggle-label">Tax Exempt</span>
    <boolean-toggle-switch [(ngModel)]="taxExempt"></boolean-toggle-switch>
</div>
```

The row is the click target and tints green when on. The switch ignores clicks inside a row (so it can't toggle twice) but stays keyboard-focusable.

### Add-on fields (revealed by a checkbox or toggle)

```html
<div class="addon-fields" *ngIf="roundedCorners">
    <label class="form-label">Corner Size</label>
    <input class="form-input" type="text">
</div>
```

---

## Lists — `components/lists.css`

### Search list (search bar, selectable rows, count footer)

```html
<div class="search-list">
    <div class="search-list-header">
        <input type="checkbox" class="row-select" title="Select all">
        <input class="form-input" placeholder="Search addresses…">
        <button class="icon-btn" title="Add address"><i class="fa-solid fa-plus"></i></button>
    </div>
    <div class="list-items">
        <div class="list-item">
            <input type="checkbox" class="row-select">
            <div class="list-item-name">Main office</div>
            <div class="list-item-value">123 Main St, Cleveland, OH</div>
            <div class="list-item-actions">
                <button class="icon-btn" title="Edit"><i class="fa-solid fa-pen"></i></button>
                <button class="icon-btn danger" title="Delete"><i class="fa-solid fa-trash-can"></i></button>
            </div>
        </div>
    </div>
    <div class="list-footer type-body-sm">3 addresses</div>
</div>
```

- Rows with `.list-item-actions` show the buttons on hover and don't highlight. Rows without actions highlight on hover.
- `.active` marks the open row (patina background, left border).
- `.search-list--stacked` puts the value under the name (customer contacts).
- Used by customer contacts, addresses, shipping accounts, customer jobs (header only) and shipping distribution (panel and header).

### Aside list (pick list in an aside)

```html
<div class="aside-search"><input class="form-input" placeholder="Search properties…"></div>
<div class="aside-list">
    <div class="aside-item">
        <div class="aside-item-name">Hotel name</div>
        <i class="fa-regular fa-chevron-right aside-item-arrow"></i>
    </div>
</div>
```

---

## Layout — `components/layouts.css`

| Class | Does |
| --- | --- |
| `.flexbox-row` | Flex row, stretches across the parent |
| `.flexbox-column` | Flex column, stretches across the parent |
| `.flexbox-row-skinny`, `.flexbox-column-skinny` | Same, without stretching |

Helpers (use these instead of `style=""`):

| Class | Does |
| --- | --- |
| `.push-right` | `margin-left: auto` — pushes the item (and what follows) to the end of the row |
| `.fill` / `.no-grow` | `flex: 1` / `flex: none` |
| `.align-center`, `.align-start` | Cross-axis alignment |
| `.justify-between`, `.justify-end`, `.justify-center` | Main-axis alignment |
| `.flex-wrap` | Let items wrap |
| `.gap-100` `.gap-200` `.gap-300` `.gap-400` `.gap-500` `.gap-600` | 4 / 8 / 12 / 16 / 20 / 24px |

Aside footer pattern (Cancel left, error pill + submit right):

```html
<div aside-footer class="flexbox-row fill">
    <button class="btn-secondary">Cancel</button>
    <div class="flexbox-row align-center gap-300 push-right">
        <div class="pill pill-warning" *ngIf="errMessage">{{errMessage}}</div>
        <button class="btn-primary">SUBMIT</button>
    </div>
</div>
```

---

### White page background

Pages are grey (`--bg-page`) by default. Put `.page-surface` on a page's outer element to make the whole content area white:

```html
<div class="help-page page-surface">…</div>
```

### Page container and separators

| Class | Does |
| --- | --- |
| `.page-container` | Centered page column, capped at `--container-workspace` |
| `.separator` / `.separator--vertical` | 1px rule below / beside a block |

## Tabs — `components/tabs.css`

```html
<div class="tab-row">
    <button type="button" class="tab-btn active" aria-pressed="true">Production</button>
    <button type="button" class="tab-btn" aria-pressed="false">Shipping</button>
</div>
```

Tabs are real `<button>`s so they work with the keyboard. `.tabs` (tab bar at workspace width) and `.tab-panel` (content under the tabs) lay out tabbed pages.

---

## Pills — `components/pills.css`

```html
<span class="pill">Draft</span>
<span class="pill pill-success">Shipped</span>
<span class="pill pill-warning">Needs review</span>
```

---

### Status dot

```html
<span class="status-dot status-dot--success"></span> Active
```

Small bordered dot beside a status word. Variants: `--success`, `--warning`, `--error`, `--info` (neutral grey with no modifier). The word next to it stays `--text-primary`; the dot carries the color.

## Modal and flyout hooks — `components/modal.css`

Content projected into the modal and side-flyout components, which their own CSS can't reach.

- `.aside-body > div` — flyout body is a column spaced by `--form-field-gap`.
- `.modal-message`, `.modal-message-strong` — body text inside a `<platinum-modal>`.
- The modal shell itself (`.modal-overlay`, `.modal-panel`, `.modal-header`, `.modal-body`, `.modal-footer`) lives here too; `<platinum-modal>` has no stylesheet of its own.
- For a colored message box inside a modal, use `.callout .callout--warning` (`callouts.css`).

---

## Widgets — `components/widgets.css`

Collapsible side cards on the job pages.

```html
<div class="widget" [class.widget--collapsed]="!open">
    <button class="widget-toggle" type="button" [attr.aria-expanded]="open" (click)="open = !open">
        <i class="fa-solid fa-chevron-right widget-toggle-icon"></i>
        <span class="widget-toggle-label">Shipping Details</span>
    </button>

    <!-- Shown when collapsed -->
    <div class="widget-rail">
        <button class="widget-rail-btn" title="Contacts"><i class="fa-regular fa-address-book"></i></button>
    </div>

    <!-- Shown when open -->
    <div class="widget-content">
        <div class="widget-section">
            <div class="widget-section-header">
                <span class="widget-section-label">Shipping notes</span>
            </div>
            …
        </div>
    </div>
</div>
```

Also available: `.widget-notes` / `.widget-note-item`, `.widget-link`, `.widget-contact-list`, `.spec-tiles` / `.spec-tile`.
