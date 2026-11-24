# shared

Everything more than one page uses. See the repo README for the full layout.

- `styles/` — Platinum Core's design system (`libs/shared/styles`), copied verbatim.
  Pages link `styles/index.css`. Update by re-copying from Core.
- `components/` — the app frame and shared UI, one folder per Core component
  (app-shell, side-nav, breadcrumb-bar, entity-search, toastr, modal-shell).
  Each has its markup in `.html`, styles in `.css`, and prototype-only behavior in `.js`.
- `prototype/` — prototype-only: mock data (`data/*.csv`), loader, helpers. Never copied to Core.
