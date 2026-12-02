/* ==================================================================
   InventoryLibraryPage — prototype behavior. PROTOTYPE ONLY.
   Fills library tabs and catalogs from shared/prototype/data
   (inventory-libraries, inventory-catalogs). Tab switching only;
   hide / add / settings / delete are inert.
   ================================================================== */
MockData.ready.then(db => {
  const tabs = document.querySelector('[data-list="libraries"]');
  const catalogs = document.querySelector('[data-list="catalogs"]');
  const libraries = db.all('inventory-libraries');

  function select(library) {
    tabs.querySelectorAll('.lib-tab:not(.add)').forEach(t => t.classList.toggle('active', t.dataset.libraryId === String(library.id)));
    Proto.fill(document.querySelector('.title-row'), library);
    Proto.list(catalogs, catalogs.querySelector(':scope > template'), db.where('inventory-catalogs', 'libraryId', library.id),
      (row, catalog) => { row.href = Proto.url('inventory-catalog', { catalogId: catalog.id }); });
  }

  Proto.list(tabs, tabs.querySelector(':scope > template'), libraries, (tab, library) => {
    tab.dataset.libraryId = library.id;
    tab.addEventListener('click', () => select(library));
  });
  select(db.find('inventory-libraries', Proto.param('libraryId')) || libraries[0]);
});
