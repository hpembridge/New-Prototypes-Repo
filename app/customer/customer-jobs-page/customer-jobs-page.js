/* ==================================================================
   CustomerJobsPage — prototype behavior. PROTOTYPE ONLY.
   In Angular: CustomerJobsPage (customer-jobs-page.component.ts).
   Here it reads shared/prototype/data.

   Simulated, following Core's component logic:
     • ?custId= loads the customer. A management group lists its
       properties' jobs (flag: confirm Core does the same).
     • Search: every word must appear in job #, description, production
       type, job type, notes or created date.
     • Sort: Job # / Description / Created; Job # and Created start
       descending, Description ascending (Core: toggleJobSort).
     • Production Type / Job Type filter dropdowns + removable badges.
     • Row checkboxes enable Print Job Tickets (toast only) and
       Create Shipment Tracker (opens shipment-tracker.js).
   ================================================================== */
MockData.ready.then(db => {
  const $ = sel => document.querySelector(sel);

  /* ── Load ── */
  const customer = db.find('customers', Proto.param('custId')) || db.find('customers', 10234);
  const group = customer.managementGroupId ? db.find('customers', customer.managementGroupId) : null;
  const customerIds = customer.managementGroupFlag
    ? db.where('customers', 'managementGroupId', customer.id).map(c => c.id)
    : [customer.id];
  const desc = (table, id) => (db.find(table, id) || {}).description || '';
  const jobs = db.all('jobs').filter(j => customerIds.includes(j.customerId)).map(j => ({
    ...j,
    productionType: desc('production-types', j.productionTypeId),
    jobType: desc('job-types', j.jobTypeId),
    notesText: db.where('job-notes', 'jobId', j.id).map(n => n.noteText).join(' '),
  }));

  document.title = `${customer.name} Jobs — Platinum`;
  Proto.fill($('.page-container'), { customer });
  $('[data-manage-account]').href = Proto.url('customer', { custId: customer.id });

  /* ── Breadcrumbs (Core: CustomerBreadcrumbService with the jobs route) ── */
  const crumb = name => $(`[data-crumb="${name}"]`);
  Proto.show(crumb('group'), !!group);
  if (group) {
    crumb('group').querySelector('a').href = Proto.url('customer-jobs', { custId: group.id });
    crumb('group').querySelector('.breadcrumb-bar__label').textContent = `(${group.id}) ${group.name}`;
  }
  crumb('customer').querySelector('.breadcrumb-bar__label').textContent = `(${customer.id}) ${customer.name}`;

  /* ── State ── */
  const state = { search: '', sortKey: 'id', sortDir: 'desc', filters: { productionTypeId: [], jobTypeId: [] }, checked: new Set() };
  const LOOKUP = { productionTypeId: 'production-types', jobTypeId: 'job-types' };

  const matchesSearch = job => {
    const words = state.search.toLowerCase().split(/\s+/).filter(Boolean);
    const haystack = [job.id, job.jobDescription, job.productionType, job.jobType, job.notesText, job.createdOn].join(' ').toLowerCase();
    return words.every(w => haystack.includes(w));
  };
  const matchesFilters = job => Object.entries(state.filters).every(([key, ids]) => !ids.length || ids.includes(job[key]));
  const compare = (a, b) => {
    const x = a[state.sortKey], y = b[state.sortKey];
    const c = typeof x === 'number' ? x - y : String(x).localeCompare(String(y));
    return (c || a.id - b.id) * (state.sortDir === 'asc' ? 1 : -1);
  };

  /* ── Render ── */
  const tbody = $('[data-list="jobs"]');
  const badges = $('[data-list="filterBadges"]');

  function render() {
    const shown = jobs.filter(j => matchesSearch(j) && matchesFilters(j)).sort(compare);

    Proto.list(tbody, tbody.querySelector(':scope > template'), shown, (row, job) => {
      row.querySelectorAll('[data-job-link]').forEach(a => { a.href = Proto.url('job', { jobId: job.id }); });
      // Core: the .cb-zone cell takes the click, not the checkbox itself
      const box = row.querySelector('.row-select');
      box.checked = state.checked.has(job.id);
      row.querySelector('.cb-zone').addEventListener('click', () => {
        box.checked = !box.checked;
        box.checked ? state.checked.add(job.id) : state.checked.delete(job.id);
        updateSelection(shown);
      });
      row.querySelector('.print-zone').addEventListener('click', () => Toastr.success(`Printing the job ticket for ${job.id}`));
    });

    // Result count + empty message (Core: jobResultCountLabel / emptyJobsMessage)
    const total = jobs.length;
    const resultCount = total === 0 ? '0 jobs'
      : shown.length === total ? `${total} job${total === 1 ? '' : 's'}`
      : `${shown.length} of ${total} jobs`;
    const hasSearch = !!state.search.trim();
    const hasFilters = state.filters.productionTypeId.length + state.filters.jobTypeId.length > 0;
    const emptyMessage = total === 0 ? 'No jobs found for this customer.'
      : hasSearch && hasFilters ? 'No jobs match your search and filters.'
      : hasSearch ? 'No jobs match your search.' : 'No jobs match the current filters.';
    Proto.fill($('.job-search-row'), { resultCount });
    $('#jobs-empty').textContent = emptyMessage;
    Proto.show($('#jobs-empty'), shown.length === 0);

    // Sort indicators
    document.querySelectorAll('[data-sort-th]').forEach(th => {
      const active = th.dataset.sortTh === state.sortKey;
      th.setAttribute('aria-sort', active ? (state.sortDir === 'asc' ? 'ascending' : 'descending') : 'none');
      const btn = th.querySelector('.th-sort-btn');
      btn.classList.toggle('is-active', active);
      const icon = btn.querySelector('.sort-icon');
      icon.classList.toggle('fa-sort', !active);
      icon.classList.toggle('fa-caret-up', active && state.sortDir === 'asc');
      icon.classList.toggle('fa-caret-down', active && state.sortDir === 'desc');
    });

    // Filter badges + filter buttons
    const active = Object.entries(state.filters).flatMap(([key, ids]) => ids.map(id => ({ key, id, description: desc(LOOKUP[key], id) })));
    Proto.list(badges, badges.querySelector(':scope > template'), active, (badge, f) => {
      badge.querySelector('button').addEventListener('click', () => toggleFilter(f.key, f.id));
    });
    Proto.show(badges, active.length > 0);
    Proto.show($('[data-no-filters]'), active.length === 0);
    document.querySelectorAll('[data-filter-btn]').forEach(b => b.classList.toggle('has-filter', state.filters[b.dataset.filterBtn].length > 0));
    document.querySelectorAll('[data-filter-menu] .filter-option input').forEach(input => {
      input.checked = state.filters[input.dataset.key].includes(Number(input.dataset.id));
    });

    updateSelection(shown);
  }

  function updateSelection(shown) {
    const n = state.checked.size;
    $('[data-print-selected]').disabled = n === 0;
    $('[data-create-tracker]').disabled = n === 0;
    $('#select-all').checked = shown.length > 0 && shown.every(j => state.checked.has(j.id));
  }

  function toggleFilter(key, id) {
    const list = state.filters[key];
    const i = list.indexOf(id);
    i >= 0 ? list.splice(i, 1) : list.push(id);
    render();
  }

  /* ── Wire up ── */
  const search = $('[data-job-search]');
  search.addEventListener('input', () => { state.search = search.value; Proto.show($('[data-job-search-clear]'), !!search.value); render(); });
  search.addEventListener('keydown', e => { if (e.key === 'Escape') $('[data-job-search-clear]').click(); });
  $('[data-job-search-clear]').addEventListener('click', () => { search.value = ''; state.search = ''; Proto.show($('[data-job-search-clear]'), false); render(); });

  document.querySelectorAll('[data-sort]').forEach(btn => btn.addEventListener('click', () => {
    const key = btn.dataset.sort;
    if (state.sortKey === key) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
    else { state.sortKey = key; state.sortDir = key === 'jobDescription' ? 'asc' : 'desc'; }
    render();
  }));

  // Filter dropdowns: options from the lookups that appear in this customer's jobs
  document.querySelectorAll('[data-filter-menu]').forEach(menu => {
    const key = menu.dataset.filterMenu;
    const ids = [...new Set(jobs.map(j => j[key]))];
    const options = db.all(LOOKUP[key]).filter(o => ids.includes(o.id));
    Proto.list(menu, menu.querySelector(':scope > template'), options, (label, o) => {
      const input = label.querySelector('input');
      input.dataset.key = key;
      input.dataset.id = o.id;
      input.addEventListener('change', () => toggleFilter(key, o.id));
    });
    menu.addEventListener('click', e => e.stopPropagation());
    menu.querySelector('[data-filter-clear]').addEventListener('click', () => { state.filters[key] = []; render(); });
  });
  document.querySelectorAll('[data-filter-btn]').forEach(btn => btn.addEventListener('click', e => {
    e.stopPropagation();
    const menu = $(`[data-filter-menu="${btn.dataset.filterBtn}"]`);
    const open = !menu.classList.contains('open');
    document.querySelectorAll('[data-filter-menu]').forEach(m => m.classList.remove('open'));
    document.querySelectorAll('[data-filter-btn]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    menu.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open);
  }));
  document.addEventListener('click', () => document.querySelectorAll('[data-filter-menu]').forEach(m => m.classList.remove('open')));

  $('.th-cb .cb-zone').addEventListener('click', () => {
    const selectAll = $('#select-all');
    selectAll.checked = !selectAll.checked;
    const shown = jobs.filter(j => matchesSearch(j) && matchesFilters(j));
    shown.forEach(j => selectAll.checked ? state.checked.add(j.id) : state.checked.delete(j.id));
    render();
  });
  $('[data-print-selected]').addEventListener('click', () => Toastr.success(`Printing ${state.checked.size} job ticket${state.checked.size === 1 ? '' : 's'}`));
  // Create Shipment Tracker → shipment-tracker.js, seeded with the selected rows
  $('[data-create-tracker]').addEventListener('click', () => ShipmentTracker.open([...state.checked]));
  document.addEventListener('shipment-tracker:created', () => { state.checked.clear(); render(); });

  render();
});
