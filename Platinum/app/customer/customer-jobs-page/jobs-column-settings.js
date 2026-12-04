/* ==================================================================
   ColumnVisibilitySettings — prototype behavior. PROTOTYPE ONLY.
   Same as the shipping table's toggleShipVisibility: the eye button
   flips between shown (eye) and hidden (eye-closed), and toggles a
   hide-col-<name> class on .jobs-table. Nothing is saved — a refresh
   resets to the defaults in the HTML.
   Hiding a column fires 'jobs-column:hidden' so the page can clear that
   column's filter and sort (customer-jobs-page.js).
   Angular: a visibleColumns set on CustomerJobsPage; each toggle
   adds/removes its column, and each column is an @if.
   ================================================================== */
function toggleJobsColumn(btn, col) {
  const hidden = btn.getAttribute('aria-pressed') !== 'true';
  btn.setAttribute('aria-pressed', String(hidden));
  btn.title = hidden ? 'Show' : 'Hide';
  btn.querySelector('i').className = hidden ? 'fa-regular fa-eye-closed' : 'fa-regular fa-eye';
  document.querySelector('.jobs-table').classList.toggle(`hide-col-${col}`, hidden);
  if (hidden) document.dispatchEvent(new CustomEvent('jobs-column:hidden', { detail: { col } }));
}
