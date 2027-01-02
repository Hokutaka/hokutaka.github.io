import { createArcadeHub } from "./cerune-arcade.js";
import { initStarSeeker } from "./star-seeker.js";
import { mountSkyCanvas } from "./sky-canvas.js";
import { createSiteExperience, OPENING_MODES } from "./site-experience.js";
import {
  PROFILES,
  TARGET_META,
  loadCeruneCompiler,
  isCompilerReady,
  formatLiveSource,
  compileLiveTarget,
  highlightEmittedLine,
  executeLive,
  getRawEmit,
  getEditableSource,
  applyCustomSource,
  resetCustomSource,
  isCustomSource
} from "./cerune-live.js";

const EMIT_CASCADE = ["wat", "llvm", "qbe", "asm", "obj"];
const ALL_EMIT_KEYS = ["wat", "asm", "llvm", "qbe", "c", "vm", "lir", "obj", "hir", "mir", "ssa", "native", "sashimi"];

const BASE_TRACKS = [
  { artist: "somunia",            secret: false, beatRate: 0.84, dialSec: "19s",  rippleSec: "3.4s" },
  { artist: "Foreground Eclipse", secret: false, beatRate: 1.34, dialSec: "8.5s", rippleSec: "1.9s" },
  { artist: "凋叶棕",              secret: false, beatRate: 1.04, dialSec: "13s",  rippleSec: "2.6s" }
];
const SECRET_TRACK = { artist: "Cerune VM — 0x48 0xC7 (68 GiB Mix)", secret: true, beatRate: 1.88, dialSec: "1.4s", rippleSec: "1.05s" };

const SCENES = [
  { id: "night",   label: "Top",           duration: 13.6 },
  { id: "morning", label: "Intro",         duration: 6.2 },
  { id: "profile", label: "About & Works", duration: 9.5 },
  { id: "atelier", label: "Atelier",       duration: 7.5 },
  { id: "links",   label: "Links",         duration: 9.0 }
];

const WHITES_200 = [
  { id: 1,   hex: "#ffffff", name: "Pure White" },
  { id: 42,  hex: "#fbfdff", name: "Cerune Mist" },
  { id: 88,  hex: "#f9f9ff", name: "Lavender Paper" },
  { id: 127, hex: "#f7fcfe", name: "Morning Cyan" },
  { id: 173, hex: "#fdfbff", name: "Cat Whisker" },
  { id: 200, hex: "#fcfefd", name: "SSA Mint White" }
];

const PATH_ADDITIONS = [
  "Cranelift 経路を追加 → 37通り（経路がまた増えました）",
  "Rust コード生成経路を追加 → 38通り（比較対象が止まらない）",
  "MLIR Lowering 経路を追加 → 39通り（ぶっちゃけ保守できません）",
  "Sashimi 直出力経路を追加 → 40通り（でも動きます）"
];

const KIRIBAN_STEPS = [
  { num: "000036", note: "キリ番（※BBSはありません）" },
  { num: "000037", note: "ニアピン" },
  { num: "000777", note: "ゾロ目" },
  { num: "068400", note: "68.4 GiB" }
];

const KONAMI_SEQ = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
const SKY_TOKENS = ["%0", "%self", "bb0:", "i64", "infer", "ret", "ssa", "mir", "🐾", "0x48"];

const state = {
  sceneIdx: 0,
  playing: true,
  hoverPaused: false,
  welcomeOpen: false,
  menuOpen: false,
  shellOpen: false,
  overlayOpen: false,
  trackIdx: 0,
  secretTrackUnlocked: false,
  dialectIdx: 0,
  dialectClicks: 0,
  emitTarget: "wat",
  emitPinned: false,
  editingCode: false,
  osOpen: false,
  xray: false,
  whiteIdx: 0,
  pathCount: 36,
  titleClicks: 0,
  logoClicks: 0,
  catClicks: 0,
  discClicks: 0,
  kiribanClicks: 0,
  kiribanIdx: 0,
  constellationPaths: []
};

let sceneElapsed = 0;
let lastFrameTime = 0;
let wheelCooldown = 0;
let triggerSparkBurst = null;
let skyEngine = null;
let director = null;
let arcade = null;
let starSeeker = null;
let siteExp = null;
let toastTimer = null;
let keyBuffer = "";
let keyBufferTimer = null;
let konamiPos = 0;

function getTracks() {
  return state.secretTrackUnlocked ? [...BASE_TRACKS, SECRET_TRACK] : BASE_TRACKS;
}

function showToast(msg, duration = 2600) {
  let el = document.getElementById("ee-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "ee-toast";
    el.className = "ee-toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("is-show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-show"), duration);
}

const SKY_SRC_RE = /"[^"]*"|\b(?:pub|fn|let|mut|return|i32|i64|f64|infer)\b|(?:->|:=|: =|\*|\+)|\b\d+(?:\.\d+)?\b/g;

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function highlightSkySource(raw) {
  let out = "";
  let last = 0;
  SKY_SRC_RE.lastIndex = 0;
  let m;
  while ((m = SKY_SRC_RE.exec(raw)) !== null) {
    if (m.index > last) out += escapeHtml(raw.slice(last, m.index));
    const tok = m[0];
    let cls = "kw";
    if (tok.startsWith('"') || /^\d/.test(tok)) cls = "num";
    else if (/^(?:->|:=|: =|\*|\+)$/.test(tok)) cls = "op";
    out += `<span class="${cls}">${escapeHtml(tok)}</span>`;
    last = m.index + tok.length;
  }
  if (last < raw.length) out += escapeHtml(raw.slice(last));
  return out;
}

function highlightCode(raw) {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/("[^"]*")/g, '<span class="str">$1</span>')
    .replace(/\b(let|mut|export|import|use|fn|infer)\b/g, '<span class="kw">$1</span>')
    .replace(/(\|&gt;|: =)/g, '<span class="sym">$1</span>');
}

function resolveHashScene() {
  const h = window.location.hash.toLowerCase();
  if (h === "#top" || h === "#night") return 0;
  if (h === "#intro" || h === "#morning") return 1;
  if (h === "#about" || h === "#works" || h === "#profile") return 2;
  if (h === "#atelier") return 3;
  if (h === "#contact" || h === "#links" || h === "#pages") return 4;
  return null;
}

/* ==========================================================================
   Cerune Easter Egg Actions
   ========================================================================== */
function renderConstellationOverlay() {
  const host = document.getElementById("ee-constellation");
  if (!host) return;
  if (!state.constellationPaths.length) {
    host.innerHTML = "";
    return;
  }
  host.innerHTML = `
    <svg viewBox="0 0 560 275" fill="none" aria-hidden="true">
      ${state.constellationPaths.map((p) => `
        <path d="${p.d}" stroke="${p.color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="5 4" opacity="0.82"/>
        ${(p.stars || []).map(([x, y]) => `
          <circle cx="${x}" cy="${y}" r="2.6" fill="#ffffff" opacity="0.95"/>
          <circle cx="${x}" cy="${y}" r="6" fill="${p.color}" opacity="0.28"/>
        `).join("")}
      `).join("")}
    </svg>
  `;
}

function refreshDialectSnippets() {
  if (director) director.resetNightSubPhase();
}

