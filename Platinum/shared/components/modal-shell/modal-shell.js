/* ==================================================================
   Modal shell — prototype behavior for .modal-overlay (centered
   dialog) and .aside-overlay (side flyout).
   PROTOTYPE ONLY. In Angular this is the [(open)] / [(asideOpen)]
   binding on <platinum-modal> / <aside-flyout>.

   Each overlay has id="modal-<name>". Call from markup or scripts:
     openModal('<name>')               adds .open
     closeModal('<name>')              removes .open
     handleOverlayClick(event, '<name>')  closes on a backdrop click
     saveModal('<name>')               closes, then fires a
                                       'modal:saved' event with
                                       { detail: { name } } so the page
                                       can show its own toast
   Escape closes the open overlay.

   If a page already defines these functions (job-management's
   components/modal-shell.js does), that page's versions are kept.
   ================================================================== */
(function () {
  const overlay = name => document.getElementById('modal-' + name);

  function openModal(name) {
    const el = overlay(name);
    if (!el) return console.warn('[modal-shell] No overlay with id "modal-' + name + '"');
    el.classList.add('open');
  }

  function closeModal(name) {
    overlay(name)?.classList.remove('open');
  }

  function handleOverlayClick(event, name) {
    if (event.target === event.currentTarget) closeModal(name);
  }

  function saveModal(name) {
    closeModal(name);
    document.dispatchEvent(new CustomEvent('modal:saved', { detail: { name } }));
  }

  window.openModal = window.openModal || openModal;
  window.closeModal = window.closeModal || closeModal;
  window.handleOverlayClick = window.handleOverlayClick || handleOverlayClick;
  window.saveModal = window.saveModal || saveModal;

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    document.querySelectorAll('.modal-overlay.open[id^="modal-"], .aside-overlay.open[id^="modal-"]')
      .forEach(el => el.classList.remove('open'));
  });
})();
