/* ==================================================================
   ShipmentTrackerFlyout — prototype behavior. PROTOTYPE ONLY.
   New work (bulk-add version), not Core's tracker aside.
   In Angular: trackerJobs, hostId and the pending review become
   component state; lookupJob() is the API call that resolves pasted
   job numbers; the job list is a @for over trackerJobs filtered by
   the search query.

   Data: shared/prototype/data (jobs, customers). "Current customer"
   is the page's customer (?custId=); for a management group, its
   properties' jobs count as current too.

   Opened by customer-jobs-page.js: ShipmentTracker.open(jobIds).
   Fires 'shipment-tracker:created' on submit.
   ================================================================== */
window.ShipmentTracker = { open: () => {} };

MockData.ready.then(db => {
  const $ = id => document.getElementById(id);
  const current = db.find('customers', Proto.param('custId')) || db.find('customers', 10234);
  const currentIds = current.managementGroupFlag
    ? db.where('customers', 'managementGroupId', current.id).map(c => c.id).concat(current.id)
    : [current.id];
  const label = c => `(${c.id}) ${c.name}`;

  document.querySelectorAll('[data-st="currentName"]').forEach(el => { el.textContent = label(current); });
  document.querySelectorAll('[data-st="currentShortName"]').forEach(el => { el.textContent = current.name; });

  const st = {
    name: $('st-name'), entry: $('st-entry'), paste: $('st-paste'), pasteCount: $('st-paste-count'),
    pasteAdd: $('st-paste-add'), pasteActions: $('st-paste-actions'), review: $('st-review'),
    multi: $('st-multi'), noticeMulti: $('st-notice-multi'), noticeSingle: $('st-notice-single'),
    hostReview: $('st-host-review'), toggleReady: $('st-toggle-ready'), toggleOther: $('st-toggle-other'),
    reviewAdd: $('st-review-add'), hostBar: $('st-host-bar'), hostName: $('st-host-name'),
    hostMeta: $('st-host-meta'), hostEdit: $('st-host-edit'), hostBarSelect: $('st-host-bar-select'),
    search: $('st-job-search'), list: $('st-job-list'), empty: $('st-job-empty'),
    noMatch: $('st-job-nomatch'), submit: $('st-submit'), template: $('trackerJobTemplate'),
  };
  let trackerJobs = [];   // [{ number, name, customerId, customer }]
  let hostId = current.id;
  let pending = null;     // { ready, other, missing, dupes } while reviewing

  /* A job's "customer" for hosting purposes: the current customer when
     it belongs to the page's customer (or one of its properties). */
  function lookupJob(number) {
    const job = db.find('jobs', number);
    if (!job) return null;
    const owner = db.find('customers', job.customerId);
    const isCurrent = currentIds.includes(owner.id);
    return { number: String(job.id), name: job.jobDescription,
      customerId: isCurrent ? current.id : owner.id, customer: isCurrent ? current.name : owner.name };
  }

  const parseNumbers = text => [...new Set(text.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean))];
  const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');

  /* Host options: the current customer + every other customer on the tracker or under review. */
  function fillHostOptions(select, jobs) {
    const ids = [current.id, ...new Set(jobs.map(j => j.customerId).filter(id => id !== current.id))];
    select.replaceChildren(...ids.map(id => {
      const c = db.find('customers', id);
      return new Option(label(c) + (id === current.id ? ' · current' : ''), id);
    }));
    select.value = hostId;
  }

  /* ── Open / close ── */
  function open(jobIds) {
    trackerJobs = jobIds.map(id => lookupJob(id)).filter(Boolean);
    hostId = current.id;
    pending = null;
    st.name.value = '';
    st.paste.value = '';
    st.search.value = '';
    showEntry();
    updatePasteCount();
    renderJobs();
    openModal('shipmentTracker');
    st.name.focus();
  }
  window.ShipmentTracker.open = open;

  /* ── BulkJobEntry ── */
  function updatePasteCount() {
    const n = parseNumbers(st.paste.value).length;
    st.pasteCount.textContent = plural(n, 'job number');
    st.pasteAdd.disabled = n === 0;
    st.pasteActions.hidden = st.paste.value.trim() === '';
  }
  st.paste.addEventListener('input', updatePasteCount);
  $('st-paste-clear').addEventListener('click', () => { st.paste.value = ''; updatePasteCount(); st.paste.focus(); });

  function showEntry() {
    st.multi.hidden = true;
    st.review.hidden = true;
    st.entry.hidden = false;
  }

  // "Add All": add straight away when every number is the current customer's,
  // new to the tracker and found; otherwise show the review
  st.pasteAdd.addEventListener('click', () => {
    const result = { ready: [], other: [], missing: [], dupes: [] };
    parseNumbers(st.paste.value).forEach(number => {
      if (trackerJobs.some(j => j.number === number)) { result.dupes.push(number); return; }
      const job = lookupJob(number);
      if (!job) result.missing.push(number);
      else if (job.customerId === current.id) result.ready.push(job);
      else result.other.push(job);
    });
    if (!result.other.length && !result.missing.length && !result.dupes.length) {
      addJobs(result.ready);
      Toastr.success('Added ' + plural(result.ready.length, 'job'));
      st.paste.value = '';
      updatePasteCount();
      return;
    }
    pending = result;
    showReview();
  });

  /* ── BulkJobReview ── */
  function setSummaryRow(id, count, detail) {
    const row = $(id);
    row.hidden = count === 0;
    row.querySelector('[data-count]').textContent = count;
    const d = row.querySelector('[data-detail]');
    if (d) d.textContent = detail;
  }

  function showReview() {
    const byCustomer = {};
    pending.other.forEach(j => { byCustomer[j.customer] = (byCustomer[j.customer] || 0) + 1; });
    const otherDetail = Object.entries(byCustomer).map(([c, n]) => n + ' · ' + c).join(', ');

    setSummaryRow('st-sum-ready', pending.ready.length, '');
    setSummaryRow('st-sum-other', pending.other.length, otherDetail);
    setSummaryRow('st-sum-missing', pending.missing.length, pending.missing.join(', ') + ' — won’t be added');
    setSummaryRow('st-sum-dupe', pending.dupes.length, pending.dupes.join(', ') + ' — skipped');

    st.multi.hidden = pending.other.length === 0;
    fillHostOptions(st.hostReview, trackerJobs.concat(pending.other));
    st.toggleReady.checked = true;
    st.toggleOther.checked = true;
    updateReviewAdd();
    updateHostNotice();

    st.entry.hidden = true;
    st.review.hidden = false;
  }

  const selectedFromReview = () => [
    ...(st.toggleReady.checked ? pending.ready : []),
    ...(st.toggleOther.checked ? pending.other : []),
  ];

  function updateReviewAdd() {
    const n = selectedFromReview().length;
    st.reviewAdd.textContent = 'Add ' + n;
    st.reviewAdd.disabled = n === 0;
  }

  // Swap notice variants in place (visibility, not display, so the
  // shared grid cell keeps the taller variant's height)
  function updateHostNotice() {
    const multi = st.toggleOther.checked;
    st.noticeMulti.classList.toggle('is-inactive', !multi);
    st.noticeSingle.classList.toggle('is-inactive', multi);
    st.noticeMulti.setAttribute('aria-hidden', String(!multi));
    st.noticeSingle.setAttribute('aria-hidden', String(multi));
    st.hostReview.disabled = !multi;
  }

  st.toggleReady.addEventListener('change', updateReviewAdd);
  st.toggleOther.addEventListener('change', () => { updateReviewAdd(); updateHostNotice(); });
  $('st-review-edit').addEventListener('click', () => { pending = null; showEntry(); st.paste.focus(); });

  st.reviewAdd.addEventListener('click', () => {
    const jobs = selectedFromReview();
    const total = pending.ready.length + pending.other.length + pending.missing.length + pending.dupes.length;
    const notAdded = total - jobs.length;
    if (st.toggleOther.checked && pending.other.length) hostId = Number(st.hostReview.value);
    addJobs(jobs);
    Toastr.success('Added ' + plural(jobs.length, 'job') + (notAdded ? ' · ' + notAdded + ' not added' : ''));
    pending = null;
    st.paste.value = '';
    updatePasteCount();
    showEntry();
  });

  /* ── TrackerHostBar ── */
  $('st-host-change').addEventListener('click', () => {
    st.hostEdit.hidden = !st.hostEdit.hidden;
    fillHostOptions(st.hostBarSelect, trackerJobs);
    if (!st.hostEdit.hidden) st.hostBarSelect.focus();
  });
  st.hostBarSelect.addEventListener('change', () => {
    hostId = Number(st.hostBarSelect.value);
    st.hostEdit.hidden = true;
    renderJobs();
  });

  /* ── TrackerJobList ── */
  function addJobs(jobs) {
    jobs.forEach(job => { if (!trackerJobs.some(j => j.number === job.number)) trackerJobs.push(job); });
    renderJobs();
  }

  function renderJobs() {
    const q = st.search.value.trim().toLowerCase();
    st.list.replaceChildren();
    let shown = 0;
    trackerJobs.forEach(job => {
      const hay = (job.number + ' ' + job.name + ' ' + job.customer).toLowerCase();
      if (q && !hay.includes(q)) return;
      shown++;
      const row = st.template.content.firstElementChild.cloneNode(true);
      row.querySelector('[data-job-number]').textContent = job.number;
      const name = row.querySelector('[data-job-name]');
      name.textContent = job.name;
      name.title = job.name;
      // Customer pill marks jobs that aren't from the hosting customer
      const tag = row.querySelector('[data-job-customer]');
      tag.hidden = job.customerId === hostId;
      tag.textContent = job.customer;
      const remove = row.querySelector('[data-job-remove]');
      remove.setAttribute('aria-label', 'Remove job ' + job.number);
      remove.addEventListener('click', () => {
        trackerJobs = trackerJobs.filter(j => j.number !== job.number);
        renderJobs();
      });
      st.list.appendChild(row);
    });

    st.empty.hidden = trackerJobs.length > 0;
    st.noMatch.hidden = !(trackerJobs.length && q && shown === 0);
    st.noMatch.querySelector('[data-query]').textContent = st.search.value.trim();

    // Host bar only matters once jobs span more than one customer
    const spansCustomers = trackerJobs.some(j => j.customerId !== current.id);
    if (!spansCustomers) { hostId = current.id; st.hostEdit.hidden = true; }
    const others = trackerJobs.filter(j => j.customerId !== hostId);
    const otherCustomers = new Set(others.map(j => j.customerId));
    st.hostBar.hidden = !spansCustomers;
    st.hostName.textContent = label(db.find('customers', hostId));
    st.hostMeta.textContent = 'Includes ' + plural(others.length, 'job') + ' from ' + plural(otherCustomers.size, 'other customer');

    st.submit.disabled = trackerJobs.length === 0;
  }
  st.search.addEventListener('input', renderJobs);

  /* ── Submit ── */
  st.submit.addEventListener('click', () => {
    const name = st.name.value.trim() || 'Untitled tracker';
    const where = hostId === current.id ? '' : ' under ' + label(db.find('customers', hostId));
    Toastr.success('Created “' + name + '” with ' + plural(trackerJobs.length, 'job') + where);
    document.dispatchEvent(new CustomEvent('shipment-tracker:created'));
    closeModal('shipmentTracker');
  });
});