function cycleDialect() {
  state.dialectIdx = (state.dialectIdx + 1) % PROFILES.length;
  state.dialectClicks += 1;
  refreshDialectSnippets();
  if (state.sceneIdx === 0 && director) {
    director.showNightSourceImmediate();
  }
  if (arcade) arcade.unlockSecret("dialect");
  const p = PROFILES[state.dialectIdx];
  if (state.dialectClicks % 5 === 0) {
    showToast(`${state.pathCount} paths`, 1400);
  } else {
    showToast(p.name, 1400);
  }
  if (triggerSparkBurst) triggerSparkBurst(0xb9b2ff, 22, 0.02);
  return p.name;
}

function toggleXray(force) {
  state.xray = typeof force === "boolean" ? force : !state.xray;
  const stageEl = document.getElementById("zs-stage");
  if (stageEl) stageEl.classList.toggle("ee-xray", state.xray);
  if (state.xray && arcade) arcade.unlockSecret("xray");
  showToast(state.xray ? "provenance: on" : "provenance: off", 1400);
  return state.xray;
}

function showKiriban(advance = false) {
  if (advance) state.kiribanIdx = (state.kiribanIdx + 1) % KIRIBAN_STEPS.length;
  const k = KIRIBAN_STEPS[state.kiribanIdx];
  const box = document.getElementById("ee-kiriban");
  const digits = document.getElementById("ee-kiriban-digits");
  const note = document.getElementById("ee-kiriban-note");
  if (box && digits && note) {
    box.classList.add("is-show");
    digits.textContent = k.num;
    note.textContent = `人目 — ${k.note}`;
  }
  if (arcade) arcade.unlockSecret("kiriban");
}

function spawnPawParade() {
  const yBase = window.innerHeight - 110;
  for (let i = 0; i < 9; i++) {
    setTimeout(() => {
      const p = document.createElement("div");
      p.className = "ee-paw-step";
      p.textContent = "🐾";
      p.style.left = `${10 + i * 9.5}vw`;
      p.style.top = `${yBase + (i % 2 === 0 ? -8 : 8)}px`;
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 1750);
    }, i * 115);
  }
  const gate = document.getElementById("ee-cat-gate");
  if (gate) gate.classList.add("is-show");
}

function cycleWhite200() {
  if (siteExp?.getTheme() === "night") siteExp.setTheme("day", true);
  state.whiteIdx = (state.whiteIdx + 1) % WHITES_200.length;
  const w = WHITES_200[state.whiteIdx];
  document.documentElement.style.setProperty("--day-paper", w.hex);
  showToast(`#${String(w.id).padStart(3, "0")}/200 ${w.name}`, 1800);
  return w;
}

function renderTracksUI() {
  const container = document.getElementById("da-tracks-list");
  if (!container) return;
  const list = getTracks();
  const cur = list[state.trackIdx] || list[0];
  container.innerHTML = list.map((t, i) => `
    <button type="button" class="da-track ${i === state.trackIdx ? "is-on" : ""} ${t.secret ? "is-secret" : ""}" data-track-idx="${i}">
      <span class="da-eq" aria-hidden="true"><span></span><span></span><span></span></span>
      <span>${t.artist}</span>
    </button>
  `).join("");
  const disc = document.querySelector(".da-disc");
  if (disc) disc.classList.toggle("is-overclock", Boolean(cur?.secret));
  const stageEl = document.getElementById("zs-stage");
  if (stageEl && cur) {
    stageEl.setAttribute("data-beat-rate", String(cur.beatRate || 1.0));
    stageEl.style.setProperty("--dial-sec", cur.dialSec || "14s");
    stageEl.style.setProperty("--ripple-sec", cur.rippleSec || "2.8s");
  }
}

let shellGreeted = false;
function openShell(open) {
  const shell = document.getElementById("ee-shell");
  if (!shell) return;
  state.shellOpen = typeof open === "boolean" ? open : !state.shellOpen;
  shell.classList.toggle("is-open", state.shellOpen);
  document.body.classList.toggle("ee-shell-open", state.shellOpen);
  if (state.shellOpen) {
    if (arcade) arcade.unlockSecret("shell");
    if (!shellGreeted) {
      shellGreeted = true;
      appendShellLog("cerune-sh 0.13.0 (tty1 · wasm32)", "ok");
      appendShellLog("type `startx` to boot cerune/os desktop · `help` for commands", "dim");
    }
    const inp = document.getElementById("ee-shell-input");
    if (inp) setTimeout(() => inp.focus(), 60);
  }
}

