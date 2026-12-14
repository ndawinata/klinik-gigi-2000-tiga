/* Light/dark override. The inline head script prevents a flash; this file handles the control. */
(function () {
  const KEY = "color-scheme";
  const meta = document.querySelector('meta[name="color-scheme"]');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const sun = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/></svg>';
  const moon = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A7.5 7.5 0 0 1 9.5 4 6 6 0 0 0 20 14.5z"/></svg>';

  function systemDark() {
    return matchMedia("(prefers-color-scheme: dark)").matches;
  }

  function renderedDark() {
    if (!meta) return systemDark();
    if (meta.content === "dark") return true;
    if (meta.content === "light") return false;
    return systemDark();
  }

  function paintChrome() {
    if (themeColor) themeColor.content = renderedDark() ? "#10161f" : "#f7f9fd";
  }

  function apply(value) {
    if (!meta) return;
    meta.content = value === "light" || value === "dark" ? value : "light dark";
    paintChrome();
  }

  function toggle() {
    const nextDark = !renderedDark();
    if (nextDark === systemDark()) {
      try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
      apply("light dark");
      return;
    }
    const value = nextDark ? "dark" : "light";
    try { localStorage.setItem(KEY, value); } catch { /* storage blocked */ }
    apply(value);
  }

  window.themeToggle = function themeToggle() {
    return `<button type="button" class="theme-toggle icon-btn" data-theme-toggle>
      <span class="theme-when-light">${moon}<span class="vh">Gunakan tema gelap</span></span>
      <span class="theme-when-dark">${sun}<span class="vh">Gunakan tema terang</span></span>
    </button>`;
  };

  document.querySelectorAll("[data-theme-slot]").forEach((slot) => {
    slot.outerHTML = window.themeToggle();
  });

  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-theme-toggle]")) toggle();
  });

  window.addEventListener("storage", (event) => {
    if (event.key === KEY) apply(event.newValue);
  });

  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paintChrome);
  paintChrome();
})();
