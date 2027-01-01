/* ==========================================================================
   Site Experience Controller — Shared Day/Night Theme, JA/EN i18n,
   Minimal Theme/Sky/Opening Popover, and 4-Mode Random Welcome Entrances
   ========================================================================== */

const THEME_KEY = "hokutaka_theme";
const LANG_KEY = "hokutaka_lang";
const LAST_OPENING_KEY = "hokutaka_last_opening_v1";

export const OPENING_MODES = ["curtain", "boot", "cover", "theater"];

const I18N = {
  ja: {
    "menu.theme": "Theme",
    "menu.sky": "Sky",
    "menu.opening": "Opening",
    "intro.line1": "こんにちは。",
    "intro.line2": "プログラムをかいたり、",
    "intro.line3": "らくがきをしたりします。",
    "intro.sub": "興味を持ったことを試すこと、かわいいものを描くことが好きです。",
    "about.dev": "開発",
    "about.embedded": "組み込み",
    "about.exp": "実験",
    "about.compiler": "コンパイラ",
    "about.runtime": "処理系",
    "about.likes": "好き",
    "about.touhou": "東方Project",
    "about.sketch": "らくがき",
    "works.whitebase": "Rust・C++・Assemblyなどの実装や実行経路を比較し、計算処理と技術の境界を観察する実験リポジトリ。",
    "works.cerune": "静的型付けの実験用プログラミング言語。IR・MIR・SSA・VMや複数のコード生成バックエンドを開発しています。",
    "works.docs": "ドキュメント ↗",
    "works.tint": "Ceruneのコード生成過程を可視化・観測する環境。デスクトップとブラウザから変換の流れを探れます。",
    "atelier.sketch": "らくがき",
    "atelier.archive": "イラストまとめ →",
    "atelier.music": "よく聴く音楽",
    "links.x": "日常・連絡先",
    "links.github": "コード・個人開発",
    "links.pixiv": "らくがき・イラスト",
    "links.skeb": "イラストリクエスト",
    "links.youtube": "動画",
    "links.spotify": "聴いている音楽"
  },
  en: {
    "menu.theme": "Theme",
    "menu.sky": "Sky",
    "menu.opening": "Opening",
    "intro.line1": "Hello.",
    "intro.line2": "I write programs,",
    "intro.line3": "and draw sketches.",
    "intro.sub": "I enjoy exploring things that catch my interest and drawing cute characters.",
    "about.dev": "Dev",
    "about.embedded": "Embedded",
    "about.exp": "Lab",
    "about.compiler": "Compilers",
    "about.runtime": "Runtimes",
    "about.likes": "Likes",
    "about.touhou": "Touhou Project",
    "about.sketch": "Sketching",
    "works.whitebase": "An experimental repository comparing Rust, C++, and Assembly execution paths to observe the boundary between computation and tooling.",
    "works.cerune": "An experimental statically typed programming language featuring IR, MIR, SSA, a bytecode VM, and multiple codegen backends.",
    "works.docs": "Docs ↗",
    "works.tint": "A visual environment for inspecting Cerune's compilation pipeline across desktop and browser.",
    "atelier.sketch": "Sketches",
    "atelier.archive": "Artwork archive →",
    "atelier.music": "Music on repeat",
    "links.x": "Daily & contact",
    "links.github": "Code & projects",
    "links.pixiv": "Sketches & art",
    "links.skeb": "Art commissions",
    "links.youtube": "Videos",
    "links.spotify": "What I listen to"
  }
};

function readInitialLang() {
  try {
    const q = new URLSearchParams(window.location.search).get("lang");
    if (q === "en" || q === "ja") return q;
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "en" || saved === "ja") return saved;
  } catch {
    // ignore
  }
  return "ja";
}

function readCurrentTheme() {
  return document.documentElement.getAttribute("data-theme") === "night" ? "night" : "day";
}

