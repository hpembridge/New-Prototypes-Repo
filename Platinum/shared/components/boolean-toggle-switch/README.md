# boolean-toggle-switch

Core's `<boolean-toggle-switch>` (libs/shared/boolean-toggle-switch) as static markup.

- `boolean-toggle-switch.css` — copied verbatim from Core.
- `boolean-toggle-switch.js` — prototype only: a click on the surrounding `.toggle-row` flips the switch, and the row's `.on` class follows it.

```html
<div class="toggle-row">
  <span class="toggle-label">Lamination</span>
  <label class="toggle-switch"><input type="checkbox" data-input="…" /><span class="slider"></span></label>
</div>
```

`Proto.fillInputs` sets the checkbox and the row's `.on` together.
