/* ==================================================================
   BooleanToggleSwitch inside a .toggle-row — prototype behavior.
   PROTOTYPE ONLY. In Angular: <boolean-toggle-switch [(ngModel)]> plus
   the row's (click) and [class.on] bindings.

   Markup (Core's boolean-toggle-switch.html):
     <div class="toggle-row">
       <span class="toggle-label">…</span>
       <label class="toggle-switch"><input type="checkbox" /><span class="slider"></span></label>
     </div>
   Clicking anywhere on the row flips the switch; .on follows it.
   ================================================================== */
(function () {
  document.addEventListener('click', e => {
    const row = e.target.closest('.toggle-row');
    const input = row?.querySelector('.toggle-switch input');
    if (!input || e.target.closest('.toggle-switch')) return;
    input.checked = !input.checked;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  document.addEventListener('change', e => {
    if (!e.target.matches('.toggle-switch input')) return;
    e.target.closest('.toggle-row')?.classList.toggle('on', e.target.checked);
  });
})();