function appendShellLog(text, kind = "") {
  const log = document.getElementById("ee-shell-log");
  if (!log) return;
  const div = document.createElement("div");
  div.className = `ee-shell__line ${kind ? `ee-shell__line--${kind}` : ""}`;
  div.textContent = text;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

function runCeruneCommand(rawInput) {
  const raw = rawInput.trim();
  if (!raw) return;
  appendShellLog(`cerune> ${raw}`, "cmd");

  const parts = raw.toLowerCase().split(/\s+/);
  const cmd = parts[0];
  const arg = parts[1];

  if (cmd === "help" || cmd === "?") {
    appendShellLog(
      [
        "emit <target>  raw <target>  run <code>  startx  dialect  xray  sky  verify",
        "theme <day|night>  lang <ja|en>  welcome <mode>  danmaku  catgame  doodle  secret  clear"
      ].join("\n"),
      "dim"
    );
    return;
  }

  if (cmd === "startx" || cmd === "boot" || cmd === "os" || cmd === "desktop" || (cmd === "init" && arg === "5")) {
    appendShellLog("xinit: handing off tty1 -> cerune-efi…", "ok");
    setTimeout(() => {
      openShell(false);
      launchHokutakaOS();
    }, 260);
    return;
  }

  if (cmd === "clear") {
    const log = document.getElementById("ee-shell-log");
    if (log) log.innerHTML = "";
    return;
  }
  if (cmd === "exit" || cmd === "quit" || cmd === "q") { openShell(false); return; }
  if (cmd === "reset") {
    arcade?.resetSecrets();
    appendShellLog("reset ok", "dim");
    return;
  }
  if (cmd === "danmaku" || cmd === "bullet" || (cmd === "play" && arg === "danmaku")) {
    openShell(false); arcade?.launchDanmaku(); return;
  }
  if (cmd === "catgame" || cmd === "catplay" || (cmd === "play" && arg === "cat")) {
    openShell(false); arcade?.launchCatGame(); return;
  }
  if (cmd === "doodle" || cmd === "draw" || (cmd === "play" && arg === "doodle")) {
    openShell(false); arcade?.launchDoodleCompiler(); return;
  }
  if (cmd === "secret" || cmd === "arcade" || cmd === "room" || cmd === "dex") {
    openShell(false); arcade?.openSecretRoom(); return;
  }
  if (cmd === "credits" || cmd === "fireworks") {
    openShell(false); arcade?.launchCreditsFireworks(); return;
  }
  if (cmd === "kiriban" || cmd === "counter") {
    director?.goToScene(4);
    showKiriban(false);
    appendShellLog("kiriban: ok", "ok");
    return;
  }
  if (cmd === "emit") {
    if (!arg || !ALL_EMIT_KEYS.includes(arg)) {
      appendShellLog(`targets: wat, asm, llvm, qbe, c, vm, lir, obj, hir, mir, ssa`, "dim");
      return;
    }
    const key = arg === "native" ? "asm" : arg === "sashimi" ? "obj" : arg;
    loadCeruneCompiler().finally(() => {
      state.emitTarget = key;
      state.emitPinned = true;
      director?.goToScene(0);
      director?.jumpNightToEmit(key);
      const res = compileLiveTarget(key);
      const info = res.live ? `live · ${res.ms.toFixed(1)}ms · ${res.bytes} B` : "ready";
      appendShellLog(`emit -> ${key} (${info})`, "ok");
    });
    return;
  }
  if (cmd === "raw" || cmd === "cat") {
    const key = arg || state.emitTarget;
    loadCeruneCompiler().then(() => {
      const text = getRawEmit(key);
      if (text) appendShellLog(text.slice(0, 900) + (text.length > 900 ? "\n..." : ""), "dim");
      else appendShellLog(`unknown target: ${key}`, "warn");
    }).catch((err) => appendShellLog(String(err), "warn"));
    return;
  }
  if (cmd === "run") {
    const code = raw.slice(3).trim();
    if (!code) {
      appendShellLog("usage: run print(6 * 7);", "dim");
      return;
    }
    loadCeruneCompiler().then(() => {
      try {
        const out = executeLive(code, "vm");
        appendShellLog(out.trim() || "(ok)", "ok");
      } catch (err) {
        appendShellLog(String(err), "warn");
      }
    }).catch((err) => appendShellLog(String(err), "warn"));
    return;
  }
  if (cmd === "dialect" || cmd === "syntax") {
    const name = cycleDialect();
    appendShellLog(`dialect -> ${name}`, "ok");
    return;
  }
  if (cmd === "xray" || cmd === "provenance") {
    const on = toggleXray();
    appendShellLog(`provenance -> ${on ? "on" : "off"}`, "ok");
    return;
  }
  if (cmd === "verify" || cmd === "lean" || cmd === "k") {
    const rt = skyEngine?.getRuntimeInfo();
    if (rt?.ready && rt.functions) {
      const f = rt.functions;
      const err = Math.abs(f.twinkle(1.2, 0.4) - (0.58 + 0.42 * Math.sin(1.6)));
      const bz = f.bezier(0, 100, 200, 300, 0.5);
      appendShellLog(
        `sky.wasm (${rt.metadata.schema}): ${rt.metadata.exports.length} exports live · twinkle Δ=${err.toFixed(5)} · bezier=${bz}`,
        "ok"
      );
    }
    loadCeruneCompiler().then(() => {
      const probe = "let a: infer = 6 * 7;\nprint(a);";
      const t0 = performance.now();
      const outs = ["hir", "mir", "ssa", "vm"].map((p) => executeLive(probe, p).trim());
      const ms = (performance.now() - t0).toFixed(1);
      const ok = outs.every((v) => v === "42");
      appendShellLog(
        `compiler.wasm: hir/mir/ssa/vm => [${outs.join(", ")}] ${ok ? "matched" : "mismatch"} (${ms}ms)`,
        ok ? "ok" : "warn"
      );
      if (triggerSparkBurst) triggerSparkBurst(0x7ef2be, 42, 0.04);
    }).catch(() => {});
    return;
  }
  if (cmd === "paths" || cmd === "cranelift") {
    const idx = Math.min(state.pathCount - 36, PATH_ADDITIONS.length - 1);
    state.pathCount += 1;
    const msg = state.pathCount <= 40 ? PATH_ADDITIONS[idx] : `${state.pathCount} paths`;
    appendShellLog(msg, "warn");
    return;
  }
  if (cmd === "du" || cmd === "storage" || cmd === "df") {
    appendShellLog("68.4 GiB  cerune/target/debug", "warn");
    return;
  }
  if (cmd === "white" || cmd === "color") {
    const w = cycleWhite200();
    appendShellLog(`#${String(w.id).padStart(3, "0")}/200 ${w.name} (${w.hex})`, "ok");
    return;
  }
  if (cmd === "nerune") {
    const stageEl = document.getElementById("zs-stage");
    if (stageEl) {
      stageEl.classList.remove("ee-nerune");
      void stageEl.offsetWidth;
      stageEl.classList.add("ee-nerune");
    }
    appendShellLog("nerune: ok", "ok");
    return;
  }
  if (cmd === "zangyo") {
    const stageEl = document.getElementById("zs-stage");
    if (stageEl) {
      const on = stageEl.classList.toggle("ee-zangyo");
      appendShellLog(on ? "zangyo: on" : "zangyo: off", on ? "warn" : "ok");
    }
    return;
  }
  if (cmd === "sky" || cmd === "night") {
    const m = arg ? skyEngine?.setSky(arg) : skyEngine?.nextSky();
    director?.goToScene(0);
    siteExp?.syncMenuState();
    if (m) appendShellLog(`sky -> ${m.id} (${m.label})`, "ok");
    return;
  }
  if (cmd === "theme") {
    const next = arg === "day" || arg === "night" ? arg : (siteExp?.getTheme() === "night" ? "day" : "night");
    siteExp?.setTheme(next, true);
    appendShellLog(`theme -> ${next}`, "ok");
    return;
  }
  if (cmd === "lang" || cmd === "i18n") {
    const next = arg === "en" || arg === "ja" ? arg : (siteExp?.getLang() === "ja" ? "en" : "ja");
    siteExp?.setLang(next, true);
    appendShellLog(`lang -> ${next}`, "ok");
    return;
  }
  if (cmd === "welcome" || cmd === "opening") {
    const mode = OPENING_MODES.includes(arg) ? arg : OPENING_MODES[Math.floor(Math.random() * OPENING_MODES.length)];
    openShell(false);
    siteExp?.playOpening(mode, { resetToTop: true });
    return;
  }
  if (cmd === "cats" || cmd === "nyan" || cmd === "cat") {
    spawnPawParade();
    appendShellLog("🐾", "ok");
    return;
  }

  appendShellLog(`unknown: ${raw}`, "warn");
}

/* ==========================================================================
   Master Zero-Scroll Animation Director
   ========================================================================== */
function startDirector(initialScene = 0) {
  let nightSubPhase = -1;
  let lastEmitKey = "";
  let lastTypedLen = -1;
  let cachedSource = "";

  function triggerScanSweep(cssColor) {
    const scan = document.getElementById("zs-code-scan");
    const stage = document.querySelector(".da-sky-code-stage");
    if (stage && cssColor) stage.style.setProperty("--scan-col", cssColor);
    if (!scan) return;
    scan.classList.remove("is-sweep");
    void scan.offsetWidth;
    scan.classList.add("is-sweep");
  }

  function renderCompiledLines(target, res, delayStep = 65) {
    const linesEl = document.getElementById("zs-code-lines");
    const tagEl = document.getElementById("zs-sky-phase");
    const telEl = document.getElementById("zs-sky-telemetry");
    if (!linesEl || !tagEl) return;

    tagEl.textContent = `cerune · ${res.meta.label}`;
    if (telEl) {
      if (res.live && res.ms !== null) {
        const pinTag = state.emitPinned && target === state.emitTarget ? " · pinned" : "";
        telEl.textContent = `live · ${res.ms.toFixed(1)}ms${pinTag}`;
        telEl.classList.add("is-live");
      } else {
        telEl.textContent = "";
        telEl.classList.remove("is-live");
      }
    }

    linesEl.innerHTML = res.lines.map((line, i) => {
      const isHex = /^00 61 73 6d/.test(line.trim());
      const cls = isHex ? "da-cl da-cl--hex" : (i === 1 && target === "ssa" ? "da-cl da-cl--fold" : "da-cl da-cl--in");
      return `<span class="${cls}" style="animation-delay:${i * delayStep}ms">${highlightEmittedLine(line, res.target)}</span>`;
    }).join("");

    triggerScanSweep(res.meta.css);
    if (triggerSparkBurst) triggerSparkBurst(res.meta.color, target === "mir" ? 22 : 34, 0.032);
  }

  function syncEmitButtons(activeKey, isEmitPhase) {
    const strip = document.getElementById("zs-emit-strip");
    if (!strip) return;
    strip.classList.toggle("is-emit-phase", isEmitPhase);
    strip.querySelectorAll("[data-emit-btn]").forEach((btn) => {
      btn.classList.toggle("is-on", btn.getAttribute("data-emit-btn") === activeKey);
    });
  }

  function updateNightCode(sec) {
    const tagEl = document.getElementById("zs-sky-phase");
    const linesEl = document.getElementById("zs-code-lines");
    const telEl = document.getElementById("zs-sky-telemetry");
    if (!tagEl || !linesEl) return;

    const profile = PROFILES[state.dialectIdx];
    const sub = sec < 2.8 ? 0 : sec < 5.0 ? 1 : sec < 7.2 ? 2 : 3;

    // During EMIT phase (7.2s..13.6s), live-cascade across backends unless user pinned one
    let emitKey = state.emitTarget;
    if (sub === 3 && !state.emitPinned) {
      const slot = Math.min(EMIT_CASCADE.length - 1, Math.floor((sec - 7.2) / 1.28));
      emitKey = EMIT_CASCADE[Math.max(0, slot)];
    }

    if (sub !== nightSubPhase || (sub === 3 && emitKey !== lastEmitKey)) {
      const phaseChanged = sub !== nightSubPhase;
      nightSubPhase = sub;
      if (sub === 3) lastEmitKey = emitKey;
      else lastEmitKey = "";

      const pipe = document.getElementById("zs-sky-pipeline");
      if (pipe) {
        pipe.querySelectorAll("[data-pipe]").forEach((el) => {
          const p = Number(el.getAttribute("data-pipe"));
          el.classList.toggle("is-on", p === sub);
          el.classList.toggle("is-done", p < sub);
        });
      }

      if (sub === 0) {
        const fmt = formatLiveSource(profile.id);
        cachedSource = fmt.code;
        tagEl.textContent = state.dialectIdx === 0
          ? (isCustomSource() ? "cerune · sky.ceru *" : "cerune · sky.ceru")
          : `cerune · ${profile.name}`;
        if (telEl) {
          if (fmt.live && fmt.ms !== null) {
            telEl.textContent = `live · ${fmt.ms.toFixed(1)}ms`;
            telEl.classList.add("is-live");
          } else {
            telEl.textContent = "";
            telEl.classList.remove("is-live");
          }
        }
        linesEl.innerHTML = "";
        lastTypedLen = -1;
        syncEmitButtons(state.emitTarget, false);
        if (phaseChanged) triggerScanSweep("#9fcff0");
      } else if (sub === 1) {
        renderCompiledLines("mir", compileLiveTarget("mir"), 60);
        syncEmitButtons(state.emitTarget, false);
      } else if (sub === 2) {
        renderCompiledLines("ssa", compileLiveTarget("ssa"), 65);
        syncEmitButtons(state.emitTarget, false);
      } else {
        state.emitTarget = emitKey;
        renderCompiledLines(emitKey, compileLiveTarget(emitKey), 55);
        syncEmitButtons(emitKey, true);
      }
    }

    if (sub === 0) {
      const len = Math.floor(Math.min(1, sec / 2.3) * cachedSource.length);
      if (len !== lastTypedLen) {
        lastTypedLen = len;
        linesEl.innerHTML = `<span class="da-cl">${highlightSkySource(cachedSource.slice(0, len))}<span class="da-sky-cursor"></span></span>`;
      }
    }
  }

  function applySceneDOM(prevIdx = null, dir = "next") {
    const stageEl = document.getElementById("zs-stage");
    if (!stageEl) return;
    stageEl.setAttribute("data-scene", String(state.sceneIdx));

    const scenes = document.querySelectorAll(".zs-scene");
    scenes.forEach((el, idx) => {
      el.classList.remove("is-active", "is-past", "is-entering-next", "is-entering-prev", "is-leaving-next", "is-leaving-prev");
      if (idx === state.sceneIdx) {
        el.classList.add("is-active");
        if (prevIdx !== null && prevIdx !== idx) {
          void el.offsetWidth;
          el.classList.add(dir === "prev" ? "is-entering-prev" : "is-entering-next");
        }
      } else if (prevIdx !== null && idx === prevIdx) {
        void el.offsetWidth;
        el.classList.add(dir === "prev" ? "is-leaving-prev" : "is-leaving-next");
      }
    });

    document.querySelectorAll("[data-goto-scene]").forEach((btn) => {
      const target = Number(btn.getAttribute("data-goto-scene"));
      btn.classList.toggle("is-current", target === state.sceneIdx);
      btn.classList.toggle("is-active", target === state.sceneIdx);
      btn.classList.toggle("is-done", target < state.sceneIdx);
    });

    if (state.sceneIdx !== 0 && state.editingCode) closeCodeEditor();
    if (state.sceneIdx === 0) {
      nightSubPhase = -1;
      lastEmitKey = "";
      lastTypedLen = -1;
      state.emitPinned = false;
    }
    siteExp?.syncTheaterScene(state.sceneIdx);
  }

  function resetScroll() {
    window.scrollTo(0, 0);
    const stageEl = document.getElementById("zs-stage");
    if (stageEl) {
      stageEl.scrollTop = 0;
      stageEl.scrollLeft = 0;
    }
  }

  function triggerDawnBloom() {
    const flash = document.getElementById("zs-dawn-flash");
    if (!flash) return;
    flash.classList.remove("is-bloom");
    void flash.offsetWidth;
    flash.classList.add("is-bloom");
  }

  function triggerPageSheen(dir) {
    const sheen = document.getElementById("zs-page-sheen");
    if (!sheen) return;
    sheen.classList.remove("is-turn-next", "is-turn-prev");
    void sheen.offsetWidth;
    sheen.classList.add(dir === "prev" ? "is-turn-prev" : "is-turn-next");
  }

  function goToScene(idx, dirHint = null) {
    const prevIdx = state.sceneIdx;
    const nextIdx = (idx + SCENES.length) % SCENES.length;
    if (nextIdx === prevIdx) return;
    // Forward page turn on progression, plus seamless loop forward from Links (4) -> Night (0) or Intro (1)
    const isLoopForward = prevIdx === SCENES.length - 1 && (nextIdx === 0 || nextIdx === 1);
    const dir = dirHint || (nextIdx < prevIdx && !isLoopForward ? "prev" : "next");
    // Each new night after finishing a full loop greets with a different sky!
    if (prevIdx === SCENES.length - 1 && nextIdx === 0) {
      skyEngine?.nextSky();
      siteExp?.syncMenuState();
    }
    const stageEl = document.getElementById("zs-stage");
    if (stageEl) stageEl.setAttribute("data-dir", dir);
    state.sceneIdx = nextIdx;
    sceneElapsed = 0;
    applySceneDOM(prevIdx, dir);
    if (prevIdx === 0 && nextIdx === 1) triggerDawnBloom();
    else triggerPageSheen(dir);
    resetScroll();
  }

  function resetNightSubPhase() {
    nightSubPhase = -1;
    lastEmitKey = "";
    lastTypedLen = -1;
    if (state.sceneIdx === 0) updateNightCode(sceneElapsed);
  }

  function showNightSourceImmediate() {
    sceneElapsed = 2.4;
    nightSubPhase = -1;
    lastEmitKey = "";
    lastTypedLen = -1;
    updateNightCode(sceneElapsed);
  }

  function jumpNightPhase(pipeIdx) {
    const times = [2.2, 3.0, 5.2, 7.4];
    sceneElapsed = times[pipeIdx] ?? 7.4;
    if (pipeIdx !== 3) state.emitPinned = false;
    nightSubPhase = -1;
    lastEmitKey = "";
    lastTypedLen = -1;
    updateNightCode(sceneElapsed);
  }

  function restartTopScene() {
    if (state.sceneIdx !== 0) {
      state.sceneIdx = 0;
      applySceneDOM(null, "next");
    } else {
      nightSubPhase = -1;
      lastEmitKey = "";
      lastTypedLen = -1;
      state.emitPinned = false;
      siteExp?.syncTheaterScene(0);
    }
    sceneElapsed = 0;
    updateNightCode(0);
  }

  function jumpNightToEmit(targetKey = null) {
    if (targetKey) {
      state.emitTarget = targetKey;
      state.emitPinned = true;
    }
    sceneElapsed = 7.6;
    nightSubPhase = -1;
    lastEmitKey = "";
    updateNightCode(sceneElapsed);
  }

  state.sceneIdx = initialScene;
  applySceneDOM();
  lastFrameTime = performance.now();

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) lastFrameTime = performance.now();
  });

  const tick = (now) => {
    requestAnimationFrame(tick);
    if (document.hidden) {
      lastFrameTime = now;
      return;
    }
    const dt = Math.min(0.08, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    const mobileScrolled = window.innerWidth <= 900 && window.scrollY > 12;
    const pinnedNight = state.sceneIdx === 0 && (state.emitPinned || state.editingCode);
    const paused = !state.playing || state.hoverPaused || state.welcomeOpen || state.menuOpen || state.shellOpen || state.overlayOpen || mobileScrolled || pinnedNight;
    if (!paused) sceneElapsed += dt;

    const dur = SCENES[state.sceneIdx].duration;
    const horizon = document.querySelector(".zs-horizon");
    if (state.sceneIdx !== 0 && state.editingCode) closeCodeEditor();
    if (state.sceneIdx === 0) {
      updateNightCode(sceneElapsed);
      if (horizon) {
        const dawnLift = Math.max(0, Math.min(1, (sceneElapsed - 8.8) / 3.2));
        horizon.style.opacity = String(Math.min(1, 0.72 + dawnLift * 0.28).toFixed(2));
        horizon.style.transform = `scaleY(${(1 + dawnLift * 0.42).toFixed(2)})`;
      }
    } else if (horizon && horizon.style.opacity) {
      horizon.style.opacity = "";
      horizon.style.transform = "";
    }

    const fills = document.querySelectorAll(".zs-seg__fill");
    const frac = Math.min(1, sceneElapsed / dur);
    fills.forEach((fill, idx) => {
      if (idx < state.sceneIdx) fill.style.transform = "scaleX(1)";
      else if (idx === state.sceneIdx) fill.style.transform = `scaleX(${frac})`;
      else fill.style.transform = "scaleX(0)";
    });
    const theaterFill = document.getElementById("zs-theater-progress-fill");
    if (theaterFill && state.sceneIdx === 0) {
      theaterFill.style.transform = `scaleX(${frac})`;
    }

    if (!paused && sceneElapsed >= dur) {
      goToScene(state.sceneIdx + 1, "next");
    }
  };
  requestAnimationFrame(tick);

  window.addEventListener("wheel", (e) => {
    if (window.innerWidth <= 900 || state.welcomeOpen || state.shellOpen || state.overlayOpen || siteExp?.isMenuOpen()) return;
    const primary = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(primary) < 12) return;
    const now = performance.now();
    if (now < wheelCooldown) return;
    wheelCooldown = now + 720;
    goToScene(state.sceneIdx + (primary > 0 ? 1 : -1), primary > 0 ? "next" : "prev");
  }, { passive: true });

  // Mobile Touch Swipe Scene Switching (with tactile horizontal drag feedback) + Night Sky Trail
  let touchStartX = 0;
  let touchStartY = 0;
  let touchStartTime = 0;
  let lastTrailAt = 0;
  let swipingSceneEl = null;

  function clearSwipeFeedback() {
    if (swipingSceneEl) {
      swipingSceneEl.style.removeProperty("--swipe-x");
      swipingSceneEl.classList.remove("is-swiping");
      swipingSceneEl = null;
    }
  }

  window.addEventListener("touchstart", (e) => {
    if (state.welcomeOpen || state.menuOpen || state.shellOpen || state.overlayOpen || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartX = t.clientX;
    touchStartY = t.clientY;
    touchStartTime = performance.now();
    swipingSceneEl = document.querySelector(".zs-scene.is-active");
  }, { passive: true });

  window.addEventListener("touchmove", (e) => {
    if (state.welcomeOpen || state.menuOpen || state.shellOpen || state.overlayOpen || e.touches.length !== 1) return;
    const t = e.touches[0];

    if (touchStartTime && swipingSceneEl && window.innerWidth <= 900) {
      const dx = t.clientX - touchStartX;
      const dy = t.clientY - touchStartY;
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        const damped = Math.max(-22, Math.min(22, dx * 0.22));
        swipingSceneEl.classList.add("is-swiping");
        swipingSceneEl.style.setProperty("--swipe-x", `${damped.toFixed(1)}px`);
      }
    }

    if (state.sceneIdx !== 0) return;
    const now = performance.now();
    if (now - lastTrailAt < 55) return;
    lastTrailAt = now;
    if (triggerSparkBurst) {
      triggerSparkBurst(0x8ee0fc, 7, 0.02, t.clientX / window.innerWidth, t.clientY / window.innerHeight);
    }
    if (Math.random() < 0.22) {
      const tok = document.createElement("div");
      tok.className = "ee-token-pop";
      tok.textContent = SKY_TOKENS[Math.floor(Math.random() * SKY_TOKENS.length)];
      tok.style.left = `${t.clientX}px`;
      tok.style.top = `${t.clientY}px`;
      document.body.appendChild(tok);
      setTimeout(() => tok.remove(), 1100);
    }
  }, { passive: true });

  window.addEventListener("touchcancel", () => {
    touchStartTime = 0;
    clearSwipeFeedback();
  }, { passive: true });

  window.addEventListener("touchend", (e) => {
    clearSwipeFeedback();
    if (state.welcomeOpen || state.menuOpen || state.shellOpen || state.overlayOpen || !touchStartTime || e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartX;
    const dy = t.clientY - touchStartY;
    const dt = performance.now() - touchStartTime;
    touchStartTime = 0;
    // Horizontal swipe (> 54px and clearly horizontal so vertical scrolling never misfires)
    if (dt < 650 && Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      if (dx < 0) goToScene(state.sceneIdx + 1, "next");
      else goToScene(state.sceneIdx - 1, "prev");
    }
  }, { passive: true });

  window.addEventListener("hashchange", () => {
    const target = resolveHashScene();
    if (target !== null) goToScene(target);
    requestAnimationFrame(resetScroll);
  });
  window.addEventListener("load", resetScroll);
  requestAnimationFrame(resetScroll);

  window.addEventListener("keydown", (e) => {
    if (state.overlayOpen || state.welcomeOpen) return;
    const isTypingInput = e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA");

    if (e.key === "Escape") {
      if (state.editingCode) { closeCodeEditor(); return; }
      if (state.shellOpen) { openShell(false); return; }
      if (state.xray) { toggleXray(false); return; }
      return;
    }
    if (isTypingInput) return;

    const lowKey = e.key.toLowerCase();
    if (lowKey === KONAMI_SEQ[konamiPos]) {
      konamiPos += 1;
      if (konamiPos === KONAMI_SEQ.length) {
        konamiPos = 0;
        arcade?.launchDanmaku();
        return;
      }
    } else {
      konamiPos = lowKey === KONAMI_SEQ[0] ? 1 : 0;
    }

    if (e.key === "`" || e.key === ":") {
      e.preventDefault();
      openShell();
      return;
    }
    if (lowKey === "x") {
      toggleXray();
      return;
    }

    if (e.key.length === 1 && /^[a-z]$/i.test(e.key)) {
      keyBuffer = (keyBuffer + lowKey).slice(-12);
      clearTimeout(keyBufferTimer);
      keyBufferTimer = setTimeout(() => { keyBuffer = ""; }, 2200);
      if (keyBuffer.endsWith("cerune")) {
        keyBuffer = "";
        openShell(true);
        return;
      }
      if (keyBuffer.endsWith("sashimi")) {
        keyBuffer = "";
        loadCeruneCompiler().finally(() => {
          goToScene(0);
          jumpNightToEmit("obj");
        });
        return;
      }
    }

    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key >= "1" && e.key <= "5") {
      e.preventDefault();
      goToScene(Number(e.key) - 1);
      return;
    }

    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      goToScene(state.sceneIdx + 1, "next");
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      goToScene(state.sceneIdx - 1, "prev");
    } else if (e.key === " ") {
      e.preventDefault();
      state.playing = !state.playing;
      syncPlayBtn();
    }
  });

  const hoverSelector = ".zs-scenes a, .zs-scenes button, .da-work, .da-social-item, .da-piece, .da-sky-code-stage, #zs-theme-pop";
  document.addEventListener("pointerover", (e) => {
    if (e.target.closest(hoverSelector)) state.hoverPaused = true;
  });
  document.addEventListener("pointerout", (e) => {
    if (!e.relatedTarget || !e.relatedTarget.closest?.(hoverSelector)) state.hoverPaused = false;
  });

  return { goToScene, resetNightSubPhase, showNightSourceImmediate, jumpNightPhase, jumpNightToEmit, restartTopScene };
}

