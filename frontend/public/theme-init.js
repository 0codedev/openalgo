/* Pre-paint theme & status-bar color sync (same-origin to satisfy strict CSP) */
(function () {
  try {
    var bg = {
      default: ['#0a0a0a', '#f7f7f7'],
      dracula: ['#0d0b14', '#f5f3ff'],
      teal: ['#081d25', '#ecfeff'],
      obsidian: ['#08090c', '#f5f7fb'],
      midnight: ['#0b1220', '#f1f5f9'],
    };
    var surf = localStorage.getItem('openalgo_wealthos_surface_theme') || 'default';
    if (surf && surf !== 'default') {
      document.documentElement.setAttribute('data-wealthos-surface', surf);
    }
    var raw = localStorage.getItem('theme-storage');
    var mode = 'dark';
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.state && parsed.state.mode) mode = parsed.state.mode;
    }
    document.documentElement.classList.toggle('dark', mode === 'dark');
    var pair = bg[surf] || bg.default;
    var color = mode === 'light' ? pair[1] : pair[0];
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', color);
    document.documentElement.style.colorScheme = mode === 'dark' ? 'dark' : 'light';
  } catch (e) {}
})();
