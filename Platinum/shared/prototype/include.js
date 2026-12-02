/* ==================================================================
   Include — PROTOTYPE ONLY. Stands in for Angular component tags.

   1. Every <div data-include="path.html"></div> is replaced with the
      <body> of that file (path is relative to the page).
   2. Then the scripts listed in data-then load in order (relative to
      the page). They're the scripts that need the included markup.
   3. Then DOMContentLoaded is fired again so those scripts' init
      handlers run. Page scripts that listen for DOMContentLoaded
      should use { once: true }.

   Usage (last script in <body>):
     <script src="../../shared/prototype/include.js"
             data-then="a/a.js b/b.js"></script>

   Needs Live Server: fetch() doesn't work on file://.
   ================================================================== */
(function () {
  const thenScripts = (document.currentScript.dataset.then || '').split(/\s+/).filter(Boolean);

  async function resolveInclude(el) {
    const path = el.getAttribute('data-include');
    try {
      const res = await fetch(path);
      if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      el.replaceWith(...doc.body.childNodes);
    } catch (err) {
      console.error('[include] Could not load ' + path, err);
      el.remove();
    }
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('[include] Could not load script ' + src));
      document.body.appendChild(s);
    });
  }

  async function assemble() {
    await Promise.all([...document.querySelectorAll('[data-include]')].map(resolveInclude));
    for (const src of thenScripts) {
      try { await loadScript(src); } catch (err) { console.error(err); }
    }
    document.dispatchEvent(new Event('DOMContentLoaded'));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', assemble, { once: true });
  } else {
    assemble();
  }
})();