function syncPlayBtn() {
  const btn = document.getElementById("zs-play-btn");
  if (btn) {
    btn.textContent = state.playing ? "⏸ Pause" : "▶ Play";
    btn.setAttribute("aria-pressed", String(!state.playing));
  }
}

function exposeDevToolsAPI() {
  window.cerune = {
    help: () => {
      console.log(
        "%ccerune%c secret · danmaku · catgame · doodle · shell · xray · dialect · emit · sky · sakuga · kiriban",
        "color:#8ee0fc;font-weight:bold",
        "color:#94a3b8;font-family:monospace"
      );
    },
    secret: () => arcade?.openSecretRoom(),
    danmaku: () => arcade?.launchDanmaku(),
    catgame: () => arcade?.launchCatGame(),
    doodle: () => arcade?.launchDoodleCompiler(),
    credits: () => arcade?.launchCreditsFireworks(),
    shell: () => openShell(true),
    boot: () => launchHokutakaOS(),
    startx: () => launchHokutakaOS(),
    xray: () => toggleXray(),
    dialect: () => cycleDialect(),
    emit: (target = "wat") => { openShell(true); runCeruneCommand(`emit ${target}`); },
    verify: () => { openShell(true); runCeruneCommand("verify"); },
    paths: () => { openShell(true); runCeruneCommand("paths"); },
    kiriban: () => { director?.goToScene(4); showKiriban(false); },
    sky: (mode) => {
      const m = mode !== undefined ? skyEngine?.setSky(mode) : skyEngine?.nextSky();
      director?.goToScene(0);
      siteExp?.syncMenuState();
      if (m) showToast(m.label, 1400);
      return m;
    },
    theme: (t) => siteExp?.setTheme(t ?? (siteExp?.getTheme() === "night" ? "day" : "night"), true),
    lang: (l) => siteExp?.setLang(l ?? (siteExp?.getLang() === "ja" ? "en" : "ja"), true),
    welcome: (mode = "cover") => siteExp?.playOpening(mode, { resetToTop: true }),
    sakuga: () => starSeeker?.openSakuga(),
    white: () => cycleWhite200(),
    cats: () => spawnPawParade(),
    inspect: async (target = "wat") => {
      await loadCeruneCompiler();
      return getRawEmit(target);
    },
    run: async (code, path = "vm") => {
      await loadCeruneCompiler();
      return executeLive(code, path);
    },
    get compilerReady() { return isCompilerReady(); },
    get wasm() { return skyEngine?.getRuntimeInfo() ?? null; }
  };

  console.log("%c🐾 cerune.help()", "color:#6a8396;font-family:monospace");
}

