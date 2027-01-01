/* Shared Day/Night theme helper for Blog / Notes / Bookshelf subpages */
(function () {
  var STORAGE_KEY = "hokutaka_theme";

  function getTheme() {
    var cur = document.documentElement.getAttribute("data-theme");
    return cur === "night" ? "night" : "day";
  }

  function applyTheme(theme, persist) {
    var next = theme === "night" ? "night" : "day";
    document.documentElement.setAttribute("data-theme", next);
    if (persist) {
      try { localStorage.setItem(STORAGE_KEY, next); } catch (_) {}
    }
    document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(next === "night"));
      btn.setAttribute("title", next === "night" ? "Day テーマへ切替" : "Night テーマへ切替");
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    applyTheme(getTheme(), false);
    document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyTheme(getTheme() === "night" ? "day" : "night", true);
      });
    });
  });

  window.addEventListener("storage", function (e) {
    if (e.key === STORAGE_KEY && (e.newValue === "day" || e.newValue === "night")) {
      applyTheme(e.newValue, false);
    }
  });
})();
