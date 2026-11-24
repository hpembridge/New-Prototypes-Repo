# Platinum shared styles

The design system for every Angular app in `ClientApp` (platinum and handheld).
**Code is the source of truth.** Figma mirrors these files, not the other way round.
Owner: Healey (design technologist). Ask before adding tokens or shared components.

## How it loads

`angular.json` loads **`index.css`** globally for every app. It imports, in order:

| File | Holds | Edit when |
| --- | --- | --- |
| `tokens.css` | Primitives: palette (`--color-*`), spacing (`--scale-*`), type sizes (`--fontsize-*`, `--line-height-*`), weights, radius, z-index, layout (`--container-*`, `--page-padding`, `--sidebar-*`, `--form-field-gap`). The layout tokens resize at three breakpoints: ≤1024px, default, ≥1920px | Adding a raw value the system needs |
| `themes.css` | Semantic tokens per theme: `--bg-*`, `--text-*`, `--border-*`, `--interactive-*`, `--accent-*`, `--status-*`, `--overlay-*` | Mapping meaning to primitives |
| `base.css` | Reset, `body`, links, `h1`–`h6`, type classes (`.type-*`, `.semibold`, `.uppercase`) | Rarely |
| `components/*.css` | Shared classes: buttons, forms, layouts, modal hooks, pills, tabs, widgets | Adding or changing a shared look |

Because it's global, **components never need to link these files.** Any template can use any class or token below.
Catalog with copy-paste markup: [`components.md`](./components.md).

## Rules

1. **Tokens only.** No hex, `rgb()`, or raw px for color, spacing, font size or radius. Borders may use `1px`.
2. **Semantic before primitive.** Use `--text-secondary`, not `--color-carbon-100`. Primitives are for building themes.
3. **Spacing** comes from `--scale-*` (4px steps). Space between form fields is `--form-field-gap` (24px).
4. **Type** comes from the `.type-*` classes or `--fontsize-*` + matching `--line-height-*`.
5. **No token fits?** Don't invent a value. Add a clearly labeled proposed token and flag it to the owner.
6. **Don't copy a shared class into a component file.** Component CSS outranks global CSS (Angular adds an attribute to every component selector), so a local copy silently overrides the shared one and drifts.
7. **No universal resets in component CSS** (`* { margin: 0; padding: 0 }`). They strip padding and margins from every shared class on that page. `base.css` already sets `box-sizing: border-box` everywhere and removes form-control margins.
8. **One stylesheet per component.** A component links only its own CSS file. If two components need the same rule, it belongs here (or in an Angular component), never in a stylesheet they both link.

### Class or component?

> If using it means copying more than a few lines of HTML, or any TypeScript logic, it should be a component. If it's only how one element looks, it should be a class.

- **Class** (here, in `components/`): buttons, inputs, labels, pills, tabs, section headers, layout helpers.
- **Angular component** (in `libs/shared/`): dropdowns, modal, side flyout, data table, toggle switch (`boolean-toggle-switch`), file uploader, toasts.

## Adding something

- **A token:** add the primitive to `tokens.css`, or the semantic mapping to `themes.css`. Prefer reusing an existing one.
- **A shared class:** add it to the matching `components/*.css` file (or a new file, imported in `index.css` in alphabetical order), then document it in `components.md`.
- **Prototypes** (`ClientApp/prototypes/<name>/`) link `../../libs/shared/styles/index.css` and keep their own `prototype.css` for anything new. Anything reused graduates into `components/`.

## Legacy

`apps/platinum/src/shared-element-stylings.css` was the old shared layer. It's deleted; everything in it moved to `components/`. If you see an old class, use the replacement:

| Old | Use instead |
| --- | --- |
| `.primary-button`, `.primary-button-sm` | `.btn-primary` |
| `.secondary-button` | `.btn-secondary` |
| `.primary-input` | `.form-input` |
| `.input-label-grouping` + bare `<label>` | `.form-group` + `.form-label` |
| `.primary-text-*`, `.primary-bold-text-*` | `.type-body-sm/md/lg` (+ `.semibold`) |
| `.navigation-tab-button` | `.tab-btn` in a `.tab-row` |
| `.check-subgroup`, `.boards-section` | `.form-section` |
| `.detail-edit-panel` | `.form-stack` |
| `.toggle` (CSS-only switch) | `<boolean-toggle-switch>` inside a `.toggle-row` |
| `.dj-field-error`, `.dj-invalid` | `.form-error`, `.is-invalid` (aliases still work) |
| `.status-warning-container` | `.callout .callout--warning` (old name still works) |
| `.divider-div-elem`, `.vertical-divider-div-elem` | `.separator`, `.separator--vertical` (old names still work) |
| `.text-as-button` | `.text-link` (old name still works) |
| `.add-element-rectangle-button` | `.add-row` (inventory) |
| Retired tokens (`--primary-surface-default`, `--outline-bright`, `--type-font-family-primary`, …) | Current semantic tokens; they no longer exist |

## Known gaps

- **Dark theme** (`html.dark` in `themes.css`) is unreviewed hardcoded values. **Ivory** theme is not defined.
- **Type sizes were snapped to the scale** (13px → body-sm, 14/15px → body-md, 11/9px → label). Any new size must use a `--fontsize-*` token.
- **Number inputs have no global width cap.** The old 130px `max-width` on every `input[type=number]` was removed. Size number inputs where they're used.
- Stylelint (to enforce these rules) is planned but not set up yet.