let editCompileTimer = null;

function compileEditorInput(immediate = false) {
  const ta = document.getElementById("zs-code-textarea");
  const msg = document.getElementById("zs-code-editmsg");
  const tel = document.getElementById("zs-sky-telemetry");
  if (!ta) return;

  const run = () => {
    loadCeruneCompiler().then(() => {
      const res = applyCustomSource(ta.value);
      if (res.ok) {
        skyEngine?.setTwinkleParams({ base: res.base, amp: res.amp, speed: res.speed });
        if (msg) {
          msg.textContent = `compiled · ${res.ms.toFixed(1)}ms · sky updated`;
          msg.classList.remove("is-err");
        }
        if (tel) {
          tel.textContent = `live · ${res.ms.toFixed(1)}ms`;
          tel.classList.add("is-live");
        }
        if (triggerSparkBurst) triggerSparkBurst(0x7ef2be, 18, 0.024);
      } else if (msg) {
        msg.textContent = res.error;
        msg.classList.add("is-err");
      }
    }).catch(() => {
      if (msg) {
        msg.textContent = "compiler unavailable";
        msg.classList.add("is-err");
      }
    });
  };

  clearTimeout(editCompileTimer);
  if (immediate) run();
  else editCompileTimer = setTimeout(run, 260);
}

