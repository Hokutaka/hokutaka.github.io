/* ==========================================================================
   cerune/os — Real Micro-OS (Bootloader, Real Cerune Wasm Kernel, VFS,
   Bottom Taskbar + Start Menu, Real Shutdown/Reboot/Sleep, Resizable
   Windows, System Monitor, Files, Notepad, Studio, Terminal & Mascot)
   Lazily loaded only when launched from the hidden Cerune Shell (`startx`).
   ========================================================================== */

import {
  loadCeruneCompiler,
  compileLiveTarget,
  getRawEmit,
  emitCustomRaw,
  executeLive,
  getEditableSource,
  applyCustomSource,
  resetCustomSource,
  isCompilerReady
} from "./cerune-live.js";

const VFS_STORAGE_KEY = "cerune_os_memfs_v1";
const STUDIO_TARGETS = ["wat", "qbe", "asm", "llvm", "c", "vm", "lir", "obj", "hir", "mir", "ssa"];

const DEFAULT_VFS_FILES = {
  "/home/cat/readme.txt": [
    "cerune/os 0.13 (Airy Glass)",
    "──────────────────────────────",
    "興味を持ったことを試すこと、かわいいものを描くことが好きです。",
    "",
    "開発: Web / 組み込み / 3D・CAD",
    "実験: コンパイラ / 処理系 / Wasm",
    "好き: FF14 / 東方Project / らくがき",
    "",
    "Tip: /home/cat/src/*.ceru は Cerune Studio や Terminal の",
    "     `cerunec` コマンドで本物の Wasm コンパイラで実行できます。"
  ].join("\n"),
  "/home/cat/works.txt": [
    "Whitebase  https://github.com/Hokutaka/Whitebase",
    "Cerune     https://github.com/Cerune-Lang/Cerune",
    "Tint*      https://github.com/Cerune-Lang/Tint-St"
  ].join("\n"),
  "/home/cat/notes/memo.txt": [
    "# scratch memo",
    "このファイルはブラウザ内の仮想FS (memfs) に保存され、",
    "OSを再起動 (reboot) しても内容が保持されます。",
    "",
    "- `ps` / `kill 5` でマスコットデーモンを制御可能",
    "- `sleep` でロックスクリーン、`reboot` でEFIから再起動"
  ].join("\n"),
  "/home/cat/src/sky.ceru": "",
  "/home/cat/src/fibonacci.ceru": [
    "fn fib(n: i64) -> i64 {",
    "    if n <= 1 { return n; }",
    "    return fib(n - 1) + fib(n - 2);",
    "}",
    "print(fib(10));"
  ].join("\n"),
  "/home/cat/src/factorial.ceru": [
    "fn fact(n: i64) -> i64 {",
    "    if n <= 1 { return 1; }",
    "    return n * fact(n - 1);",
    "}",
    "print(fact(8));"
  ].join("\n"),
  "/home/cat/src/constellation.ceru": [
    "fn sum_squares(n: i64) -> i64 {",
    "    let mut sum: i64 = 0;",
    "    let mut i: i64 = 1;",
    "    while i <= n {",
    "        sum = sum + i * i;",
    "        i = i + 1;",
    "    }",
    "    return sum;",
    "}",
    "print(sum_squares(12));"
  ].join("\n")
};

const MASCOT_CUTS = {
  paces: {
    src: "./assets/sprites/paces.webp",
    cols: 4,
    rows: 2,
    t: [3, 3, 3, 3, 3, 3, 3],
    baseRate: 0.78,
    walkSpeed: 28,
    footShadows: [
      { cx: 0.545, rx: 0.220 },
      { cx: 0.521, rx: 0.096 },
      { cx: 0.540, rx: 0.100 },
      { cx: 0.624, rx: 0.086 },
      { cx: 0.534, rx: 0.220 },
      { cx: 0.521, rx: 0.099 },
      { cx: 0.549, rx: 0.096 }
    ]
  },
  steps: {
    src: "./assets/sprites/walk.webp",
    cols: 3,
    rows: 2,
    t: [4, 4, 4, 4, 4, 4],
    baseRate: 0.82,
    walkSpeed: 0,
    footShadows: [
      { cx: 0.438, rx: 0.113 },
      { cx: 0.423, rx: 0.085 },
      { cx: 0.435, rx: 0.085 },
      { cx: 0.505, rx: 0.085 },
      { cx: 0.496, rx: 0.085 },
      { cx: 0.491, rx: 0.085 }
    ]
  }
};

let activeInstance = null;

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function loadImg(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function ensureStylesheet() {
  if (document.getElementById("cos-stylesheet")) return Promise.resolve();
  return new Promise((resolve) => {
    const link = document.createElement("link");
    link.id = "cos-stylesheet";
    link.rel = "stylesheet";
    link.href = "./assets/css/cerune-os.css";
    link.onload = () => resolve();
    link.onerror = () => resolve();
    document.head.appendChild(link);
  });
}

function formatClockHM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function formatClockHMS() {
  const d = new Date();
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
}

function formatDateYMD() {
  const d = new Date();
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;
}

/* ---------- Persistent Virtual Filesystem (`memfs`) ---------- */
function createMemFS(getProcSnapshot) {
  let files = {};
  let dirs = new Set(["/", "/home", "/home/cat", "/home/cat/src", "/home/cat/notes", "/proc"]);
  const listeners = new Set();

  function notify() {
    listeners.forEach((fn) => { try { fn(); } catch (_) {} });
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function load() {
    files = { ...DEFAULT_VFS_FILES, "/home/cat/src/sky.ceru": getEditableSource() };
    try {
      const saved = JSON.parse(localStorage.getItem(VFS_STORAGE_KEY) || "null");
      if (saved && typeof saved === "object") {
        if (saved.files && typeof saved.files === "object") {
          Object.assign(files, saved.files);
        }
        if (Array.isArray(saved.dirs)) {
          saved.dirs.forEach((d) => dirs.add(d));
        }
      }
    } catch (_) {}
  }

  function save() {
    try {
      localStorage.setItem(VFS_STORAGE_KEY, JSON.stringify({ files, dirs: [...dirs] }));
    } catch (_) {}
  }

  function normalize(path, cwd = "/home/cat") {
    let raw = String(path || "").trim();
    if (!raw || raw === "~") raw = "/home/cat";
    else if (raw.startsWith("~/")) raw = "/home/cat/" + raw.slice(2);
    else if (!raw.startsWith("/")) raw = `${cwd}/${raw}`;
    const parts = raw.split("/").filter(Boolean);
    const out = [];
    for (const p of parts) {
      if (p === ".") continue;
      if (p === "..") out.pop();
      else out.push(p);
    }
    return "/" + out.join("/");
  }

  function readVirtualProc(p) {
    if (p === "/proc/version") return "cerune-os 0.13.0 (sashimi-elf wasm32-unknown-airy) #1 SMP PREEMPT";
    if (p === "/proc/meminfo") {
      const mb = Math.max(12, Math.round((performance.memory?.usedJSHeapSize || 18 * 1048576) / 1048576));
      return `MemTotal:       65536 kB (wasm32 linear)\nMemUsed:        ${mb * 1024} kB\nMemFSFiles:     ${Object.keys(files).length}`;
    }
    if (p === "/proc/cerune") {
      const snap = getProcSnapshot();
      return `compiler: ${isCompilerReady() ? "cerune 0.13.0 wasm ready" : "loading"}\ntargets:  11 (wat/qbe/x64/llvm/c/vm/lir/elf/hir/mir/ssa)\nprocs:    ${snap.procs} active · fps: ${snap.fps}`;
    }
    return null;
  }

  function isDir(p) {
    return dirs.has(p);
  }

  function exists(p) {
    return dirs.has(p) || Object.prototype.hasOwnProperty.call(files, p) || readVirtualProc(p) !== null;
  }

  function read(p) {
    const vp = readVirtualProc(p);
    if (vp !== null) return vp;
    if (Object.prototype.hasOwnProperty.call(files, p)) return files[p];
    return null;
  }

  function write(p, content) {
    if (p.startsWith("/proc")) return false;
    const parent = p.slice(0, p.lastIndexOf("/")) || "/";
    if (!dirs.has(parent)) mkdir(parent);
    files[p] = String(content);
    save();
    notify();
    return true;
  }

  function mkdir(p) {
    if (p.startsWith("/proc")) return false;
    const parts = p.split("/").filter(Boolean);
    let cur = "";
    for (const seg of parts) {
      cur += "/" + seg;
      dirs.add(cur);
    }
    save();
    notify();
    return true;
  }

  function remove(p) {
    if (p.startsWith("/proc") || p === "/" || p === "/home" || p === "/home/cat") return false;
    if (Object.prototype.hasOwnProperty.call(files, p)) {
      delete files[p];
      save();
      notify();
      return true;
    }
    if (dirs.has(p)) {
      const prefix = p + "/";
      Object.keys(files).forEach((k) => { if (k.startsWith(prefix)) delete files[k]; });
      [...dirs].forEach((d) => { if (d === p || d.startsWith(prefix)) dirs.delete(d); });
      save();
      notify();
      return true;
    }
    return false;
  }

  function listDir(dirPath) {
    const base = dirPath === "/" ? "/" : dirPath + "/";
    const entries = new Map();
    if (dirPath === "/proc") {
      ["version", "meminfo", "cerune"].forEach((name) => {
        const txt = readVirtualProc(`/proc/${name}`) || "";
        entries.set(name, { name, path: `/proc/${name}`, type: "file", size: txt.length });
      });
      return [...entries.values()];
    }
    dirs.forEach((d) => {
      if (d !== dirPath && d.startsWith(base)) {
        const rest = d.slice(base.length);
        const first = rest.split("/")[0];
        if (first && !entries.has(first)) {
          entries.set(first, { name: first, path: `${base}${first}`, type: "dir", size: 0 });
        }
      }
    });
    Object.keys(files).forEach((f) => {
      if (f.startsWith(base)) {
        const rest = f.slice(base.length);
        if (!rest.includes("/")) {
          entries.set(rest, { name: rest, path: f, type: "file", size: files[f].length });
        }
      }
    });
    return [...entries.values()].sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "dir" ? -1 : 1));
  }

  function listCeruFiles() {
    return Object.keys(files).filter((f) => f.endsWith(".ceru")).sort();
  }

  load();
  return { normalize, isDir, exists, read, write, mkdir, remove, listDir, listCeruFiles, save, onChange };
}

