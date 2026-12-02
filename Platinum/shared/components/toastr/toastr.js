/* ==================================================================
   Toastr — prototype behavior. PROTOTYPE ONLY.
   Angular: ToastrMessageService (libs/shared/toastr) +
   <toastr-success-message> / -error- / -warning- in app.component.html.

   Markup: the <template id="toastr-template"> inside .global-toastr in
   each page's app shell (see shared/components/app-shell/app-shell.html).

   Toastr.success('Job created')
   Toastr.error('Could not save', 'Error')
   Toastr.warning('Missing PO number')
   ================================================================== */
(function () {
  const DURATION_MS = 4000;

  function show(type, message, title) {
    const host = document.querySelector('.global-toastr');
    const template = document.getElementById('toastr-template');
    if (!host || !template) return console.warn('[toastr] No .global-toastr / #toastr-template on this page');

    const toast = template.content.firstElementChild.cloneNode(true);
    toast.classList.add('toastr-' + type);
    toast.querySelector('.toastr-title').textContent = title || '';
    toast.querySelector('.toastr-title').hidden = !title;
    toast.querySelector('.toastr-text').textContent = message;
    toast.querySelector('.toastr-dismiss').addEventListener('click', () => toast.remove());
    host.appendChild(toast);
    setTimeout(() => toast.remove(), DURATION_MS);
  }

  window.Toastr = {
    success: (message, title) => show('success', message, title),
    error: (message, title) => show('error', message, title),
    warning: (message, title) => show('warning', message, title),
  };

  /* Flyouts and modals report saves (shared/components/modal-shell).
     The create flyouts toast here; pages toast their own asides. */
  const SAVED = { duplicateJob: 'Job created', createCustomer: 'Customer created' };
  document.addEventListener('modal:saved', event => {
    const message = SAVED[event.detail.name];
    if (message) window.Toastr.success(message);
  });
})();