function openCodeEditor() {
  const linesEl = document.getElementById("zs-code-lines");
  const boxEl = document.getElementById("zs-code-editbox");
  const ta = document.getElementById("zs-code-textarea");
  const btn = document.getElementById("zs-code-edit-btn");
  const msg = document.getElementById("zs-code-editmsg");
  const tagEl = document.getElementById("zs-sky-phase");
  if (!linesEl || !boxEl || !ta) return;

  state.editingCode = true;
  linesEl.hidden = true;
  boxEl.hidden = false;
  ta.value = getEditableSource();
  if (btn) btn.classList.add("is-on");
  if (tagEl) tagEl.textContent = "cerune · edit sky.ceru";
  if (msg) {
    msg.textContent = "live compile · edit twinkle()";
    msg.classList.remove("is-err");
  }
  loadCeruneCompiler().catch(() => {});
  setTimeout(() => ta.focus(), 30);
}

function closeCodeEditor(skipRefresh = false) {
  const linesEl = document.getElementById("zs-code-lines");
  const boxEl = document.getElementById("zs-code-editbox");
  const ta = document.getElementById("zs-code-textarea");
  const btn = document.getElementById("zs-code-edit-btn");
  if (!linesEl || !boxEl) return;

  if (editCompileTimer) {
    clearTimeout(editCompileTimer);
    editCompileTimer = null;
    if (ta && isCompilerReady()) {
      const res = applyCustomSource(ta.value);
      if (res.ok) skyEngine?.setTwinkleParams({ base: res.base, amp: res.amp, speed: res.speed });
    }
  }
  state.editingCode = false;
  boxEl.hidden = true;
  linesEl.hidden = false;
  if (btn) btn.classList.remove("is-on");
  if (!skipRefresh && state.sceneIdx === 0) director?.showNightSourceImmediate();
}