export async function launchCeruneOS(ctx = {}) {
  if (activeInstance) {
    activeInstance.focus();
    return activeInstance;
  }

  await ensureStylesheet();

  const root = document.createElement("div");
  root.className = "cos-root";
  root.id = "cos-root";
  root.setAttribute("role", "application");
  root.setAttribute("aria-label", "cerune/os");
  document.body.appendChild(root);
  document.body.classList.add("cos-os-active");

  let destroyed = false;
  let rafId = null;
  let clockTimer = null;
  let bootAutoTimer = null;
  let topZ = 10;
  let nextPid = 100;
  let mascotMode = "paces";
  let mascotAlive = true;
  let tempoMult = 0.92;
  let bootPhase = "efi"; // "efi" | "kernel" | "desktop" | "halting" | "locked"
  let efiSelection = 0;
  let curFps = 60;
  const fpsHistory = new Array(48).fill(60);
  const windows = new Map();
  const cmdHistory = [];
  let histIdx = -1;
  let bootTimestamp = performance.now();

  const fs = createMemFS(() => ({ procs: 5 + windows.size, fps: curFps }));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function getProcessList() {
    const base = [
      { pid: 1, name: "init",           mem: "1.2 MB", killable: false },
      { pid: 2, name: "sashimi-kernel", mem: "3.4 MB", killable: false },
      { pid: 3, name: "ceruned (0.13)", mem: isCompilerReady() ? "14.2 MB" : "loading", killable: false },
      { pid: 4, name: "displayd",       mem: "4.8 MB", killable: false }
    ];
    if (mascotAlive) {
      base.push({ pid: 5, name: `mascotd (${mascotMode})`, mem: "1.6 MB", killable: true, kind: "mascot" });
    }
    windows.forEach((w) => {
      base.push({ pid: w.pid, name: w.title, mem: "2.1 MB", killable: true, kind: "win", winId: w.id });
    });
    return base;
  }

  function killProcess(pid) {
    const num = Number(pid);
    if (num === 5 && mascotAlive) {
      mascotAlive = false;
      const mc = root.querySelector("#cos-mascot");
      if (mc) mc.hidden = true;
      return { ok: true, msg: "stopped pid 5 (mascotd)" };
    }
    for (const [id, w] of windows.entries()) {
      if (w.pid === num) {
        closeWindow(id);
        return { ok: true, msg: `killed pid ${num} (${w.title})` };
      }
    }
    if (num >= 1 && num <= 4) {
      return { ok: false, msg: `kill: pid ${num} is a protected kernel process` };
    }
    return { ok: false, msg: `kill: no such pid ${pid}` };
  }

  function respawnMascot() {
    mascotAlive = true;
    const mc = root.querySelector("#cos-mascot");
    if (mc) mc.hidden = false;
  }

  function finalizeExit() {
    if (destroyed) return;
    destroyed = true;
    clearTimeout(bootAutoTimer);
    clearInterval(clockTimer);
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener("keydown", onGlobalKey);
    window.removeEventListener("resize", onWindowResize);
    root.classList.add("is-exiting");
    document.body.classList.remove("cos-os-active");
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.has("os")) {
        u.searchParams.delete("os");
        window.history.replaceState(null, "", u.pathname + u.search + u.hash);
      }
    } catch (_) {}
    setTimeout(() => {
      root.remove();
      activeInstance = null;
      ctx.onExit?.();
    }, 280);
  }

  // ---------- Real Shutdown & Reboot Power Flows ----------
  async function runPowerSequence(mode = "shutdown") {
    if (destroyed || bootPhase === "halting") return;
    closePopovers();
    bootPhase = "halting";
    lockEl.hidden = true;

    // Gracefully close open windows with subtle stagger
    const openIds = [...windows.keys()];
    for (const id of openIds) {
      closeWindow(id);
    }

    bootEl.hidden = false;
    bootEl.classList.remove("is-done", "is-sweep");
    desktopEl.hidden = true;
    bootPanel.innerHTML = `
      <div class="cos-boot__head">
        <span>CERUNE/OS ${mode === "reboot" ? "REBOOT SEQUENCE" : "SHUTDOWN SEQUENCE"}</span>
        <span>systemd-lite · acpi</span>
      </div>
      <div class="cos-kernel-log" id="cos-klog"></div>
      <div class="cos-boot-bar-wrap">
        <img class="cos-boot-cat" src="./assets/sprites/plush.webp" alt="">
        <div class="cos-boot-rail"><div class="cos-boot-rail__fill" id="cos-kfill"></div></div>
      </div>
    `;
    const klog = bootPanel.querySelector("#cos-klog");
    const kfill = bootPanel.querySelector("#cos-kfill");
    const t0 = performance.now();
    const log = (html, pct) => {
      if (destroyed) return;
      const ts = ((performance.now() - t0) / 1000).toFixed(3).padStart(6, " ");
      const div = document.createElement("div");
      div.className = "cos-kline";
      div.innerHTML = `<span class="cos-kline__ts">[${ts}]</span><span>${html}</span>`;
      klog.appendChild(div);
      if (kfill) kfill.style.width = `${pct}%`;
    };

    log(`<span class="cos-kline__ok">[  OK  ]</span> Stopped user desktop session (${openIds.length} windows closed).`, 22);
    await sleep(140);
    log(`<span class="cos-kline__ok">[  OK  ]</span> Stopped <span class="cos-kline__hi">mascotd</span> (star-seeker).`, 46);
    await sleep(130);
    fs.save();
    log(`<span class="cos-kline__ok">[  OK  ]</span> Synced &amp; unmounted <span class="cos-kline__vi">/home/cat</span> (memfs persisted).`, 72);
    await sleep(140);
    log(`<span class="cos-kline__ok">[  OK  ]</span> Halted <span class="cos-kline__hi">ceruned</span> (wasm32 compiler 0.13.0).`, 90);
    await sleep(140);

    if (mode === "reboot") {
      log(`<span class="cos-kline__warn">[ INFO ]</span> Reached target <span class="cos-kline__hi">Reboot</span> — resetting EFI…`, 100);
      await sleep(340);
      if (destroyed) return;
      respawnMascot();
      efiSelection = 0;
      renderEfiMenu("rebooted cleanly · ↑↓ select · enter boot");
      bootAutoTimer = setTimeout(() => {
        if (!destroyed && bootPhase === "efi") startKernelBoot(EFI_ENTRIES[efiSelection].id);
      }, 2200);
    } else {
      log(`<span class="cos-kline__ok">[  OK  ]</span> Reached target <span class="cos-kline__vi">Power-Off</span> — acpi: system halted.`, 100);
      await sleep(360);
      finalizeExit();
    }
  }

  function enterSleepLock() {
    closePopovers();
    bootPhase = "locked";
    syncLockClock();
    lockEl.hidden = false;
  }

  function wakeFromLock() {
    if (bootPhase !== "locked") return;
    lockEl.hidden = true;
    bootPhase = "desktop";
  }

  const EFI_ENTRIES = [
    { id: "desktop", name: "cerune-os",      desc: "Luminous Desktop / Mobile OS + VFS + Mascot" },
    { id: "night",   name: "cerune-os -n",   desc: "Luminous OS (Night Starfield)" },
    { id: "studio",  name: "cerune-studio",  desc: "Boot directly into Cerune Compiler IDE" },
    { id: "exit",    name: "poweroff",       desc: "Halt & Return to Page" }
  ];

  root.innerHTML = `
    <div class="cos-boot" id="cos-boot">
      <div class="cos-boot__scan" aria-hidden="true"></div>
      <div class="cos-boot__panel" id="cos-boot-panel"></div>
    </div>

    <div class="cos-lock" id="cos-lock" hidden>
      <div class="cos-lock__time" id="cos-lock-time">${formatClockHM()}</div>
      <div class="cos-lock__date" id="cos-lock-date">${formatDateYMD()} · cerune/os</div>
      <img class="cos-lock__cat" src="./assets/sprites/plush.webp" alt="">
      <div class="cos-lock__hint">click or press any key to wake</div>
    </div>

    <div class="cos-desktop" id="cos-desktop" hidden>
      <!-- Mobile Status Bar (<= 768px) -->
      <header class="cos-mbar" id="cos-mbar" aria-label="Mobile Status Bar">
        <span class="cos-mbar__time" id="cos-m-time">${formatClockHM()}</span>
        <button type="button" class="cos-mbar__pill" id="cos-m-pill" aria-label="Control Center">
          <span class="cos-mbar__dot" aria-hidden="true"></span>
          <span id="cos-m-pill-txt">cerune/os</span>
        </button>
        <div class="cos-mbar__right">
          <button type="button" class="cos-mbar__ccbtn" id="cos-m-ccbtn" aria-label="クイック設定・電源">⚙ ⏻</button>
        </div>
      </header>

      <main class="cos-workspace" id="cos-workspace">
        <!-- Desktop Icons (PC > 768px) -->
        <nav class="cos-icons" aria-label="Desktop Shortcuts">
          <button type="button" class="cos-icon" data-cos-open="studio"><span class="cos-icon__glyph">{}</span><span class="cos-icon__label">Cerune</span></button>
          <button type="button" class="cos-icon" data-cos-open="terminal"><span class="cos-icon__glyph">&gt;_</span><span class="cos-icon__label">Terminal</span></button>
          <button type="button" class="cos-icon" data-cos-open="files"><span class="cos-icon__glyph">▤</span><span class="cos-icon__label">Files</span></button>
          <button type="button" class="cos-icon" data-cos-open="monitor"><span class="cos-icon__glyph">∿</span><span class="cos-icon__label">Monitor</span></button>
          <button type="button" class="cos-icon" data-cos-open="atelier"><span class="cos-icon__glyph">♪</span><span class="cos-icon__label">Atelier</span></button>
          <button type="button" class="cos-icon" data-cos-open="works"><span class="cos-icon__glyph">◈</span><span class="cos-icon__label">Works</span></button>
          <button type="button" class="cos-icon" data-cos-open="notepad"><span class="cos-icon__glyph">✎</span><span class="cos-icon__label">Memo</span></button>
          <button type="button" class="cos-icon" data-cos-open="secrets"><span class="cos-icon__glyph">🐾</span><span class="cos-icon__label">Secrets</span></button>
        </nav>

        <!-- Mobile Home Screen (<= 768px) -->
        <section class="cos-mhome" id="cos-mhome" aria-label="Mobile Home Screen">
          <div class="cos-mhome__top">
            <div class="cos-mwidget">
              <div class="cos-mwidget__clock" id="cos-m-clock">${formatClockHM()}</div>
              <div class="cos-mwidget__meta">
                <span class="cos-mwidget__date" id="cos-m-date">${formatDateYMD()}</span>
                <span class="cos-mwidget__chip">cerune 0.13 · 11t</span>
                <span style="opacity:.62;" id="cos-m-status">memfs · 60fps</span>
              </div>
            </div>

            <div class="cos-mgrid" aria-label="Mobile Apps">
              <button type="button" class="cos-mapp" data-cos-open="studio"><span class="cos-mapp__ic cos-mapp__ic--accent">{}</span><span class="cos-mapp__lbl">Cerune</span></button>
              <button type="button" class="cos-mapp" data-cos-open="terminal"><span class="cos-mapp__ic">&gt;_</span><span class="cos-mapp__lbl">Terminal</span></button>
              <button type="button" class="cos-mapp" data-cos-open="files"><span class="cos-mapp__ic">▤</span><span class="cos-mapp__lbl">Files</span></button>
              <button type="button" class="cos-mapp" data-cos-open="monitor"><span class="cos-mapp__ic">∿</span><span class="cos-mapp__lbl">Monitor</span></button>
              <button type="button" class="cos-mapp" data-cos-open="atelier"><span class="cos-mapp__ic">♪</span><span class="cos-mapp__lbl">Atelier</span></button>
              <button type="button" class="cos-mapp" data-cos-open="works"><span class="cos-mapp__ic">◈</span><span class="cos-mapp__lbl">Works</span></button>
              <button type="button" class="cos-mapp" data-cos-open="notepad"><span class="cos-mapp__ic">✎</span><span class="cos-mapp__lbl">Memo</span></button>
              <button type="button" class="cos-mapp" data-cos-open="secrets"><span class="cos-mapp__ic">🐾</span><span class="cos-mapp__lbl">Secrets</span></button>
            </div>

            <div class="cos-mlinks">
              <a class="cos-mlink-pill" href="/blog/">Blog ↗</a>
              <a class="cos-mlink-pill" href="/notes/">Notes ↗</a>
              <a class="cos-mlink-pill" href="/books/">Bookshelf ↗</a>
            </div>
          </div>

          <nav class="cos-mdock" aria-label="Mobile Dock">
            <button type="button" class="cos-mdock__btn" data-cos-open="terminal"><span class="cos-mdock__ic">&gt;_</span><span class="cos-mdock__lbl">Term</span></button>
            <button type="button" class="cos-mdock__btn" data-cos-open="studio"><span class="cos-mdock__ic">{}</span><span class="cos-mdock__lbl">Studio</span></button>
            <button type="button" class="cos-mdock__btn" data-cos-open="files"><span class="cos-mdock__ic">▤</span><span class="cos-mdock__lbl">Files</span></button>
            <button type="button" class="cos-mdock__btn" id="cos-mdock-pwr"><span class="cos-mdock__ic cos-mdock__ic--pwr">⏻</span><span class="cos-mdock__lbl">Power</span></button>
          </nav>
        </section>

        <canvas class="cos-mascot" id="cos-mascot" aria-label="デスクトップマスコット（クリックで歩き切替）" title="クリックで歩き切替"></canvas>
        <img class="cos-plush" id="cos-plush" src="./assets/sprites/plush.webp" alt="白猫のぬいぐるみ" title="🐾">
      </main>

      <!-- Mobile Control Center (Quick Settings & Power Sheet) -->
      <div class="cos-mcc" id="cos-mcc" hidden role="dialog" aria-label="Control Center">
        <div class="cos-mcc__sheet">
          <div class="cos-mcc__head">
            <span>🐾 cerune/os mobile · 0.13</span>
            <button type="button" class="cos-btn" id="cos-mcc-close">Done</button>
          </div>
          <div class="cos-mcc__tiles">
            <button type="button" class="cos-mcc__tile" id="cos-mcc-theme">
              <strong id="cos-mcc-theme-lbl">☾ Night Mode</strong>
              <span>Tap to switch sky</span>
            </button>
            <button type="button" class="cos-mcc__tile" id="cos-mcc-mascot">
              <strong id="cos-mcc-mascot-lbl">🐾 Mascot: paces</strong>
              <span>Tap to switch walk</span>
            </button>
            <button type="button" class="cos-mcc__tile" data-cos-open="monitor">
              <strong id="cos-mcc-fps">60 fps · live</strong>
              <span>Open System Monitor</span>
            </button>
            <button type="button" class="cos-mcc__tile" data-cos-open="files">
              <strong>▤ memfs</strong>
              <span>/home/cat persisted</span>
            </button>
          </div>
          <div class="cos-mcc__power">
            <button type="button" class="cos-pwr-btn" data-cos-power="sleep">☾ Lock</button>
            <button type="button" class="cos-pwr-btn" data-cos-power="reboot">↻ Reboot</button>
            <button type="button" class="cos-pwr-btn cos-pwr-btn--off" data-cos-power="shutdown">⏻ Off</button>
          </div>
        </div>
      </div>

      <!-- Mobile App Switcher (Multitask Cards) -->
      <div class="cos-mswitcher" id="cos-mswitcher" hidden role="dialog" aria-label="App Switcher">
        <div class="cos-msw__head">
          <span id="cos-msw-title">Running Apps (0)</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="cos-btn" id="cos-msw-clear">Clear All</button>
            <button type="button" class="cos-btn cos-btn--pri" id="cos-msw-done">Home</button>
          </div>
        </div>
        <div class="cos-msw__list" id="cos-msw-list"></div>
      </div>

      <!-- Mobile Bottom Gesture Navigation Bar (<= 768px) -->
      <nav class="cos-mnav" id="cos-mnav" aria-label="Mobile Navigation">
        <button type="button" class="cos-mnav__btn" id="cos-mnav-back" aria-label="戻る">◁</button>
        <button type="button" class="cos-mnav__pill" id="cos-mnav-home" aria-label="ホーム画面"></button>
        <button type="button" class="cos-mnav__btn" id="cos-mnav-recents" aria-label="アプリ切替">
          <span>▢</span><span class="cos-mnav__badge" id="cos-mnav-badge">0</span>
        </button>
      </nav>

      <!-- Start Menu -->
      <aside class="cos-startmenu" id="cos-startmenu" hidden aria-label="Start Menu">
        <div class="cos-sm__head">
          <strong>🐾 cerune/os</strong>
          <span>0.13 · wasm32</span>
        </div>
        <div class="cos-sm__apps">
          <button type="button" class="cos-sm__app" data-cos-open="studio"><span class="cos-sm__ic">{}</span><span>Cerune Studio</span></button>
          <button type="button" class="cos-sm__app" data-cos-open="terminal"><span class="cos-sm__ic">&gt;_</span><span>Terminal</span></button>
          <button type="button" class="cos-sm__app" data-cos-open="files"><span class="cos-sm__ic">▤</span><span>Files</span></button>
          <button type="button" class="cos-sm__app" data-cos-open="monitor"><span class="cos-sm__ic">∿</span><span>Monitor</span></button>
          <button type="button" class="cos-sm__app" data-cos-open="atelier"><span class="cos-sm__ic">♪</span><span>Atelier</span></button>
          <button type="button" class="cos-sm__app" data-cos-open="works"><span class="cos-sm__ic">◈</span><span>Works</span></button>
          <button type="button" class="cos-sm__app" data-cos-open="notepad"><span class="cos-sm__ic">✎</span><span>Memo</span></button>
          <button type="button" class="cos-sm__app" data-cos-open="secrets"><span class="cos-sm__ic">🐾</span><span>Secrets</span></button>
        </div>
        <div class="cos-sm__links">
          <a href="/blog/">Blog ↗</a>
          <a href="/notes/">Notes ↗</a>
          <a href="/books/">Bookshelf ↗</a>
        </div>
        <div class="cos-sm__power">
          <button type="button" class="cos-pwr-btn" data-cos-power="sleep">☾ Sleep</button>
          <button type="button" class="cos-pwr-btn" data-cos-power="reboot">↻ Reboot</button>
          <button type="button" class="cos-pwr-btn cos-pwr-btn--off" data-cos-power="shutdown">⏻ Off</button>
        </div>
      </aside>

      <!-- Tray Power Popover -->
      <div class="cos-powerpop" id="cos-powerpop" hidden>
        <button type="button" data-cos-power="sleep">☾ Sleep / Lock Screen</button>
        <button type="button" data-cos-power="reboot">↻ Reboot (CERUNE-EFI)</button>
        <hr>
        <button type="button" data-cos-power="shutdown">⏻ Shutdown OS</button>
      </div>

      <!-- Desktop Right-Click Context Menu -->
      <div class="cos-ctxmenu" id="cos-ctxmenu" hidden>
        <button type="button" data-cos-open="terminal">&gt;_ Open Terminal</button>
        <button type="button" data-cos-open="studio">{} Open Cerune Studio</button>
        <button type="button" data-cos-open="files">▤ Browse Files</button>
        <button type="button" data-cos-open="monitor">∿ System Monitor</button>
        <hr>
        <button type="button" id="cos-ctx-theme">☀ / ☾ Toggle Theme</button>
        <button type="button" id="cos-ctx-mascot">🐾 Toggle Mascot Walk</button>
        <hr>
        <button type="button" data-cos-power="sleep">☾ Lock Screen</button>
        <button type="button" data-cos-power="reboot">↻ Reboot</button>
        <button type="button" data-cos-power="shutdown">⏻ Shutdown</button>
      </div>

      <!-- Bottom Real OS Taskbar -->
      <footer class="cos-taskbar" id="cos-taskbar" role="toolbar" aria-label="Taskbar">
        <div class="cos-tb__left">
          <button type="button" class="cos-start-btn" id="cos-start-btn" aria-haspopup="true" aria-expanded="false">🐾 cerune/os</button>
        </div>
        <div class="cos-tb__tasks" id="cos-tb-tasks"></div>
        <div class="cos-tb__tray">
          <button type="button" class="cos-tray-btn cos-tray-btn--hide-sm" id="cos-tray-fps" data-cos-open="monitor" title="System Monitor">60fps</button>
          <button type="button" class="cos-tray-btn" id="cos-theme-btn" title="Day / Night">Theme</button>
          <div class="cos-tray-clock" id="cos-tray-clock">
            <span class="cos-tray-clock__t" id="cos-clock-t">${formatClockHM()}</span>
            <span class="cos-tray-clock__d" id="cos-clock-d">${formatDateYMD()}</span>
          </div>
          <button type="button" class="cos-tray-btn cos-tray-btn--pwr" id="cos-pwr-btn" title="Power (Sleep / Reboot / Shutdown)" aria-label="電源メニュー">⏻</button>
        </div>
      </footer>
    </div>
  `;

  requestAnimationFrame(() => root.classList.add("is-mounted"));

  const bootEl = root.querySelector("#cos-boot");
  const bootPanel = root.querySelector("#cos-boot-panel");
  const desktopEl = root.querySelector("#cos-desktop");
  const workspaceEl = root.querySelector("#cos-workspace");
  const lockEl = root.querySelector("#cos-lock");
  const startMenu = root.querySelector("#cos-startmenu");
  const startBtn = root.querySelector("#cos-start-btn");
  const powerPop = root.querySelector("#cos-powerpop");
  const ctxMenu = root.querySelector("#cos-ctxmenu");
  const tbTasks = root.querySelector("#cos-tb-tasks");
  const mobileCC = root.querySelector("#cos-mcc");
  const mobileSwitcher = root.querySelector("#cos-mswitcher");
  const mobileSwList = root.querySelector("#cos-msw-list");
  const mobileSwTitle = root.querySelector("#cos-msw-title");
  const mobileBadge = root.querySelector("#cos-mnav-badge");
  const mobilePillTxt = root.querySelector("#cos-m-pill-txt");

  const isMobileOS = () => window.innerWidth <= 768;

  function closePopovers() {
    startMenu.hidden = true;
    startBtn.classList.remove("is-open");
    startBtn.setAttribute("aria-expanded", "false");
    powerPop.hidden = true;
    ctxMenu.hidden = true;
    mobileCC.hidden = true;
    mobileSwitcher.hidden = true;
  }

  function goMobileHome() {
    closePopovers();
    windows.forEach((w) => {
      w.el.classList.add("is-minimized");
      w.el.classList.remove("is-focused");
    });
    renderTaskbarPills();
  }

  function renderMobileSwitcher() {
    const list = [...windows.values()];
    if (mobileSwTitle) mobileSwTitle.textContent = `Running Apps (${list.length})`;
    if (!mobileSwList) return;
    if (!list.length) {
      mobileSwList.innerHTML = `<div class="cos-msw__empty">No running apps.<br>Tap an icon on the Home screen.</div>`;
      return;
    }
    mobileSwList.innerHTML = list.map((w) => `
      <div class="cos-msw__card">
        <button type="button" class="cos-msw__open" data-msw-focus="${esc(w.id)}">
          <span class="cos-msw__ic">${esc(w.icon)}</span>
          <span class="cos-msw__meta">
            <strong>${esc(w.title)}</strong>
            <span>pid ${w.pid} · ${w.el.classList.contains("is-focused") && !w.el.classList.contains("is-minimized") ? "active" : "background"}</span>
          </span>
        </button>
        <button type="button" class="cos-msw__kill" data-msw-kill="${esc(w.id)}">Close</button>
      </div>
    `).join("");
    mobileSwList.querySelectorAll("[data-msw-focus]").forEach((b) => {
      b.addEventListener("click", () => {
        const id = b.getAttribute("data-msw-focus");
        mobileSwitcher.hidden = true;
        focusWindow(id);
      });
    });
    mobileSwList.querySelectorAll("[data-msw-kill]").forEach((b) => {
      b.addEventListener("click", () => {
        closeWindow(b.getAttribute("data-msw-kill"));
        renderMobileSwitcher();
      });
    });
  }

  function syncThemeLabel() {
    const isNight = document.documentElement.getAttribute("data-theme") === "night";
    const btn = root.querySelector("#cos-theme-btn");
    if (btn) btn.textContent = isNight ? "☀ Day" : "☾ Night";
    const mTheme = root.querySelector("#cos-mcc-theme-lbl");
    if (mTheme) mTheme.textContent = isNight ? "☀ Day Mode" : "☾ Night Mode";
  }
  syncThemeLabel();

  function syncMascotLabel() {
    const mMasc = root.querySelector("#cos-mcc-mascot-lbl");
    if (mMasc) mMasc.textContent = mascotAlive ? `🐾 Mascot: ${mascotMode}` : "🐾 Mascot: stopped";
  }
  syncMascotLabel();

  function syncLockClock() {
    const lt = root.querySelector("#cos-lock-time");
    const ld = root.querySelector("#cos-lock-date");
    if (lt) lt.textContent = formatClockHM();
    if (ld) ld.textContent = `${formatDateYMD()} · cerune/os`;
  }

  // ---------- Stage 1: EFI Boot Manager ----------
  function renderEfiMenu(countdownText = "auto-boot in 1.6s · ↑↓ select · enter boot") {
    bootPhase = "efi";
    bootEl.hidden = false;
    bootEl.classList.remove("is-done", "is-sweep");
    bootPanel.innerHTML = `
      <div class="cos-boot__head">
        <span>CERUNE-EFI BOOT MANAGER v0.13.0</span>
        <span>wasm32 · sashimi-elf</span>
      </div>
      <div class="cos-efi-list">
        ${EFI_ENTRIES.map((e, i) => `
          <button type="button" class="cos-efi-item ${i === efiSelection ? "is-sel" : ""}" data-efi-idx="${i}">
            <span class="cos-efi-item__ptr">▸</span>
            <span class="cos-efi-item__name">${esc(e.name)}</span>
            <span class="cos-efi-item__desc">${esc(e.desc)}</span>
          </button>
        `).join("")}
      </div>
      <div class="cos-boot__foot">
        <span id="cos-efi-hint">${esc(countdownText)}</span>
        <button type="button" class="cos-boot__skip" id="cos-efi-go">Boot Now ↵</button>
      </div>
    `;
    bootPanel.querySelectorAll("[data-efi-idx]").forEach((btn) => {
      btn.addEventListener("mouseenter", () => {
        clearTimeout(bootAutoTimer);
        efiSelection = Number(btn.getAttribute("data-efi-idx"));
        updateEfiSelectionUI();
        const hint = bootPanel.querySelector("#cos-efi-hint");
        if (hint) hint.textContent = "hold · click or press Enter to boot";
      });
      btn.addEventListener("click", () => {
        clearTimeout(bootAutoTimer);
        efiSelection = Number(btn.getAttribute("data-efi-idx"));
        startKernelBoot(EFI_ENTRIES[efiSelection].id);
      });
    });
    bootPanel.querySelector("#cos-efi-go")?.addEventListener("click", () => {
      clearTimeout(bootAutoTimer);
      startKernelBoot(EFI_ENTRIES[efiSelection].id);
    });
  }

  function updateEfiSelectionUI() {
    bootPanel.querySelectorAll("[data-efi-idx]").forEach((btn) => {
      btn.classList.toggle("is-sel", Number(btn.getAttribute("data-efi-idx")) === efiSelection);
    });
  }

  // ---------- Stage 2: Real Cerune Wasm Kernel Bring-Up ----------
  async function startKernelBoot(entryId) {
    if (entryId === "exit") {
      finalizeExit();
      return;
    }
    clearTimeout(bootAutoTimer);
    bootPhase = "kernel";
    bootTimestamp = performance.now();
    if (entryId === "night") {
      ctx.setTheme?.("night");
      syncThemeLabel();
    }

    bootPanel.innerHTML = `
      <div class="cos-boot__head">
        <span>CERUNE KERNEL BRING-UP</span>
        <span>${esc(entryId)}</span>
      </div>
      <div class="cos-kernel-log" id="cos-klog"></div>
      <div class="cos-boot-bar-wrap">
        <img class="cos-boot-cat" src="./assets/sprites/plush.webp" alt="">
        <div class="cos-boot-rail"><div class="cos-boot-rail__fill" id="cos-kfill"></div></div>
        <button type="button" class="cos-boot__skip" id="cos-kskip">Skip →</button>
      </div>
    `;

    const klog = bootPanel.querySelector("#cos-klog");
    const kfill = bootPanel.querySelector("#cos-kfill");
    let skipped = false;
    bootPanel.querySelector("#cos-kskip")?.addEventListener("click", () => { skipped = true; });

    const tStart = performance.now();
    const pushLine = (html, pct) => {
      if (destroyed) return;
      const ts = ((performance.now() - tStart) / 1000).toFixed(3).padStart(6, " ");
      const div = document.createElement("div");
      div.className = "cos-kline";
      div.innerHTML = `<span class="cos-kline__ts">[${ts}]</span><span>${html}</span>`;
      klog.appendChild(div);
      klog.scrollTop = klog.scrollHeight;
      if (kfill && pct !== undefined) kfill.style.width = `${pct}%`;
    };
    const waitStep = (ms) => (skipped ? Promise.resolve() : sleep(ms));

    pushLine(`efi: memory map <span class="cos-kline__hi">64 MiB</span> wasm32 linear heap`, 12);
    await waitStep(120);
    pushLine(`kernel: loading <span class="cos-kline__vi">sashimi.elf</span> + mounting <span class="cos-kline__hi">/home/cat</span> (memfs) … <span class="cos-kline__ok">ok</span>`, 26);
    await waitStep(130);

    let compileSummary = "cerune 0.13.0 wasm ready";
    let vmCheck = "42";
    let compileMs = 0;
    try {
      const c0 = performance.now();
      await loadCeruneCompiler();
      const hirRes = compileLiveTarget("hir");
      const ssaRes = compileLiveTarget("ssa");
      const watRes = compileLiveTarget("wat");
      const elfRes = compileLiveTarget("obj");
      compileMs = performance.now() - c0;
      const out = executeLive("let x: infer = 6 * 7;\nprint(x);", "vm");
      if (out) vmCheck = out.trim();
      compileSummary = `hir(${hirRes?.lines?.length || 4}L) · ssa(${ssaRes?.lines?.length || 4}L) · wat(${watRes?.bytes || 0}B) · elf(${elfRes?.bytes || 0}B)`;
    } catch (_) {
      compileSummary = "fallback sky runtime active";
    }

    if (destroyed) return;
    pushLine(`ceruned: <span class="cos-kline__ok">[  OK  ]</span> compiler.wasm 0.13.0 initialized`, 48);
    await waitStep(120);
    pushLine(`ceruned: compiled <span class="cos-kline__hi">/home/cat/src/sky.ceru</span> -> ${esc(compileSummary)} (<span class="cos-kline__ok">${compileMs.toFixed(1)}ms</span>)`, 68);
    await waitStep(140);
    pushLine(`ceruned: self-test <span class="cos-kline__vi">vm(6 * 7)</span> == <span class="cos-kline__ok">${esc(vmCheck)}</span> … verified`, 82);
    await waitStep(110);
    pushLine(`displayd: starting airy glass ${isMobileOS() ? "mobile shell + app switcher" : "compositor + bottom taskbar"}`, 92);
    await waitStep(100);
    pushLine(`mascotd: spawning <span class="cos-kline__hi">star-seeker</span> (pid 5 · paces/steps) … <span class="cos-kline__ok">ready</span>`, 100);
    await waitStep(200);

    if (destroyed) return;
    bootEl.classList.add("is-sweep");
    desktopEl.hidden = false;
    bootPhase = "desktop";
    ctx.triggerSparkBurst?.(0x8ee0fc, 36, 0.032);
    await sleep(200);
    if (destroyed) return;
    bootEl.classList.add("is-done");
    setTimeout(() => { if (!destroyed) bootEl.hidden = true; }, 500);

    if (entryId === "studio") {
      openApp("studio", { x: 130, y: 28, w: 690, h: 480 });
    } else if (isMobileOS()) {
      // Mobile OS boots cleanly onto the smartphone Home Screen!
      renderTaskbarPills();
    } else {
      const vw = window.innerWidth;
      if (vw >= 1060) {
        openApp("terminal", { x: 112, y: 26, w: 468, h: 392 });
        openApp("studio",   { x: 598, y: 26, w: Math.min(620, vw - 620), h: 438 });
      } else {
        openApp("studio",   { x: 108, y: 22, w: Math.min(600, vw - 128), h: 410 });
      }
    }
    startMascot();
  }

  // ---------- Window Manager & Taskbar / Mobile Shell Sync ----------
  function renderTaskbarPills() {
    tbTasks.innerHTML = "";
    let activeWin = null;
    windows.forEach((w) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isMin = w.el.classList.contains("is-minimized");
      const isFoc = w.el.classList.contains("is-focused") && !isMin;
      if (isFoc) activeWin = w;
      btn.className = `cos-task-pill ${isFoc ? "is-focused" : ""} ${isMin ? "is-min" : ""}`;
      btn.setAttribute("data-tb-win", w.id);
      btn.innerHTML = `<span>${esc(w.icon)}</span><span>${esc(w.shortTitle)}</span>`;
      btn.addEventListener("click", () => {
        closePopovers();
        if (isFoc) {
          w.el.classList.add("is-minimized");
          w.el.classList.remove("is-focused");
          focusTopRemaining();
        } else {
          focusWindow(w.id);
        }
        renderTaskbarPills();
      });
      tbTasks.appendChild(btn);
    });
    if (mobileBadge) mobileBadge.textContent = String(windows.size);
    if (mobilePillTxt) mobilePillTxt.textContent = activeWin ? activeWin.shortTitle : "cerune/os";
    if (!mobileSwitcher.hidden) renderMobileSwitcher();
  }

  function focusTopRemaining() {
    let best = null;
    let bestZ = -1;
    windows.forEach((rec) => {
      if (!rec.el.classList.contains("is-minimized")) {
        const z = Number(rec.el.style.zIndex) || 0;
        if (z > bestZ) { bestZ = z; best = rec; }
      }
    });
    windows.forEach((rec) => rec.el.classList.toggle("is-focused", rec === best));
  }

  function focusWindow(id) {
    windows.forEach((w, key) => w.el.classList.toggle("is-focused", key === id));
    const target = windows.get(id);
    if (target) {
      topZ += 1;
      target.el.style.zIndex = String(topZ);
      target.el.classList.remove("is-minimized");
    }
    renderTaskbarPills();
  }

  function closeWindow(id) {
    const w = windows.get(id);
    if (!w) return;
    w.onClose?.();
    w.el.remove();
    windows.delete(id);
    focusTopRemaining();
    renderTaskbarPills();
  }

  function createWindow(id, meta, geom, contentEl, onClose) {
    if (windows.has(id)) {
      focusWindow(id);
      return windows.get(id);
    }
    const pid = nextPid++;
    const win = document.createElement("section");
    win.className = "cos-win";
    win.setAttribute("data-cos-win", id);
    win.style.left = `${geom.x}px`;
    win.style.top = `${geom.y}px`;
    win.style.width = `${geom.w}px`;
    if (geom.h) win.style.height = `${geom.h}px`;

    win.innerHTML = `
      <header class="cos-win__bar">
        <div class="cos-win__dots">
          <button type="button" class="cos-dot cos-dot--close" aria-label="閉じる" title="閉じる">×</button>
          <button type="button" class="cos-dot cos-dot--min" aria-label="最小化" title="最小化">−</button>
          <button type="button" class="cos-dot cos-dot--max" aria-label="最大化" title="最大化 / 元に戻す">□</button>
        </div>
        <button type="button" class="cos-win__mback" aria-label="ホームへ戻る">‹ Home</button>
        <span class="cos-win__title">${esc(meta.title)}</span>
        <span class="cos-win__badge">pid ${pid} · ${esc(meta.badge)}</span>
        <button type="button" class="cos-win__mclose" aria-label="アプリ終了">×</button>
      </header>
      <div class="cos-win__body"></div>
      <div class="cos-win__resize" aria-hidden="true"></div>
    `;
    win.querySelector(".cos-win__body").appendChild(contentEl);
    workspaceEl.appendChild(win);

    win.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".cos-dot, .cos-win__mback, .cos-win__mclose")) return;
      closePopovers();
      focusWindow(id);
    });
    const dotClose = win.querySelector(".cos-dot--close");
    const dotMin = win.querySelector(".cos-dot--min");
    const dotMax = win.querySelector(".cos-dot--max");
    const mBack = win.querySelector(".cos-win__mback");
    const mClose = win.querySelector(".cos-win__mclose");
    [dotClose, dotMin, dotMax, mBack, mClose].forEach((d) => d.addEventListener("pointerdown", (e) => e.stopPropagation()));
    dotClose.addEventListener("click", (e) => { e.stopPropagation(); closeWindow(id); });
    mClose.addEventListener("click", (e) => { e.stopPropagation(); closeWindow(id); });
    mBack.addEventListener("click", (e) => { e.stopPropagation(); goMobileHome(); });
    dotMin.addEventListener("click", (e) => {
      e.stopPropagation();
      win.classList.add("is-minimized");
      win.classList.remove("is-focused");
      focusTopRemaining();
      renderTaskbarPills();
    });
    const toggleMax = () => {
      if (window.innerWidth <= 768) return;
      win.classList.toggle("is-maximized");
      focusWindow(id);
    };
    dotMax.addEventListener("click", (e) => { e.stopPropagation(); toggleMax(); });

    // Titlebar drag & double-click maximize
    const bar = win.querySelector(".cos-win__bar");
    bar.addEventListener("dblclick", (e) => {
      if (!e.target.closest("button")) toggleMax();
    });
    let drag = null;
    bar.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") || window.innerWidth <= 768 || win.classList.contains("is-maximized")) return;
      focusWindow(id);
      drag = { sx: e.clientX, sy: e.clientY, ox: win.offsetLeft, oy: win.offsetTop };
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const maxX = Math.max(0, workspaceEl.clientWidth - 120);
      const maxY = Math.max(0, workspaceEl.clientHeight - 44);
      win.style.left = `${Math.max(0, Math.min(maxX, drag.ox + (e.clientX - drag.sx)))}px`;
      win.style.top = `${Math.max(0, Math.min(maxY, drag.oy + (e.clientY - drag.sy)))}px`;
    });
    bar.addEventListener("pointerup", () => { drag = null; });
    bar.addEventListener("pointercancel", () => { drag = null; });

    // Bottom-right corner resize grip
    const grip = win.querySelector(".cos-win__resize");
    let rsz = null;
    grip.addEventListener("pointerdown", (e) => {
      if (window.innerWidth <= 768 || win.classList.contains("is-maximized")) return;
      e.stopPropagation();
      focusWindow(id);
      rsz = { sx: e.clientX, sy: e.clientY, ow: win.offsetWidth, oh: win.offsetHeight };
      grip.setPointerCapture(e.pointerId);
    });
    grip.addEventListener("pointermove", (e) => {
      if (!rsz) return;
      const nw = Math.max(300, Math.min(workspaceEl.clientWidth - win.offsetLeft - 8, rsz.ow + (e.clientX - rsz.sx)));
      const nh = Math.max(200, Math.min(workspaceEl.clientHeight - win.offsetTop - 8, rsz.oh + (e.clientY - rsz.sy)));
      win.style.width = `${nw}px`;
      win.style.height = `${nh}px`;
    });
    grip.addEventListener("pointerup", () => { rsz = null; });
    grip.addEventListener("pointercancel", () => { rsz = null; });

    const rec = { id, pid, title: meta.title, shortTitle: meta.shortTitle, icon: meta.icon, el: win, onClose };
    windows.set(id, rec);
    focusWindow(id);
    return rec;
  }

  // ---------- App Builders ----------
  function buildTerminalApp() {
    const wrap = document.createElement("div");
    wrap.className = "cos-term";
    let cwd = "/home/cat";

    wrap.innerHTML = `
      <div class="cos-term__out" id="cos-term-out"></div>
      <form class="cos-term__form" id="cos-term-form" autocomplete="off">
        <span class="cos-term__ps1" id="cos-term-ps1">cat@cerune:~$</span>
        <input class="cos-term__input" id="cos-term-input" type="text" placeholder="help / ls / ps / cerunec src/fibonacci.ceru asm / reboot" spellcheck="false">
      </form>
    `;
    const outEl = wrap.querySelector("#cos-term-out");
    const form = wrap.querySelector("#cos-term-form");
    const ps1El = wrap.querySelector("#cos-term-ps1");
    const inp = wrap.querySelector("#cos-term-input");

    const promptStr = () => `cat@cerune:${cwd === "/home/cat" ? "~" : cwd}$`;
    const syncPs1 = () => { ps1El.textContent = promptStr(); };

    const print = (text, kind = "") => {
      const div = document.createElement("div");
      div.className = `cos-term__line ${kind ? `cos-term__line--${kind}` : ""}`;
      div.textContent = text;
      outEl.appendChild(div);
      outEl.scrollTop = outEl.scrollHeight;
    };

    const printNeofetch = () => {
      const isNight = document.documentElement.getAttribute("data-theme") === "night";
      const rt = ctx.getSkyInfo?.();
      const exportsCnt = rt?.metadata?.exports?.length ?? 6;
      const comp = isCompilerReady() ? "Cerune 0.13.0 (wasm32, 11 targets)" : "loading…";
      if (window.innerWidth <= 520) {
        print([
          "🐾 cat@cerune",
          "────────────────────────────",
          "OS:     cerune/os 0.13",
          "Kernel: sashimi.elf + sky.wasm",
          "FS:     memfs (/home/cat)",
          "Lang:   Cerune 0.13.0 (11 targets)",
          "Theme:  " + (isNight ? "Night Starfield" : "Day Paper")
        ].join("\n"), "ok");
        return;
      }
      print([
        "   /\\_/\\     cat@cerune",
        "  ( o.o )    ─────────────────────────────",
        "   > ^ <     OS:       cerune/os 0.13 (Airy Glass)",
        "             Kernel:   sashimi.elf + sky.wasm (" + exportsCnt + " exports)",
        "             Compiler: " + comp,
        "             Storage:  memfs persisted (/home/cat)",
        "             Procs:    " + getProcessList().length + " running · " + curFps + "fps",
        "             Theme:    " + (isNight ? "Night Starfield" : "Day Morning Paper")
      ].join("\n"), "ok");
    };

    printNeofetch();
    print("try `ls`, `ps`, `cerunec src/fibonacci.ceru`, `sleep`, `reboot`, `shutdown`", "dim");

    async function execCmd(raw) {
      const trimmed = raw.trim();
      if (!trimmed) return;
      cmdHistory.unshift(trimmed);
      histIdx = -1;
      print(`${promptStr()} ${trimmed}`, "cmd");

      // Support simple `echo text > file` redirection!
      const redir = trimmed.match(/^echo\s+(.+?)\s*>\s*(\S+)$/i);
      if (redir) {
        const text = redir[1].replace(/^["']|["']$/g, "");
        const target = fs.normalize(redir[2], cwd);
        if (fs.write(target, text + "\n")) print(`wrote ${text.length + 1} B -> ${target}`, "ok");
        else print(`cannot write: ${target}`, "err");
        return;
      }

      const parts = trimmed.split(/\s+/);
      const cmd = parts[0].toLowerCase();
      const arg1 = parts[1] || "";
      const arg2 = parts[2] || "";

      if (cmd === "help" || cmd === "?") {
        print([
          "pwd | cd <dir> | ls [dir] | cat <file> | mkdir | touch | rm | echo \"..\" > file",
          "ps | kill <pid> | mascotd | free | uptime | uname | neofetch",
          "cerunec <file.ceru> [target]   compile VFS .ceru file with real Wasm compiler",
          "run <file.ceru | code>         execute on real Cerune VM",
          "open <studio|files|monitor|atelier|works|notepad|secrets|file>",
          "theme <day|night> | mascot <paces|steps> | danmaku | catgame | doodle",
          "sleep | lock | reboot | shutdown | poweroff | clear | exit"
        ].join("\n"), "dim");
        return;
      }
      if (cmd === "clear") { outEl.innerHTML = ""; return; }
      if (cmd === "pwd") { print(cwd, "ok"); return; }
      if (cmd === "cd") {
        const next = fs.normalize(arg1 || "/home/cat", cwd);
        if (fs.isDir(next)) { cwd = next; syncPs1(); }
        else print(`cd: not a directory: ${arg1}`, "err");
        return;
      }
      if (cmd === "ls") {
        const target = fs.normalize(arg1 || cwd, cwd);
        if (!fs.isDir(target)) { print(`ls: cannot access '${arg1}': No such directory`, "err"); return; }
        const list = fs.listDir(target);
        print(list.map((e) => (e.type === "dir" ? `${e.name}/` : e.name)).join("   ") || "(empty)", "dim");
        return;
      }
      if (cmd === "cat") {
        if (!arg1) { print("usage: cat <file>", "dim"); return; }
        const p = fs.normalize(arg1, cwd);
        const content = fs.read(p);
        if (content === null) print(`cat: ${arg1}: No such file`, "err");
        else print(content, "dim");
        return;
      }
      if (cmd === "mkdir") {
        if (!arg1) { print("usage: mkdir <dir>", "dim"); return; }
        const p = fs.normalize(arg1, cwd);
        if (fs.mkdir(p)) print(`created ${p}/`, "ok");
        else print(`mkdir: permission denied: ${p}`, "err");
        return;
      }
      if (cmd === "touch") {
        if (!arg1) { print("usage: touch <file>", "dim"); return; }
        const p = fs.normalize(arg1, cwd);
        if (!fs.exists(p)) fs.write(p, "");
        print(`ok ${p}`, "ok");
        return;
      }
      if (cmd === "rm") {
        if (!arg1) { print("usage: rm <path>", "dim"); return; }
        const p = fs.normalize(arg1, cwd);
        if (fs.remove(p)) print(`removed ${p}`, "ok");
        else print(`rm: cannot remove '${arg1}'`, "err");
        return;
      }
      if (cmd === "echo") {
        print(trimmed.slice(4).trim().replace(/^["']|["']$/g, ""), "dim");
        return;
      }
      if (cmd === "ps") {
        const rows = getProcessList().map((p) => `${String(p.pid).padStart(4, " ")}  ${p.mem.padEnd(9, " ")}  ${p.name}`);
        print(" PID  MEM        COMMAND\n" + rows.join("\n"), "ok");
        return;
      }
      if (cmd === "kill") {
        const r = killProcess(arg1);
        print(r.msg, r.ok ? "ok" : "err");
        return;
      }
      if (cmd === "mascotd") {
        respawnMascot();
        print("mascotd (pid 5) started", "ok");
        return;
      }
      if (cmd === "uptime") {
        const sec = Math.floor((performance.now() - bootTimestamp) / 1000);
        print(`up ${Math.floor(sec / 60)}m ${sec % 60}s · ${getProcessList().length} procs · ${curFps}fps`, "ok");
        return;
      }
      if (cmd === "free") {
        print(fs.read("/proc/meminfo") || "", "ok");
        return;
      }
      if (cmd === "neofetch" || cmd === "fetch") { printNeofetch(); return; }
      if (cmd === "uname") {
        print("cerune-os 0.13.0 sashimi-elf wasm32-unknown-airy", "ok");
        return;
      }
      if (cmd === "cerunec" || cmd === "emit") {
        await loadCeruneCompiler();
        if (cmd === "emit") {
          const key = (arg1 === "x64" ? "asm" : arg1 === "elf" ? "obj" : arg1) || "wat";
          if (!STUDIO_TARGETS.includes(key)) { print(`targets: ${STUDIO_TARGETS.join(", ")}`, "dim"); return; }
          const rawOut = getRawEmit(key);
          print(rawOut ? rawOut.slice(0, 760) + (rawOut.length > 760 ? "\n…" : "") : "emit failed", rawOut ? "ok" : "err");
          return;
        }
        const fp = fs.normalize(arg1 || "/home/cat/src/sky.ceru", cwd);
        let src = fs.read(fp);
        if (src === null) { print(`cerunec: file not found: ${arg1}`, "err"); return; }
        const key = (arg2 === "x64" ? "asm" : arg2 === "elf" ? "obj" : arg2) || "wat";
        if (!STUDIO_TARGETS.includes(key)) { print(`targets: ${STUDIO_TARGETS.join(", ")}`, "dim"); return; }
        if (src.includes("fn twinkle(") && !src.includes("fn wave(")) {
          src = `fn wave(x: f64) -> f64 { return x - x * x * x * 0.1666667; }\n${src}`;
        }
        try {
          const t0 = performance.now();
          const out = emitCustomRaw(src, key);
          const ms = (performance.now() - t0).toFixed(1);
          print(`// ${fp} -> ${key} (${ms}ms, ${out.length} B)\n` + out.slice(0, 740) + (out.length > 740 ? "\n…" : ""), "ok");
        } catch (err) {
          print(String(err), "err");
        }
        return;
      }
      if (cmd === "run") {
        const rest = trimmed.slice(3).trim();
        if (!rest) { print("usage: run src/fibonacci.ceru  OR  run print(6 * 7);", "dim"); return; }
        await loadCeruneCompiler();
        const maybeFile = fs.normalize(rest, cwd);
        const code = fs.read(maybeFile) !== null ? fs.read(maybeFile) : rest;
        try {
          const out = executeLive(code, "vm");
          print(out?.trim() || "(ok)", "ok");
        } catch (err) {
          print(String(err), "err");
        }
        return;
      }
      if (cmd === "open") {
        if (["studio", "terminal", "files", "monitor", "works", "atelier", "notepad", "secrets"].includes(arg1.toLowerCase())) {
          openApp(arg1.toLowerCase());
          print(`launched ${arg1.toLowerCase()}`, "ok");
        } else if (arg1) {
          const fp = fs.normalize(arg1, cwd);
          if (fs.exists(fp) && !fs.isDir(fp)) {
            if (fp.endsWith(".ceru")) openStudioFile(fp);
            else openNotepadFile(fp);
            print(`opened ${fp}`, "ok");
          } else {
            print(`open: not found: ${arg1}`, "err");
          }
        }
        return;
      }
      if (cmd === "theme") {
        const next = arg1 === "day" || arg1 === "night"
          ? arg1
          : (document.documentElement.getAttribute("data-theme") === "night" ? "day" : "night");
        ctx.setTheme?.(next);
        syncThemeLabel();
        print(`theme -> ${next}`, "ok");
        return;
      }
      if (cmd === "mascot") {
        mascotMode = arg1 === "steps" || arg1 === "walk" ? "steps" : arg1 === "paces" ? "paces" : (mascotMode === "paces" ? "steps" : "paces");
        respawnMascot();
        print(`mascotd -> ${mascotMode}`, "ok");
        return;
      }
      if (cmd === "danmaku") { ctx.launchDanmaku?.(); return; }
      if (cmd === "catgame") { ctx.launchCatGame?.(); return; }
      if (cmd === "doodle")  { ctx.launchDoodleCompiler?.(); return; }
      if (cmd === "kiriban") { finalizeExit(); ctx.showKiriban?.(); return; }
      if (cmd === "white")   { const w = ctx.cycleWhite200?.(); if (w) print(`#${w.id} ${w.name}`, "ok"); return; }
      if (cmd === "sleep" || cmd === "lock") { enterSleepLock(); return; }
      if (cmd === "reboot") { runPowerSequence("reboot"); return; }
      if (cmd === "shutdown" || cmd === "poweroff" || cmd === "halt" || cmd === "exit" || cmd === "quit") {
        runPowerSequence("shutdown");
        return;
      }
      print(`cerune-sh: command not found: ${cmd} (try 'help')`, "err");
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = inp.value;
      inp.value = "";
      execCmd(v);
    });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" && cmdHistory.length) {
        e.preventDefault();
        histIdx = Math.min(cmdHistory.length - 1, histIdx + 1);
        inp.value = cmdHistory[histIdx];
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        histIdx = Math.max(-1, histIdx - 1);
        inp.value = histIdx >= 0 ? cmdHistory[histIdx] : "";
      }
    });
    wrap.addEventListener("click", () => {
      if (!window.getSelection?.().toString()) inp.focus();
    });
    return wrap;
  }

  let studioController = null;
  function buildStudioApp(initialFile = "/home/cat/src/sky.ceru") {
    const wrap = document.createElement("div");
    wrap.className = "cos-studio";
    let activeTarget = "wat";
    let currentFile = initialFile;

    wrap.innerHTML = `
      <div class="cos-studio__toolbar">
        <select class="cos-studio__select" id="cos-preset"></select>
        <div style="display:flex;gap:6px;">
          <button type="button" class="cos-btn cos-btn--pri" id="cos-studio-run">Compile &amp; Run</button>
          <button type="button" class="cos-btn" id="cos-studio-save">Save</button>
          <button type="button" class="cos-btn" id="cos-studio-reset">Reset</button>
        </div>
      </div>
      <div class="cos-studio__tabs" id="cos-studio-tabs">
        ${STUDIO_TARGETS.map((t) => `<button type="button" class="cos-tab ${t === activeTarget ? "is-on" : ""}" data-st-t="${t}">${t === "asm" ? "x64" : t === "obj" ? "elf" : t}</button>`).join("")}
      </div>
      <div class="cos-studio__split">
        <textarea class="cos-studio__ta" id="cos-studio-ta" spellcheck="false"></textarea>
        <pre class="cos-studio__out" id="cos-studio-out">loading Cerune 0.13.0 Wasm…</pre>
      </div>
      <div class="cos-studio__status" id="cos-studio-status">
        <span id="cos-st-msg">ready</span>
        <span id="cos-st-vm">vm: —</span>
      </div>
    `;

    const presetEl = wrap.querySelector("#cos-preset");
    const ta = wrap.querySelector("#cos-studio-ta");
    const out = wrap.querySelector("#cos-studio-out");
    const statusBar = wrap.querySelector("#cos-studio-status");
    const msgEl = wrap.querySelector("#cos-st-msg");
    const vmEl = wrap.querySelector("#cos-st-vm");

    function refreshFileOptions() {
      const list = fs.listCeruFiles();
      if (!list.includes(currentFile)) list.unshift(currentFile);
      presetEl.innerHTML = list.map((p) => `<option value="${esc(p)}" ${p === currentFile ? "selected" : ""}>${esc(p.replace("/home/cat/", "~/"))}</option>`).join("");
    }

    function loadFile(path) {
      currentFile = path;
      refreshFileOptions();
      ta.value = fs.read(path) ?? getEditableSource();
      compileNow(true);
    }

    async function compileNow(runVm = false) {
      await loadCeruneCompiler();
      const src = ta.value;
      const t0 = performance.now();
      try {
        if (currentFile.endsWith("/sky.ceru") && src.includes("fn twinkle(")) {
          const res = applyCustomSource(src);
          if (!res.ok) throw new Error(res.error);
          ctx.setTwinkleParams?.({ base: res.base, amp: res.amp, speed: res.speed });
          const emitted = getRawEmit(activeTarget);
          const ms = performance.now() - t0;
          out.textContent = emitted || "(empty)";
          statusBar.classList.remove("is-err");
          msgEl.textContent = `emit ${activeTarget} · ${ms.toFixed(1)}ms · ${emitted ? emitted.length : 0} B · sky synced`;
          if (runVm) {
            const v = executeLive(`${src.includes("fn wave(") ? "" : "fn wave(x: f64) -> f64 { return x - x*x*x*0.1666667; }\n"}${src}\nprint(twinkle(0.5, 0.2));`, "vm");
            vmEl.textContent = `vm: ${v?.trim() || "ok"}`;
          }
        } else {
          const emitted = emitCustomRaw(src, activeTarget);
          const ms = performance.now() - t0;
          out.textContent = emitted || "(empty)";
          statusBar.classList.remove("is-err");
          msgEl.textContent = `emit ${activeTarget} · ${ms.toFixed(1)}ms · ${emitted ? emitted.length : 0} B`;
          if (runVm) {
            const vmOut = executeLive(src, "vm");
            vmEl.textContent = `vm: ${(vmOut || "(ok)").trim().slice(0, 36)}`;
          }
        }
      } catch (err) {
        statusBar.classList.add("is-err");
        msgEl.textContent = String(err).replace(/^Error:\s*/i, "").split(/\r?\n/)[0].slice(0, 72);
      }
    }

    wrap.querySelectorAll("[data-st-t]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTarget = btn.getAttribute("data-st-t");
        wrap.querySelectorAll("[data-st-t]").forEach((b) => b.classList.toggle("is-on", b === btn));
        compileNow(false);
      });
    });
    presetEl.addEventListener("change", () => loadFile(presetEl.value));
    wrap.querySelector("#cos-studio-run").addEventListener("click", () => {
      compileNow(true);
      ctx.triggerSparkBurst?.(0x7ef2be, 22, 0.025);
    });
    wrap.querySelector("#cos-studio-save").addEventListener("click", () => {
      fs.write(currentFile, ta.value);
      msgEl.textContent = `saved ${currentFile} (${ta.value.length} B)`;
      compileNow(false);
    });
    wrap.querySelector("#cos-studio-reset").addEventListener("click", () => {
      if (currentFile.endsWith("/sky.ceru")) {
        const def = resetCustomSource();
        ctx.setTwinkleParams?.(def);
        fs.write(currentFile, getEditableSource());
      } else if (DEFAULT_VFS_FILES[currentFile]) {
        fs.write(currentFile, DEFAULT_VFS_FILES[currentFile]);
      }
      loadFile(currentFile);
    });

    const unsubFs = fs.onChange(() => refreshFileOptions());
    studioController = { loadFile };
    loadFile(currentFile);
    return { el: wrap, onClose: () => { unsubFs(); studioController = null; } };
  }

  function buildFilesApp() {
    const wrap = document.createElement("div");
    wrap.className = "cos-files";
    let curDir = "/home/cat";

    wrap.innerHTML = `
      <div class="cos-files__bar">
        <span class="cos-files__path" id="cos-f-path">/home/cat</span>
        <div style="display:flex;gap:5px;">
          <button type="button" class="cos-btn" id="cos-f-up">↑ Up</button>
          <button type="button" class="cos-btn" id="cos-f-new">+ New .ceru</button>
        </div>
      </div>
      <div class="cos-files__list" id="cos-f-list"></div>
    `;
    const pathEl = wrap.querySelector("#cos-f-path");
    const listEl = wrap.querySelector("#cos-f-list");

    function render() {
      pathEl.textContent = curDir;
      const items = fs.listDir(curDir);
      listEl.innerHTML = items.map((e) => `
        <button type="button" class="cos-files__row" data-fpath="${esc(e.path)}" data-ftype="${e.type}">
          <span>${e.type === "dir" ? "📁" : e.name.endsWith(".ceru") ? "{}" : "📄"}</span>
          <span>${esc(e.name)}${e.type === "dir" ? "/" : ""}</span>
          <span class="cos-files__sz">${e.type === "dir" ? "dir" : `${e.size} B`}</span>
        </button>
      `).join("") || `<div style="opacity:.6;font-size:12px;">(empty directory)</div>`;

      listEl.querySelectorAll("[data-fpath]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = btn.getAttribute("data-fpath");
          const t = btn.getAttribute("data-ftype");
          if (t === "dir") {
            curDir = p;
            render();
          } else if (p.endsWith(".ceru")) {
            openStudioFile(p);
          } else {
            openNotepadFile(p);
          }
        });
      });
    }

    wrap.querySelector("#cos-f-up").addEventListener("click", () => {
      if (curDir !== "/") {
        curDir = curDir.slice(0, curDir.lastIndexOf("/")) || "/";
        render();
      }
    });
    wrap.querySelector("#cos-f-new").addEventListener("click", () => {
      const targetDir = curDir.startsWith("/proc") ? "/home/cat/src" : curDir;
      const fname = `sketch_${Math.floor(Math.random() * 90 + 10)}.ceru`;
      const full = `${targetDir === "/" ? "" : targetDir}/${fname}`;
      fs.write(full, "let x: i64 = 21 * 2;\nprint(x);\n");
      curDir = targetDir;
      render();
      openStudioFile(full);
    });

    const unsubFs = fs.onChange(() => render());
    render();
    return { el: wrap, onClose: () => unsubFs() };
  }

  let notepadController = null;
  function buildNotepadApp(initialFile = "/home/cat/notes/memo.txt") {
    const wrap = document.createElement("div");
    wrap.className = "cos-note";
    let currentFile = initialFile;

    wrap.innerHTML = `
      <div class="cos-note__bar">
        <span id="cos-n-path">${esc(currentFile)}</span>
        <div style="display:flex;gap:6px;">
          <button type="button" class="cos-btn cos-btn--pri" id="cos-n-save">Save (memfs)</button>
        </div>
      </div>
      <textarea class="cos-note__ta" id="cos-n-ta" spellcheck="false"></textarea>
    `;
    const pathEl = wrap.querySelector("#cos-n-path");
    const ta = wrap.querySelector("#cos-n-ta");
    const saveBtn = wrap.querySelector("#cos-n-save");

    function loadFile(p) {
      currentFile = p;
      pathEl.textContent = p;
      ta.value = fs.read(p) ?? "";
      saveBtn.disabled = p.startsWith("/proc");
    }

    saveBtn.addEventListener("click", () => {
      if (fs.write(currentFile, ta.value)) {
        pathEl.textContent = `${currentFile} · saved ✓`;
        setTimeout(() => { pathEl.textContent = currentFile; }, 1400);
      }
    });

    notepadController = { loadFile };
    loadFile(currentFile);
    return { el: wrap, onClose: () => { notepadController = null; } };
  }

  function buildMonitorApp() {
    const wrap = document.createElement("div");
    wrap.className = "cos-mon";
    wrap.innerHTML = `
      <div class="cos-mon__stats">
        <div class="cos-mon__card"><span>FRAME RATE</span><strong id="cos-m-fps">60 fps</strong></div>
        <div class="cos-mon__card"><span>CERUNE WASM</span><strong id="cos-m-wasm">0.13.0</strong></div>
        <div class="cos-mon__card"><span>PROCESSES</span><strong id="cos-m-procs">7</strong></div>
      </div>
      <canvas class="cos-mon__graph" id="cos-m-graph" width="380" height="64"></canvas>
      <div class="cos-mon__procs" id="cos-m-list"></div>
    `;
    const fpsEl = wrap.querySelector("#cos-m-fps");
    const wasmEl = wrap.querySelector("#cos-m-wasm");
    const procsEl = wrap.querySelector("#cos-m-procs");
    const graph = wrap.querySelector("#cos-m-graph");
    const gctx = graph.getContext("2d");
    const listEl = wrap.querySelector("#cos-m-list");

    const updateMonitor = () => {
      if (destroyed) { clearInterval(timer); return; }
      const procs = getProcessList();
      fpsEl.textContent = `${curFps} fps`;
      wasmEl.textContent = isCompilerReady() ? "live · 11t" : "loading";
      procsEl.textContent = String(procs.length);

      // Draw live FPS sparkline
      const w = graph.width, h = graph.height;
      gctx.clearRect(0, 0, w, h);
      const isNight = document.documentElement.getAttribute("data-theme") === "night";
      gctx.strokeStyle = isNight ? "#8ee0fc" : "#5593c0";
      gctx.lineWidth = 1.6;
      gctx.beginPath();
      fpsHistory.forEach((v, i) => {
        const x = (i / (fpsHistory.length - 1)) * w;
        const y = h - 6 - (Math.min(65, Math.max(0, v)) / 65) * (h - 14);
        if (i === 0) gctx.moveTo(x, y);
        else gctx.lineTo(x, y);
      });
      gctx.stroke();

      listEl.innerHTML = procs.map((p) => `
        <div class="cos-mon__prow">
          <span>#${p.pid}</span>
          <span>${esc(p.name)}</span>
          <span style="opacity:.65;text-align:right;">${esc(p.mem)}</span>
          ${p.killable ? `<button type="button" class="cos-mon__kill" data-kill="${p.pid}">Kill</button>` : `<span style="opacity:.4;font-size:10px;text-align:center;">sys</span>`}
        </div>
      `).join("");
      listEl.querySelectorAll("[data-kill]").forEach((b) => {
        b.addEventListener("click", () => { killProcess(b.getAttribute("data-kill")); updateMonitor(); });
      });
    };
    const timer = setInterval(updateMonitor, 650);
    updateMonitor();

    return { el: wrap, onClose: () => clearInterval(timer) };
  }

  function buildWorksApp() {
    const wrap = document.createElement("div");
    wrap.className = "cos-finder";
    const items = [
      {
        name: "Whitebase",
        desc: "Rust・C++・Assemblyなどの実装や実行経路を比較し、計算処理と技術の境界を観察する実験リポジトリ。",
        links: [["GitHub ↗", "https://github.com/Hokutaka/Whitebase"], ["Browser UI ↗", "https://hokutaka.github.io/Whitebase/"]]
      },
      {
        name: "Cerune",
        desc: "静的型付けの実験用プログラミング言語。IR・MIR・SSA・VMや11種のコード生成バックエンドを開発。",
        links: [["GitHub ↗", "https://github.com/Cerune-Lang/Cerune"], ["Docs ↗", "https://cerune.hokutaka.dev/"]]
      },
      {
        name: "Tint*",
        desc: "Ceruneのコード生成過程を可視化・観測する環境。デスクトップとブラウザから変換の流れを探れます。",
        links: [["GitHub ↗", "https://github.com/Cerune-Lang/Tint-St"], ["Playground ↗", "https://tint.hokutaka.dev/"]]
      },
      {
        name: "Writing & Archive",
        desc: "技術記事や調査メモ、積読の本棚。",
        links: [["Blog ↗", "/blog/"], ["Notes ↗", "/notes/"], ["Bookshelf ↗", "/books/"]]
      }
    ];
    wrap.innerHTML = items.map((it) => `
      <div class="cos-finder__item">
        <div class="cos-finder__top">
          <span class="cos-finder__name">${esc(it.name)}</span>
          <span class="cos-finder__links">
            ${it.links.map(([l, href]) => `<a href="${href}" ${href.startsWith("http") ? 'target="_blank" rel="noopener noreferrer"' : ""}>${esc(l)}</a>`).join("")}
          </span>
        </div>
        <p class="cos-finder__desc">${esc(it.desc)}</p>
      </div>
    `).join("");
    return wrap;
  }

  function buildAtelierApp() {
    const wrap = document.createElement("div");
    wrap.className = "cos-atelier";
    const tracks = ctx.getTracks?.() || [
      { artist: "somunia", beatRate: 0.84 },
      { artist: "Foreground Eclipse", beatRate: 1.18 },
      { artist: "凋叶棕", beatRate: 0.96 }
    ];
    let activeIdx = 0;

    wrap.innerHTML = `
      <div>
        <img class="cos-atelier__sketch" id="cos-at-sketch" src="./assets/images/atelier-sketch.webp" alt="作業机スケッチ" title="ダブルクリックでらくがきコンパイラ">
        <div class="cos-atelier__sub" style="margin-top:6px;">らくがき → <a href="https://www.pixiv.net/users/10787250" target="_blank" rel="noopener noreferrer">Pixiv ↗</a></div>
      </div>
      <div>
        <div style="font-size:13px;font-weight:500;">よく聴く音楽（マスコットの歩速に連動）</div>
        <div class="cos-atelier__tracks" id="cos-at-tracks"></div>
        <div class="cos-atelier__sub">
          <a href="https://open.spotify.com/user/h8r51xd4bpxjvhalfsprn9np3" target="_blank" rel="noopener noreferrer">Spotify ↗</a> ·
          <a href="https://soundcloud.com/hokutaka" target="_blank" rel="noopener noreferrer">SoundCloud ↗</a>
        </div>
      </div>
    `;

    const listEl = wrap.querySelector("#cos-at-tracks");
    function renderTracks() {
      listEl.innerHTML = tracks.map((t, i) => `
        <button type="button" class="cos-atelier__track ${i === activeIdx ? "is-on" : ""}" data-tr="${i}">
          <span>${esc(t.artist)}</span>
          <span style="font-family:var(--font-m,monospace);font-size:10px;opacity:.65;">${i === activeIdx ? "▶" : `${Math.round((t.beatRate || 1) * 100)}%`}</span>
        </button>
      `).join("");
      listEl.querySelectorAll("[data-tr]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeIdx = Number(btn.getAttribute("data-tr"));
          tempoMult = tracks[activeIdx]?.beatRate || 0.92;
          ctx.setTrack?.(activeIdx);
          renderTracks();
        });
      });
    }
    renderTracks();
    wrap.querySelector("#cos-at-sketch")?.addEventListener("dblclick", () => ctx.launchDoodleCompiler?.());
    return wrap;
  }

  function buildSecretsApp() {
    const wrap = document.createElement("div");
    wrap.className = "cos-secrets-grid";
    const cards = [
      { id: "danmaku", name: "danmaku.bin",   sub: "DEAD CODE BULLET 弾幕ゲーム" },
      { id: "catgame", name: "cat_emit.app",  sub: "CAT.EMIT() 猫キャッチゲーム" },
      { id: "doodle",  name: "doodle.ceru",   sub: "お絵かき → Cerune コンパイラ" },
      { id: "white",   name: "white_200.txt", sub: "白って200色あんねん切替" },
      { id: "kiriban", name: "kiriban.log",   sub: "懐かしキリバンカウンター" },
      { id: "dex",     name: "secret_dex",    sub: "隠し要素コレクター部屋" }
    ];
    wrap.innerHTML = cards.map((c) => `
      <button type="button" class="cos-secret-card" data-sec="${c.id}">
        <strong>${esc(c.name)}</strong>
        <span>${esc(c.sub)}</span>
      </button>
    `).join("");
    wrap.querySelectorAll("[data-sec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const s = btn.getAttribute("data-sec");
        if (s === "danmaku") ctx.launchDanmaku?.();
        else if (s === "catgame") ctx.launchCatGame?.();
        else if (s === "doodle") ctx.launchDoodleCompiler?.();
        else if (s === "white") ctx.cycleWhite200?.();
        else if (s === "kiriban") { finalizeExit(); ctx.showKiriban?.(); }
        else if (s === "dex") ctx.openSecretRoom?.();
      });
    });
    return wrap;
  }

  function openStudioFile(filePath) {
    if (windows.has("studio") && studioController) {
      focusWindow("studio");
      studioController.loadFile(filePath);
      return;
    }
    openApp("studio", null, filePath);
  }

  function openNotepadFile(filePath) {
    if (windows.has("notepad") && notepadController) {
      focusWindow("notepad");
      notepadController.loadFile(filePath);
      return;
    }
    openApp("notepad", null, filePath);
  }

  function openApp(id, customGeom, initialArg) {
    if (windows.has(id)) {
      focusWindow(id);
      return;
    }
    const vw = window.innerWidth;
    const offset = (windows.size % 5) * 24;
    const defs = {
      studio:   { meta: { title: "Cerune Studio.app", shortTitle: "Studio",  icon: "{}", badge: "0.13 wasm" },    geom: { x: 148 + offset, y: 28 + offset, w: Math.min(640, vw - 168), h: 438 }, build: () => buildStudioApp(initialArg || "/home/cat/src/sky.ceru") },
      terminal: { meta: { title: "Terminal.app",      shortTitle: "Term",    icon: ">_", badge: "cerune-sh" },    geom: { x: 112 + offset, y: 36 + offset, w: Math.min(486, vw - 140), h: 392 }, build: () => ({ el: buildTerminalApp() }) },
      files:    { meta: { title: "Files — memfs",     shortTitle: "Files",   icon: "▤",  badge: "/home/cat" },    geom: { x: 164 + offset, y: 46 + offset, w: Math.min(430, vw - 180), h: 340 }, build: () => buildFilesApp() },
      monitor:  { meta: { title: "System Monitor",    shortTitle: "Monitor", icon: "∿",  badge: "live" },         geom: { x: 196 + offset, y: 54 + offset, w: Math.min(450, vw - 210), h: 365 }, build: () => buildMonitorApp() },
      works:    { meta: { title: "Works",             shortTitle: "Works",   icon: "◈",  badge: "4 items" },      geom: { x: 178 + offset, y: 48 + offset, w: Math.min(500, vw - 190), h: 400 }, build: () => ({ el: buildWorksApp() }) },
      atelier:  { meta: { title: "Atelier.app",       shortTitle: "Atelier", icon: "♪",  badge: "sketch·music" }, geom: { x: 192 + offset, y: 68 + offset, w: Math.min(470, vw - 204), h: 274 }, build: () => ({ el: buildAtelierApp() }) },
      notepad:  { meta: { title: "Memo — memfs",      shortTitle: "Memo",    icon: "✎",  badge: "UTF-8" },        geom: { x: 214 + offset, y: 74 + offset, w: Math.min(430, vw - 224), h: 300 }, build: () => buildNotepadApp(initialArg || "/home/cat/notes/memo.txt") },
      secrets:  { meta: { title: "Secrets/",          shortTitle: "Secrets", icon: "🐾", badge: "easter eggs" },  geom: { x: 230 + offset, y: 84 + offset, w: Math.min(420, vw - 240), h: 280 }, build: () => ({ el: buildSecretsApp() }) }
    };
    const spec = defs[id];
    if (!spec) return;
    const built = spec.build();
    createWindow(id, spec.meta, customGeom || spec.geom, built.el, built.onClose);
  }

  // ---------- Living Desktop Mascot (`mascotd`) + Live FPS Telemetry ----------
  let mascotStarted = false;
  function startMascot() {
    if (mascotStarted) return;
    mascotStarted = true;
    const canvas = root.querySelector("#cos-mascot");
    if (!canvas) return;
    const ctx2d = canvas.getContext("2d");
    const size = 140;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx2d.imageSmoothingEnabled = true;
    ctx2d.imageSmoothingQuality = "high";

    const mImgs = {};
    loadImg(MASCOT_CUTS.paces.src).then((im) => { mImgs.paces = im; });
    loadImg(MASCOT_CUTS.steps.src).then((im) => { mImgs.steps = im; });

    let mx = window.innerWidth <= 768 ? Math.max(24, window.innerWidth * 0.42) : Math.max(96, window.innerWidth * 0.64);
    let mDir = -1;
    let f24 = 0;
    let prev = performance.now();
    let fpsFrames = 0;
    let fpsLast = performance.now();
    const shCur = { cx: 0.52, rx: 0.12 };

    canvas.addEventListener("click", (e) => {
      mascotMode = mascotMode === "paces" ? "steps" : "paces";
      f24 = 0;
      syncMascotLabel();
      const notes = ["♪", "♫", "✦"];
      const el = document.createElement("div");
      el.className = "an-note-pop";
      el.textContent = notes[Math.floor(Math.random() * notes.length)];
      el.style.left = `${e.clientX}px`;
      el.style.top = `${e.clientY}px`;
      el.style.zIndex = "1300";
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 940);
    });

    function tick(now) {
      if (destroyed) return;
      rafId = requestAnimationFrame(tick);

      fpsFrames += 1;
      if (now - fpsLast >= 600) {
        curFps = Math.min(60, Math.round((fpsFrames * 1000) / (now - fpsLast)));
        fpsHistory.push(curFps);
        if (fpsHistory.length > 48) fpsHistory.shift();
        const fpsBtn = root.querySelector("#cos-tray-fps");
        if (fpsBtn) fpsBtn.textContent = `${curFps}fps`;
        const mStatus = root.querySelector("#cos-m-status");
        if (mStatus) mStatus.textContent = `memfs · ${curFps}fps`;
        const mFps = root.querySelector("#cos-mcc-fps");
        if (mFps) mFps.textContent = `${curFps} fps · ${getProcessList().length} procs`;
        fpsFrames = 0;
        fpsLast = now;
      }

      if (document.hidden || bootPhase !== "desktop" || !mascotAlive) {
        prev = now;
        return;
      }
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;

      const cut = MASCOT_CUTS[mascotMode] || MASCOT_CUTS.paces;
      const img = mImgs[mascotMode];
      if (!img) return;

      const total = cut.t.reduce((a, b) => a + b, 0);
      f24 = (f24 + dt * 24 * cut.baseRate * tempoMult) % total;
      let acc = 0;
      let idx = 0;
      for (let i = 0; i < cut.t.length; i++) {
        acc += cut.t[i];
        if (f24 < acc) { idx = i; break; }
      }

      if (cut.walkSpeed > 0) {
        mx += mDir * cut.walkSpeed * tempoMult * dt;
        const minX = window.innerWidth <= 768 ? 10 : 96;
        const maxX = window.innerWidth <= 768 ? Math.max(minX + 40, window.innerWidth - 134) : Math.max(minX + 40, window.innerWidth - 200);
        if (mx < minX) { mx = minX; mDir = 1; }
        else if (mx > maxX) { mx = maxX; mDir = -1; }
      }
      canvas.style.transform = `translate3d(${mx.toFixed(1)}px, 0, 0)`;

      const sh = cut.footShadows[idx] || cut.footShadows[0];
      const k = Math.min(1, dt * 14);
      shCur.cx += (sh.cx - shCur.cx) * k;
      shCur.rx += (sh.rx - shCur.rx) * k;

      const isNight = document.documentElement.getAttribute("data-theme") === "night";
      ctx2d.clearRect(0, 0, size, size);

      const cxDraw = (mDir === 1 && mascotMode === "paces" ? (1 - shCur.cx) : shCur.cx) * size;
      const rx = Math.max(10, shCur.rx * size * 1.12);
      const soleY = size * 0.962;
      ctx2d.save();
      ctx2d.translate(cxDraw, soleY);
      ctx2d.scale(1, 3.6 / rx);
      const grad = ctx2d.createRadialGradient(0, 0, 0, 0, 0, rx);
      if (isNight) {
        grad.addColorStop(0, "rgba(2, 6, 18, 0.34)");
        grad.addColorStop(1, "rgba(2, 6, 18, 0)");
      } else {
        grad.addColorStop(0, "rgba(74, 88, 122, 0.16)");
        grad.addColorStop(1, "rgba(74, 88, 122, 0)");
      }
      ctx2d.fillStyle = grad;
      ctx2d.beginPath();
      ctx2d.arc(0, 0, rx, 0, Math.PI * 2);
      ctx2d.fill();
      ctx2d.restore();

      const cellW = img.naturalWidth / cut.cols;
      const cellH = img.naturalHeight / cut.rows;
      const col = idx % cut.cols;
      const row = Math.floor(idx / cut.cols);
      ctx2d.save();
      if (mDir === 1 && mascotMode === "paces") {
        ctx2d.translate(size, 0);
        ctx2d.scale(-1, 1);
      }
      ctx2d.drawImage(img, col * cellW, row * cellH, cellW, cellH, 0, 0, size, size);
      ctx2d.restore();
    }
    rafId = requestAnimationFrame(tick);
  }

  // ---------- Global Events ----------
  root.addEventListener("click", (e) => {
    if (!e.target.closest("#cos-start-btn") && !e.target.closest("#cos-startmenu")) {
      startMenu.hidden = true;
      startBtn.classList.remove("is-open");
      startBtn.setAttribute("aria-expanded", "false");
    }
    if (!e.target.closest("#cos-pwr-btn") && !e.target.closest("#cos-powerpop")) {
      powerPop.hidden = true;
    }
    if (!e.target.closest("#cos-ctxmenu")) {
      ctxMenu.hidden = true;
    }

    const openBtn = e.target.closest("[data-cos-open]");
    if (openBtn) {
      closePopovers();
      openApp(openBtn.getAttribute("data-cos-open"));
      return;
    }
    const pwrBtn = e.target.closest("[data-cos-power]");
    if (pwrBtn) {
      const action = pwrBtn.getAttribute("data-cos-power");
      if (action === "sleep") enterSleepLock();
      else if (action === "reboot") runPowerSequence("reboot");
      else if (action === "shutdown") runPowerSequence("shutdown");
      return;
    }
  });

  startBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const opening = startMenu.hidden;
    closePopovers();
    startMenu.hidden = !opening;
    startBtn.classList.toggle("is-open", opening);
    startBtn.setAttribute("aria-expanded", String(opening));
  });

  root.querySelector("#cos-pwr-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    const opening = powerPop.hidden;
    closePopovers();
    powerPop.hidden = !opening;
  });

  root.querySelector("#cos-theme-btn").addEventListener("click", () => {
    const isNight = document.documentElement.getAttribute("data-theme") === "night";
    ctx.setTheme?.(isNight ? "day" : "night");
    syncThemeLabel();
  });

  root.querySelector("#cos-ctx-theme").addEventListener("click", () => {
    closePopovers();
    const isNight = document.documentElement.getAttribute("data-theme") === "night";
    ctx.setTheme?.(isNight ? "day" : "night");
    syncThemeLabel();
  });

  root.querySelector("#cos-ctx-mascot").addEventListener("click", () => {
    closePopovers();
    respawnMascot();
    mascotMode = mascotMode === "paces" ? "steps" : "paces";
    syncMascotLabel();
  });

  // Mobile OS Shell Controls (Control Center, Dock Power, Nav Bar, App Switcher)
  function toggleMobileCC(e) {
    e?.stopPropagation();
    const opening = mobileCC.hidden;
    closePopovers();
    if (opening) {
      syncThemeLabel();
      syncMascotLabel();
      mobileCC.hidden = false;
    }
  }
  root.querySelector("#cos-m-pill")?.addEventListener("click", toggleMobileCC);
  root.querySelector("#cos-m-ccbtn")?.addEventListener("click", toggleMobileCC);
  root.querySelector("#cos-mdock-pwr")?.addEventListener("click", toggleMobileCC);
  root.querySelector("#cos-mcc-close")?.addEventListener("click", () => { mobileCC.hidden = true; });
  mobileCC?.addEventListener("click", (e) => {
    if (e.target === mobileCC) mobileCC.hidden = true;
  });
  root.querySelector("#cos-mcc-theme")?.addEventListener("click", () => {
    const isNight = document.documentElement.getAttribute("data-theme") === "night";
    ctx.setTheme?.(isNight ? "day" : "night");
    syncThemeLabel();
  });
  root.querySelector("#cos-mcc-mascot")?.addEventListener("click", () => {
    respawnMascot();
    mascotMode = mascotMode === "paces" ? "steps" : "paces";
    syncMascotLabel();
  });

  root.querySelector("#cos-mnav-home")?.addEventListener("click", () => goMobileHome());
  root.querySelector("#cos-mnav-recents")?.addEventListener("click", () => {
    const opening = mobileSwitcher.hidden;
    closePopovers();
    if (opening) {
      renderMobileSwitcher();
      mobileSwitcher.hidden = false;
    }
  });
  root.querySelector("#cos-mnav-back")?.addEventListener("click", () => {
    if (!mobileCC.hidden || !mobileSwitcher.hidden) {
      closePopovers();
      return;
    }
    const visibleWin = [...windows.values()].find((w) => !w.el.classList.contains("is-minimized"));
    if (visibleWin) {
      goMobileHome();
    } else {
      toggleMobileCC();
    }
  });
  root.querySelector("#cos-msw-done")?.addEventListener("click", () => goMobileHome());
  root.querySelector("#cos-msw-clear")?.addEventListener("click", () => {
    [...windows.keys()].forEach((id) => closeWindow(id));
    renderMobileSwitcher();
    mobileSwitcher.hidden = true;
  });

  // Right-click desktop context menu
  workspaceEl.addEventListener("contextmenu", (e) => {
    if (e.target.closest(".cos-win")) return;
    e.preventDefault();
    closePopovers();
    ctxMenu.hidden = false;
    const x = Math.min(window.innerWidth - 204, e.clientX);
    const y = Math.min(window.innerHeight - 280, e.clientY);
    ctxMenu.style.left = `${Math.max(8, x)}px`;
    ctxMenu.style.top = `${Math.max(8, y)}px`;
  });

  lockEl.addEventListener("click", wakeFromLock);

  const plushEl = root.querySelector("#cos-plush");
  plushEl?.addEventListener("click", () => {
    plushEl.classList.remove("is-hop");
    void plushEl.offsetWidth;
    plushEl.classList.add("is-hop");
    ctx.showToast?.("🐾 powered by cats.", 1400);
  });

  function onGlobalKey(e) {
    if (destroyed) return;
    if (bootPhase === "locked") {
      e.preventDefault();
      wakeFromLock();
      return;
    }
    if (e.key === "Escape") {
      if (bootPhase === "efi" || bootPhase === "kernel") {
        e.preventDefault();
        finalizeExit();
        return;
      }
      if (!startMenu.hidden || !powerPop.hidden || !ctxMenu.hidden || !mobileCC.hidden || !mobileSwitcher.hidden) {
        e.preventDefault();
        closePopovers();
        return;
      }
      const focused = [...windows.values()].find((w) => w.el.classList.contains("is-focused") && !w.el.classList.contains("is-minimized"));
      if (focused) {
        e.preventDefault();
        closeWindow(focused.id);
      } else {
        e.preventDefault();
        runPowerSequence("shutdown");
      }
      return;
    }
    if (bootPhase === "efi") {
      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        clearTimeout(bootAutoTimer);
        efiSelection = (efiSelection + 1) % EFI_ENTRIES.length;
        updateEfiSelectionUI();
        const hint = bootPanel.querySelector("#cos-efi-hint");
        if (hint) hint.textContent = "hold · press Enter to boot";
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        clearTimeout(bootAutoTimer);
        efiSelection = (efiSelection - 1 + EFI_ENTRIES.length) % EFI_ENTRIES.length;
        updateEfiSelectionUI();
        const hint = bootPanel.querySelector("#cos-efi-hint");
        if (hint) hint.textContent = "hold · press Enter to boot";
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        clearTimeout(bootAutoTimer);
        startKernelBoot(EFI_ENTRIES[efiSelection].id);
      }
    }
  }
  function onWindowResize() {
    if (destroyed || window.innerWidth <= 768) return;
    const maxW = Math.max(320, workspaceEl.clientWidth - 16);
    const maxH = Math.max(220, workspaceEl.clientHeight - 16);
    windows.forEach((w) => {
      if (w.el.classList.contains("is-maximized")) return;
      const curW = Math.min(w.el.offsetWidth || 480, maxW);
      const curH = Math.min(w.el.offsetHeight || 340, maxH);
      const curL = Math.max(8, Math.min(workspaceEl.clientWidth - curW - 8, w.el.offsetLeft));
      const curT = Math.max(8, Math.min(workspaceEl.clientHeight - curH - 8, w.el.offsetTop));
      w.el.style.width = `${curW}px`;
      w.el.style.height = `${curH}px`;
      w.el.style.left = `${curL}px`;
      w.el.style.top = `${curT}px`;
    });
  }
  window.addEventListener("resize", onWindowResize);
  window.addEventListener("keydown", onGlobalKey);

  clockTimer = setInterval(() => {
    const hm = formatClockHM();
    const ymd = formatDateYMD();
    const ct = root.querySelector("#cos-clock-t");
    const cd = root.querySelector("#cos-clock-d");
    const mt = root.querySelector("#cos-m-time");
    const mc = root.querySelector("#cos-m-clock");
    const md = root.querySelector("#cos-m-date");
    if (ct) ct.textContent = hm;
    if (cd) cd.textContent = ymd;
    if (mt) mt.textContent = hm;
    if (mc) mc.textContent = hm;
    if (md) md.textContent = ymd;
    if (bootPhase === "locked") syncLockClock();
  }, 1000);

  renderEfiMenu();
  bootAutoTimer = setTimeout(() => {
    if (!destroyed && bootPhase === "efi") startKernelBoot(EFI_ENTRIES[efiSelection].id);
  }, 1600);

  activeInstance = {
    focus: () => {},
    exit: () => runPowerSequence("shutdown")
  };
  return activeInstance;
}
