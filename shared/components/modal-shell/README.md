# Modal shell

Two overlay shells, matching Platinum Core's components.

| Shell | Use for | Markup | CSS | Core source |
| --- | --- | --- | --- | --- |
| Modal (`.modal-*`) | Centered dialog: confirms, short messages | `modal.html` | Global, already loaded: `shared/styles/components/modal.css` | `libs/shared/modal/` (`<platinum-modal>`) |
| Side flyout (`.aside-*`) | Right-hand panel: create/edit forms | `side-flyout.html` | `side-flyout.css` (verbatim Core copy) | `libs/shared/side-flyout/` (`<aside-flyout>`) |

`modal-shell.js` is prototype-only behavior (Angular: the `[(open)]` / `[(asideOpen)]` binding):

- Give the overlay `id="modal-<name>"`.
- `openModal('<name>')`, `closeModal('<name>')`, `handleOverlayClick(event, '<name>')`.
- `saveModal('<name>')` closes and fires `modal:saved` (`event.detail.name`); the page shows its own toast.
- Escape closes any open overlay.

## Page setup

```html
<link rel="stylesheet" href="../../shared/styles/index.css" />
<link rel="stylesheet" href="../../shared/components/modal-shell/side-flyout.css" />
...
<script src="../../shared/components/modal-shell/modal-shell.js"></script>
```

## Migrated so far

- `job-management/modals/duplicate-job-modal` (Create / Duplicate Job) → side flyout
- `job-management/modals/create-customer-modal` → side flyout

## Still on per-prototype copies (to migrate)

- `job-management/components/modal-shell.css` + `.js` (the other 10 job-management modals)
- `jobs-dashboards/components/confirm-modal/`, `inventory/components/confirm-modal/`
- `rollout-manager/components/modal-shell/`
- `*/components/flyout/` (`.flyout-*`, the same idea as `.aside-*`)

## Flags

- `.hidden-section` means `display:none` in job-management's `job-detail.css` but `visibility:hidden` in Core's `forms.css`. The two migrated flyouts pin the job-management meaning in their own CSS.
- The side nav (z-index 1000) sits above the overlay backdrop (999), same as Core.