function bindEvents() {
  const codeTa = document.getElementById("zs-code-textarea");
  if (codeTa) {
    codeTa.addEventListener("input", () => compileEditorInput(false));
    codeTa.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        compileEditorInput(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeCodeEditor();
      }
    });
  }
  document.addEventListener("selectionchange", () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const secretEl = document.getElementById("ee-white-secret");
    if (secretEl && sel.containsNode(secretEl, true)) {
      arcade?.unlockSecret("white_text");
    }
  });

  document.addEventListener("dblclick", (e) => {
    if (e.target.closest("[data-doodle-trigger]")) arcade?.launchDoodleCompiler();
    if (e.target.closest("#zs-sky-phase")) openShell(true);
  });

  // Mobile-friendly Long-Press (600ms) on "Hokutaka" opens hidden Cerune Shell
  let longPressTimer = null;
  document.addEventListener("pointerdown", (e) => {
    if (e.target.closest("[data-title-egg]")) {
      clearTimeout(longPressTimer);
      longPressTimer = setTimeout(() => openShell(true), 600);
    }
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => {
    document.addEventListener(ev, () => clearTimeout(longPressTimer));
  });

  document.addEventListener("submit", (e) => {
    if (e.target && e.target.id === "ee-shell-form") {
      e.preventDefault();
      const inp = document.getElementById("ee-shell-input");
      if (!inp) return;
      const val = inp.value;
      inp.value = "";
      runCeruneCommand(val);
    }
  });

  // Subtle tactile 3D tilt on Atelier sketchbook
  const sketchEl = document.querySelector(".da-piece__sketch");
  if (sketchEl) {
    sketchEl.addEventListener("pointermove", (e) => {
      const r = sketchEl.getBoundingClientRect();
      const rx = (((e.clientY - r.top) / r.height) - 0.5) * -7;
      const ry = (((e.clientX - r.left) / r.width) - 0.5) * 7;
      sketchEl.style.setProperty("--sk-rx", `${rx.toFixed(2)}deg`);
      sketchEl.style.setProperty("--sk-ry", `${ry.toFixed(2)}deg`);
    }, { passive: true });
    sketchEl.addEventListener("pointerleave", () => {
      sketchEl.style.setProperty("--sk-rx", "0deg");
      sketchEl.style.setProperty("--sk-ry", "0deg");
    });
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-close-shell]")) { openShell(false); return; }
    if (e.target.closest("[data-open-shell]")) { openShell(true); return; }
    const chipCmd = e.target.closest("[data-shell-cmd]");
    if (chipCmd) {
      runCeruneCommand(chipCmd.getAttribute("data-shell-cmd"));
      return;
    }
    if (e.target.closest("[data-secret-star]")) { arcade?.launchDanmaku(); return; }
    if (e.target.closest("[data-launch-cat]")) { arcade?.launchCatGame(); return; }

    if (e.target.closest("#ee-white-secret")) {
      const ws = document.getElementById("ee-white-secret");
      if (ws) ws.classList.add("is-revealed");
      arcade?.unlockSecret("white_text");
      return;
    }

    if (e.target.closest("[data-kiriban-trigger]")) {
      state.kiribanClicks += 1;
      if (state.kiribanClicks >= 3) {
        state.kiribanClicks = 0;
        showKiriban(false);
      }
      return;
    }
    if (e.target.closest("[data-kiriban-next]")) { showKiriban(true); return; }

    if (e.target.closest("[data-logo-trigger]")) {
      state.logoClicks += 1;
      if (state.logoClicks >= 3) {
        state.logoClicks = 0;
        toggleXray();
      }
      director?.goToScene(0);
      return;
    }

    const gotoBtn = e.target.closest("[data-goto-scene]");
    if (gotoBtn && director) {
      director.goToScene(Number(gotoBtn.getAttribute("data-goto-scene")));
      return;
    }

    if (e.target.closest("[data-toggle-play]")) {
      state.playing = !state.playing;
      syncPlayBtn();
      return;
    }

    const pipeBtn = e.target.closest("[data-pipe]");
    if (pipeBtn && director) {
      if (state.editingCode) closeCodeEditor(true);
      const p = Number(pipeBtn.getAttribute("data-pipe"));
      loadCeruneCompiler().finally(() => {
        director.jumpNightPhase(p);
      });
      return;
    }

    const emitBtn = e.target.closest("[data-emit-btn]");
    if (emitBtn && director) {
      if (state.editingCode) closeCodeEditor(true);
      const key = emitBtn.getAttribute("data-emit-btn");
      if (state.emitPinned && state.emitTarget === key) {
        state.emitPinned = false;
        director.resetNightSubPhase();
        return;
      }
      loadCeruneCompiler().finally(() => {
        director.jumpNightToEmit(key);
      });
      return;
    }

    if (e.target.closest("[data-code-edit]")) {
      if (state.editingCode) closeCodeEditor();
      else openCodeEditor();
      return;
    }
    if (e.target.closest("[data-code-done]")) {
      closeCodeEditor();
      return;
    }
    if (e.target.closest("[data-code-reset]")) {
      const def = resetCustomSource();
      skyEngine?.setTwinkleParams(def);
      const ta = document.getElementById("zs-code-textarea");
      const msg = document.getElementById("zs-code-editmsg");
      if (ta) ta.value = getEditableSource();
      if (msg) {
        msg.textContent = "reset · default sky.ceru";
        msg.classList.remove("is-err");
      }
      director?.resetNightSubPhase();
      return;
    }

    if (e.target.closest("[data-dialect-trigger]")) {
      if (state.editingCode || e.target.closest("#zs-code-editbox")) return;
      if (window.getSelection?.().toString().trim()) return;
      cycleDialect();
      return;
    }

    const titleEl = e.target.closest("[data-title-egg]");
    if (titleEl) {
      state.titleClicks += 1;
      if (triggerSparkBurst) triggerSparkBurst(0x8ee0fc, 18, 0.025, e.clientX / window.innerWidth, e.clientY / window.innerHeight);
      if (state.titleClicks === 5) {
        titleEl.classList.add("is-decompiled");
        titleEl.textContent = "fn hokutaka() -> 0x686f6b75";
        if (triggerSparkBurst) triggerSparkBurst(0x7ef2be, 55, 0.06);
        arcade?.unlockSecret("decompile");
      } else if (state.titleClicks >= 6) {
        state.titleClicks = 0;
        titleEl.classList.remove("is-decompiled");
        titleEl.textContent = "Hokutaka";
      }
      return;
    }

    const trackBtn = e.target.closest("[data-track-idx]");
    if (trackBtn) {
      state.trackIdx = Number(trackBtn.getAttribute("data-track-idx"));
      renderTracksUI();
      return;
    }

    if (e.target.closest("[data-next-track]")) {
      state.discClicks += 1;
      if (state.discClicks >= 4 && !state.secretTrackUnlocked) {
        state.secretTrackUnlocked = true;
        state.trackIdx = 3;
        arcade?.unlockSecret("secret_track");
      } else {
        const list = getTracks();
        state.trackIdx = (state.trackIdx + 1) % list.length;
      }
      renderTracksUI();
      return;
    }

    const catEl = e.target.closest("[data-cat-trigger]");
    if (catEl) {
      state.catClicks += 1;
      catEl.classList.remove("is-hop");
      void catEl.offsetWidth;
      catEl.classList.add("is-hop");
      const el = document.createElement("div");
      el.className = "da-paw-pop";
      el.textContent = "🐾";
      el.style.left = `${e.clientX || window.innerWidth - 60}px`;
      el.style.top = `${e.clientY || window.innerHeight - 80}px`;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 900);
      if (state.catClicks >= 5) {
        state.catClicks = 0;
        spawnPawParade();
      }
      return;
    }

    if (state.sceneIdx === 0 && e.target.closest("[data-night-canvas]") && !e.target.closest("a, button, .ee-shell, .ee-arcade-backdrop")) {
      if (triggerSparkBurst) {
        triggerSparkBurst(0x8ee0fc, 20, 0.03, e.clientX / window.innerWidth, e.clientY / window.innerHeight);
      }
      const tok = document.createElement("div");
      tok.className = "ee-token-pop";
      tok.textContent = SKY_TOKENS[Math.floor(Math.random() * SKY_TOKENS.length)];
      tok.style.left = `${e.clientX}px`;
      tok.style.top = `${e.clientY}px`;
      document.body.appendChild(tok);
      setTimeout(() => tok.remove(), 1200);
    }
  });
}