function pickInitialOpening(hasHashTarget) {
  try {
    const q = new URLSearchParams(window.location.search).get("welcome");
    if (q) {
      const low = q.toLowerCase();
      if (low === "none" || low === "off" || low === "skip") return "none";
      if (OPENING_MODES.includes(low)) return low;
    }
  } catch {
    // ignore
  }

  if (hasHashTarget) return "none";

  let prev = "";
  try {
    prev = sessionStorage.getItem(LAST_OPENING_KEY) || "";
  } catch {
    prev = "";
  }

  const candidates = OPENING_MODES.filter((m) => m !== prev);
  const chosen = candidates[Math.floor(Math.random() * candidates.length)] || "curtain";
  try {
    sessionStorage.setItem(LAST_OPENING_KEY, chosen);
  } catch {
    // ignore
  }
  return chosen;
}

const THEME_BTN_SVG = `
  <svg class="zs-theme-icon zs-theme-icon--moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z"/></svg>
  <svg class="zs-theme-icon zs-theme-icon--sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>
`;

export function createSiteExperience({
  hasHashTarget,
  getSkyId,
  getRuntimeInfo,
  onSelectSky,
  onWelcomeBlockingChange,
  onMenuOpenChange,
  onStartScene0,
  onOpeningReveal,
  onEnterFromTheater,
  isCompilerReady
}) {
  let lang = readInitialLang();
  let theme = readCurrentTheme();
  let currentOpening = pickInitialOpening(hasHashTarget);
  let menuOpen = false;
  let timers = [];
  let dismissFn = null;

  const stageEl = document.getElementById("zs-stage");
  const welcomeEl = document.getElementById("zs-welcome");
  const theaterBtn = document.getElementById("zs-theater-enter");
  const theaterProg = document.getElementById("zs-theater-progress");
  const popEl = document.getElementById("zs-theme-pop");
  const footEl = document.getElementById("zs-theme-foot");

  function clearTimers() {
    timers.forEach((id) => clearTimeout(id));
    timers = [];
  }

  function syncMenuState() {
    if (!popEl) return;
    const skyId = getSkyId?.() || "astrolabe";
    popEl.querySelectorAll("[data-set-theme]").forEach((btn) => {
      btn.classList.toggle("is-on", btn.getAttribute("data-set-theme") === theme);
    });
    popEl.querySelectorAll("[data-set-sky]").forEach((btn) => {
      btn.classList.toggle("is-on", btn.getAttribute("data-set-sky") === skyId);
    });
    popEl.querySelectorAll("[data-set-opening]").forEach((btn) => {
      btn.classList.toggle("is-on", btn.getAttribute("data-set-opening") === currentOpening);
    });
    if (footEl) {
      const rt = getRuntimeInfo?.();
      const skyTag = rt?.ready ? "sky.wasm" : "sky.js";
      const compTag = isCompilerReady?.() ? "compiler live" : "compiler loading";
      footEl.textContent = `cerune 0.13 · ${skyTag} · ${compTag}`;
    }
  }

  function setMenuOpen(open) {
    const prev = menuOpen;
    menuOpen = Boolean(open);
    if (popEl) popEl.hidden = !menuOpen;
    document.querySelectorAll("[data-theme-menu-btn]").forEach((btn) => {
      btn.setAttribute("aria-expanded", String(menuOpen));
    });
    if (menuOpen) syncMenuState();
    if (prev !== menuOpen) onMenuOpenChange?.(menuOpen);
  }

  function setTheme(nextTheme, persist = true) {
    theme = nextTheme === "night" ? "night" : "day";
    document.documentElement.setAttribute("data-theme", theme);
    if (theme === "night") {
      document.documentElement.style.removeProperty("--day-paper");
    }
    if (persist) {
      try { localStorage.setItem(THEME_KEY, theme); } catch { /* ignore */ }
    }
    syncMenuState();
    return theme;
  }

  function setLang(nextLang, persist = true) {
    lang = nextLang === "en" ? "en" : "ja";
    document.documentElement.lang = lang;
    const dict = I18N[lang];
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key && dict[key] !== undefined) el.textContent = dict[key];
    });
    document.querySelectorAll("[data-lang-toggle]").forEach((btn) => {
      btn.textContent = lang === "ja" ? "JA" : "EN";
      btn.setAttribute("aria-label", lang === "ja" ? "日本語（クリックで英語へ切替）" : "English (click to switch to Japanese)");
    });
    if (persist) {
      try { localStorage.setItem(LANG_KEY, lang); } catch { /* ignore */ }
    }
    return lang;
  }

  function syncTheaterScene(sceneIdx) {
    if (!stageEl || !theaterBtn) return;
    const isTheater = stageEl.getAttribute("data-theater") === "on";
    const showControls = isTheater && sceneIdx === 0;
    theaterBtn.hidden = !showControls;
    if (theaterProg) theaterProg.hidden = !showControls;
    if (isTheater && sceneIdx !== 0) {
      timers.push(setTimeout(() => {
        if (stageEl.getAttribute("data-scene") !== "0") {
          stageEl.removeAttribute("data-theater");
        }
      }, 1050));
    }
  }

  function notifyCompilerReady() {
    const bootStatus = document.getElementById("wl-boot-compiler");
    if (bootStatus) bootStatus.textContent = "ready";
    syncMenuState();
  }

  function clearWelcomeOverlay() {
    clearTimers();
    dismissFn = null;
    if (welcomeEl) {
      welcomeEl.className = "zs-welcome";
      welcomeEl.innerHTML = "";
    }
    onWelcomeBlockingChange?.(false);
  }

  function playOpening(mode, { resetToTop = false } = {}) {
    clearWelcomeOverlay();
    setMenuOpen(false);
    if (stageEl) stageEl.removeAttribute("data-theater");
    if (theaterBtn) theaterBtn.hidden = true;
    if (theaterProg) theaterProg.hidden = true;

    if (mode === "none" || !OPENING_MODES.includes(mode)) {
      return;
    }

    currentOpening = mode;
    try { sessionStorage.setItem(LAST_OPENING_KEY, mode); } catch { /* ignore */ }
    syncMenuState();

    if (resetToTop) {
      onStartScene0?.();
    }

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reducedMotion && mode !== "cover" && mode !== "theater") {
      return;
    }

    if (mode === "theater") {
      if (stageEl) stageEl.setAttribute("data-theater", "on");
      if (theaterBtn) theaterBtn.hidden = false;
      if (theaterProg) theaterProg.hidden = false;
      onWelcomeBlockingChange?.(false);
      return;
    }

    if (!welcomeEl) return;
    onWelcomeBlockingChange?.(true);
    welcomeEl.className = "zs-welcome is-blocking";

    if (mode === "curtain") {
      welcomeEl.innerHTML = `
        <div class="wl-curtain" id="wl-curtain">
          <div class="wl-curtain__top"></div>
          <div class="wl-curtain__bot"></div>
          <div class="wl-curtain__center">
            <span class="wl-eyebrow">PORTFOLIO</span>
            <h1 class="wl-title">Hokutaka</h1>
            <div class="wl-beam-track"><div class="wl-beam-fill"></div></div>
          </div>
          <span class="wl-skip-hint">click to enter</span>
        </div>
      `;
      const el = document.getElementById("wl-curtain");
      const openNow = () => {
        if (!el || el.classList.contains("is-open")) return;
        clearTimers();
        dismissFn = null;
        el.classList.add("is-open");
        welcomeEl.classList.remove("is-blocking");
        onStartScene0?.();
        onWelcomeBlockingChange?.(false);
        onOpeningReveal?.();
        timers.push(setTimeout(() => { welcomeEl.innerHTML = ""; }, 1020));
      };
      dismissFn = openNow;
      el.addEventListener("click", openNow, { once: true });
      requestAnimationFrame(() => el.classList.add("is-loading"));
      timers.push(setTimeout(openNow, 1680));
      return;
    }

    if (mode === "boot") {
      const compText = isCompilerReady?.() ? "ready" : "loading";
      const skyId = getSkyId?.() || "astrolabe";
      const rt = getRuntimeInfo?.();
      const exportCount = rt?.metadata?.exports?.length || 10;
      welcomeEl.innerHTML = `
        <div class="wl-boot" id="wl-boot">
          <div class="wl-boot__ring"></div>
          <div class="wl-boot__box">
            <div class="wl-boot__head"><span>cerune 0.13 · wasm32</span><span>hokutaka.dev</span></div>
            <div class="wl-boot__line" id="wl-bl-1"><span class="wl-boot__k">compile</span><span class="wl-boot__v">sky.ceru → sky.wasm</span><span class="wl-boot__ok">${exportCount} fn · 25 KB</span></div>
            <div class="wl-boot__line" id="wl-bl-2"><span class="wl-boot__k">mount</span><span class="wl-boot__v">cerune_compiler.wasm</span><span class="wl-boot__ok" id="wl-boot-compiler">${compText}</span></div>
            <div class="wl-boot__line" id="wl-bl-3"><span class="wl-boot__k">emit</span><span class="wl-boot__v">night_sky("${skyId}")</span><span class="wl-boot__ok">live</span></div>
          </div>
        </div>
      `;
      const el = document.getElementById("wl-boot");
      const openNow = () => {
        if (!el || el.classList.contains("is-open")) return;
        clearTimers();
        dismissFn = null;
        el.classList.add("is-pulse");
        timers.push(setTimeout(() => {
          el.classList.add("is-open");
          welcomeEl.classList.remove("is-blocking");
          onStartScene0?.();
          onWelcomeBlockingChange?.(false);
          onOpeningReveal?.();
        }, 160));
        timers.push(setTimeout(() => { welcomeEl.innerHTML = ""; }, 1040));
      };
      dismissFn = openNow;
      el.addEventListener("click", openNow, { once: true });
      timers.push(setTimeout(() => document.getElementById("wl-bl-1")?.classList.add("is-show"), 150));
      timers.push(setTimeout(() => document.getElementById("wl-bl-2")?.classList.add("is-show"), 540));
      timers.push(setTimeout(() => document.getElementById("wl-bl-3")?.classList.add("is-show"), 960));
      timers.push(setTimeout(openNow, 1720));
      return;
    }

    if (mode === "cover") {
      welcomeEl.innerHTML = `
        <div class="wl-cover" id="wl-cover">
          <div class="wl-cover__sheen"></div>
          <div class="wl-cover__top-utils">
            <button type="button" class="zs-util-btn zs-lang-btn" data-lang-toggle aria-label="言語切替">${lang === "ja" ? "JA" : "EN"}</button>
            <button type="button" class="zs-util-btn zs-theme-btn" data-theme-menu-btn aria-label="テーマと演出" aria-expanded="false" aria-controls="zs-theme-pop">${THEME_BTN_SVG}</button>
          </div>
          <div class="wl-cover__inner">
            <span class="wl-cover__top">PORTFOLIO</span>
            <h1 class="wl-cover__title">Hokutaka</h1>
            <button type="button" class="wl-enter-btn" id="wl-enter-btn"><span>Enter</span><span>→</span></button>
          </div>
        </div>
      `;
      const el = document.getElementById("wl-cover");
      const openNow = () => {
        if (!el || el.classList.contains("is-open")) return;
        setMenuOpen(false);
        dismissFn = null;
        el.classList.add("is-open");
        welcomeEl.classList.remove("is-blocking");
        onStartScene0?.();
        onWelcomeBlockingChange?.(false);
        onOpeningReveal?.();
        timers.push(setTimeout(() => { welcomeEl.innerHTML = ""; }, 960));
      };
      dismissFn = openNow;
      el.addEventListener("pointermove", (e) => {
        const px = ((e.clientX / Math.max(1, window.innerWidth)) * 100).toFixed(1);
        const py = ((e.clientY / Math.max(1, window.innerHeight)) * 100).toFixed(1);
        el.style.setProperty("--cx", `${px}%`);
        el.style.setProperty("--cy", `${py}%`);
      }, { passive: true });
      // Allow natural left-swipe page-turn on touch devices to open the Artbook Cover
      let coverTouchX = 0;
      let coverTouchY = 0;
      el.addEventListener("touchstart", (e) => {
        if (e.touches.length !== 1) return;
        coverTouchX = e.touches[0].clientX;
        coverTouchY = e.touches[0].clientY;
      }, { passive: true });
      el.addEventListener("touchend", (e) => {
        if (!coverTouchX || e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - coverTouchX;
        const dy = e.changedTouches[0].clientY - coverTouchY;
        coverTouchX = 0;
        if (dx < -44 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          openNow();
        }
      }, { passive: true });
      el.addEventListener("click", (e) => {
        if (e.target.closest(".wl-cover__top-utils")) return;
        openNow();
      });
    }
  }

  // Event wiring for theme popover, lang toggle, and theater Enter button
  document.addEventListener("click", (e) => {
    const langBtn = e.target.closest("[data-lang-toggle]");
    if (langBtn) {
      e.stopPropagation();
      setLang(lang === "ja" ? "en" : "ja", true);
      return;
    }

    const menuBtn = e.target.closest("[data-theme-menu-btn]");
    if (menuBtn) {
      e.stopPropagation();
      setMenuOpen(!menuOpen);
      return;
    }

    const setThemeBtn = e.target.closest("[data-set-theme]");
    if (setThemeBtn) {
      e.stopPropagation();
      setTheme(setThemeBtn.getAttribute("data-set-theme"), true);
      return;
    }

    const setSkyBtn = e.target.closest("[data-set-sky]");
    if (setSkyBtn) {
      e.stopPropagation();
      const skyId = setSkyBtn.getAttribute("data-set-sky");
      onSelectSky?.(skyId);
      syncMenuState();
      return;
    }

    const setOpeningBtn = e.target.closest("[data-set-opening]");
    if (setOpeningBtn) {
      e.stopPropagation();
      const mode = setOpeningBtn.getAttribute("data-set-opening");
      playOpening(mode, { resetToTop: true });
      return;
    }

    if (menuOpen && !e.target.closest("#zs-theme-pop")) {
      setMenuOpen(false);
    }
  });

  if (theaterBtn) {
    theaterBtn.addEventListener("click", () => {
      theaterBtn.hidden = true;
      onEnterFromTheater?.();
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menuOpen) {
      setMenuOpen(false);
      document.getElementById("zs-theme-btn")?.focus();
      return;
    }
    const isTyping = e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA");
    if (isTyping || menuOpen) return;

    if ((e.key === "Enter" || e.key === " ") && dismissFn) {
      e.preventDefault();
      dismissFn();
      return;
    }
    if (e.key === "Enter" && stageEl?.getAttribute("data-theater") === "on" && stageEl?.getAttribute("data-scene") === "0") {
      e.preventDefault();
      if (theaterBtn) theaterBtn.hidden = true;
      if (theaterProg) theaterProg.hidden = true;
      onEnterFromTheater?.();
    }
  });

  window.addEventListener("storage", (e) => {
    if (e.key === THEME_KEY && (e.newValue === "day" || e.newValue === "night")) {
      setTheme(e.newValue, false);
    }
    if (e.key === LANG_KEY && (e.newValue === "ja" || e.newValue === "en")) {
      setLang(e.newValue, false);
    }
  });

  // Initial sync
  setTheme(theme, false);
  setLang(lang, false);
  if (currentOpening !== "none") {
    playOpening(currentOpening, { resetToTop: false });
  }

  return {
    getTheme: () => theme,
    setTheme,
    getLang: () => lang,
    setLang,
    getOpening: () => currentOpening,
    playOpening,
    syncMenuState,
    syncTheaterScene,
    notifyCompilerReady,
    isMenuOpen: () => menuOpen
  };
}