let osModulePromise = null;
function launchHokutakaOS() {
  if (state.osOpen) return;
  state.osOpen = true;
  state.overlayOpen = true;
  if (!osModulePromise) osModulePromise = import("./cerune-os.js");
  osModulePromise.then(({ launchCeruneOS }) => {
    launchCeruneOS({
      getTheme: () => siteExp?.getTheme?.() || "day",
      setTheme: (t) => siteExp?.setTheme?.(t, true),
      getSkyInfo: () => skyEngine?.getRuntimeInfo?.() ?? null,
      setTwinkleParams: (p) => skyEngine?.setTwinkleParams?.(p),
      triggerSparkBurst: (...args) => triggerSparkBurst?.(...args),
      showToast,
      launchDanmaku: () => arcade?.launchDanmaku(),
      launchCatGame: () => arcade?.launchCatGame(),
      launchDoodleCompiler: () => arcade?.launchDoodleCompiler(),
      openSecretRoom: () => arcade?.openSecretRoom(),
      showKiriban: () => { director?.goToScene(4); showKiriban(false); },
      cycleWhite200: () => cycleWhite200(),
      getTracks: () => getTracks(),
      setTrack: (idx) => { state.trackIdx = idx; renderTracksUI(); },
      onExit: () => {
        state.osOpen = false;
        state.overlayOpen = false;
      }
    });
  }).catch((err) => {
    state.osOpen = false;
    state.overlayOpen = false;
    showToast(`boot failed: ${String(err).slice(0, 48)}`, 2400);
  });
}

function init() {
  arcade = createArcadeHub({
    showToast,
    setOverlayOpen: (open) => { state.overlayOpen = open || state.osOpen; },
    onDeployConstellation: (paths) => {
      state.constellationPaths = paths;
      renderConstellationOverlay();
    },
    triggerSparkBurst: (...args) => { if (triggerSparkBurst) triggerSparkBurst(...args); },
    goToScene: (idx) => { if (director) director.goToScene(idx); }
  });

  refreshDialectSnippets();
  renderTracksUI();
  bindEvents();
  exposeDevToolsAPI();

  const hashScene = resolveHashScene();
  const initialScene = hashScene ?? 0;
  director = startDirector(initialScene);
  starSeeker = initStarSeeker();
  skyEngine = mountSkyCanvas(document.getElementById("zs-three"), {
    getSceneIdx: () => state.sceneIdx
  });
  triggerSparkBurst = (...args) => skyEngine?.triggerSparkBurst(...args);

  siteExp = createSiteExperience({
    hasHashTarget: hashScene !== null,
    getSkyId: () => skyEngine?.getSkyMode()?.id || "astrolabe",
    getRuntimeInfo: () => skyEngine?.getRuntimeInfo(),
    onSelectSky: (skyId) => {
      skyEngine?.setSky(skyId);
      if (state.sceneIdx !== 0) director?.goToScene(0);
    },
    onWelcomeBlockingChange: (blocking) => {
      state.welcomeOpen = blocking;
    },
    onMenuOpenChange: (open) => {
      state.menuOpen = open;
    },
    onStartScene0: () => {
      director?.restartTopScene();
    },
    onOpeningReveal: () => {
      triggerSparkBurst?.(0x8ee0fc, 20, 0.022);
    },
    onEnterFromTheater: () => {
      director?.goToScene(1, "next");
    },
    isCompilerReady
  });

  // Non-blocking background load of the real Cerune 0.13.0 Wasm compiler
  const warmCompiler = () => {
    loadCeruneCompiler()
      .then(() => {
        siteExp?.notifyCompilerReady();
        if (state.sceneIdx === 0 && !state.welcomeOpen) director?.resetNightSubPhase();
      })
      .catch(() => {});
  };
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(warmCompiler, { timeout: 600 });
  } else {
    setTimeout(warmCompiler, 180);
  }

  // Optional direct boot query (`?os=1`) for quick previewing
  if (new URLSearchParams(window.location.search).get("os") === "1") {
    setTimeout(() => launchHokutakaOS(), 120);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
