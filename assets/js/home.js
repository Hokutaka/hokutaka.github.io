import { createArcadeHub } from "./cerune-arcade.js";
import { initStarSeeker } from "./star-seeker.js";
import { mountSkyCanvas } from "./sky-canvas.js";

const BASE_TRACKS = [
  { artist: "somunia",            secret: false, beatRate: 0.84, dialSec: "19s",  rippleSec: "3.4s" },
  { artist: "Foreground Eclipse", secret: false, beatRate: 1.34, dialSec: "8.5s", rippleSec: "1.9s" },
  { artist: "凋叶棕",              secret: false, beatRate: 1.04, dialSec: "13s",  rippleSec: "2.6s" }
];
const SECRET_TRACK = { artist: "Cerune VM — 0x48 0xC7 (68 GiB Mix)", secret: true, beatRate: 1.88, dialSec: "1.4s", rippleSec: "1.05s" };

const SCENES = [
  { id: "night",   label: "Top",           duration: 12.2 },
  { id: "morning", label: "Intro",         duration: 6.2 },
  { id: "profile", label: "About & Works", duration: 9.5 },
  { id: "atelier", label: "Atelier",       duration: 7.5 },
  { id: "links",   label: "Links",         duration: 9.0 }
];

const DIALECTS = [
  {
    name: "Classic × Braces",
    night: [
      "fn hokutaka() {",
      '  let dev: infer = ["code", "3d/cad", "wasm"];',
      '  draw("doodles");',
      "}"
    ].join("\n"),
    about: 'let dev: infer = ["Web", "CAD"];\nlet lab: infer = ["Compiler", "Wasm"];',
    works: "export { Whitebase, Cerune, Tint };",
    atelier: 'draw("doodles") |> listen("music");',
    pages: "import {\n  Blog, Notes, Bookshelf\n};",
    links: "use { X, GitHub, Pixiv, Skeb };"
  },
  {
    name: "Minimal × Braces",
    night: [
      "fn hokutaka() {",
      '  dev: = ["code", "3d/cad", "wasm"];',
      '  draw("doodles");',
      "}"
    ].join("\n"),
    about: 'dev: = ["Web", "CAD"];\nlab: = ["Compiler", "Wasm"];',
    works: "export { Whitebase, Cerune, Tint };",
    atelier: 'draw("doodles") |> listen("music")',
    pages: "import { Blog, Notes, Bookshelf }",
    links: "use { X, GitHub, Pixiv, Skeb }"
  },
  {
    name: "Classic × Indent",
    night: [
      "fn hokutaka():",
      '    let dev: infer = ["code", "3d/cad", "wasm"]',
      '    draw("doodles")'
    ].join("\n"),
    about: 'let dev: infer = ["Web", "CAD"]\nlet lab: infer = ["Compiler", "Wasm"]',
    works: "export:\n    Whitebase, Cerune, Tint",
    atelier: 'draw("doodles")\n    |> listen("music")',
    pages: "import:\n    Blog, Notes, Bookshelf",
    links: "use: X, GitHub, Pixiv, Skeb"
  },
  {
    name: "Minimal × Indent",
    night: [
      "hokutaka():",
      '    dev: = ["code", "3d/cad", "wasm"]',
      '    draw("doodles")'
    ].join("\n"),
    about: 'dev: = ["Web", "CAD"]\nlab: = ["Compiler", "Wasm"]',
    works: "export: Whitebase, Cerune, Tint",
    atelier: 'draw "doodles" |> listen "music"',
    pages: "import: Blog, Notes, Bookshelf",
    links: "use: X, GitHub, Pixiv, Skeb"
  }
];

const EMIT_TARGETS = {
  native: {
    tag: "cerune · native (provenance)",
    color: 0x8ee0fc,
    html: `
      <span class="da-cl da-cl--in" style="animation-delay:0ms"><span class="kw">mov</span>  rax, @hokutaka  <span class="dim">; src:1:1</span></span>
      <span class="da-cl da-cl--in" style="animation-delay:90ms"><span class="kw">ret</span></span>
      <span class="da-cl da-cl--hex">48 c7 c0 68 6f 6b 75 c3</span>
    `
  },
  wat: {
    tag: "cerune · wat (wasm)",
    color: 0x7ef2be,
    html: `
      <span class="da-cl da-cl--in" style="animation-delay:0ms">(<span class="kw">func</span> <span class="reg">$hokutaka</span> (<span class="kw">result</span> i64)</span>
      <span class="da-cl da-cl--in" style="animation-delay:80ms">  i64.const <span class="num">0x686f6b75</span>)</span>
      <span class="da-cl da-cl--hex">00 61 73 6d 01 00 00 00</span>
    `
  },
  llvm: {
    tag: "cerune · llvm ir",
    color: 0xb9b2ff,
    html: `
      <span class="da-cl da-cl--in" style="animation-delay:0ms"><span class="kw">define</span> i64 <span class="reg">@hokutaka</span>() {</span>
      <span class="da-cl da-cl--in" style="animation-delay:80ms">  <span class="kw">ret</span> i64 <span class="num">1752132469</span></span>
      <span class="da-cl da-cl--in" style="animation-delay:150ms">}</span>
    `
  },
  qbe: {
    tag: "cerune · qbe il",
    color: 0x9de4fd,
    html: `
      <span class="da-cl da-cl--in" style="animation-delay:0ms"><span class="kw">export function</span> l <span class="reg">$hokutaka</span>() {</span>
      <span class="da-cl da-cl--in" style="animation-delay:80ms"><span class="dim">@start</span>  <span class="kw">ret</span> <span class="num">42</span></span>
      <span class="da-cl da-cl--in" style="animation-delay:150ms">}</span>
    `
  },
  c: {
    tag: "cerune · c backend",
    color: 0x8ee0fc,
    html: `
      <span class="da-cl da-cl--in" style="animation-delay:0ms"><span class="kw">int64_t</span> hokutaka(<span class="kw">void</span>) {</span>
      <span class="da-cl da-cl--in" style="animation-delay:80ms">  <span class="kw">return</span> <span class="num">0x686f6b75</span>; <span class="dim">/* C23 */</span></span>
      <span class="da-cl da-cl--in" style="animation-delay:150ms">}</span>
    `
  },
  vm: {
    tag: "cerune · bytecode vm",
    color: 0xb2aaff,
    html: `
      <span class="da-cl da-cl--in" style="animation-delay:0ms">0000: <span class="kw">PUSH_STR</span>  <span class="num">"code+doodles"</span></span>
      <span class="da-cl da-cl--in" style="animation-delay:80ms">0004: <span class="kw">CALL_HOST</span> @draw</span>
      <span class="da-cl da-cl--in" style="animation-delay:150ms">0008: <span class="kw">HALT</span>      <span class="dim">; ok</span></span>
    `
  },
  hir: {
    tag: "cerune · hir interp",
    color: 0x7ef2be,
    html: `
      <span class="da-cl da-cl--in" style="animation-delay:0ms"><span class="kw">HirFn</span>(hokutaka) -&gt; <span class="reg">Infer</span></span>
      <span class="da-cl da-cl--in" style="animation-delay:90ms">  └ <span class="kw">Eval</span>: <span class="num">build</span> + <span class="num">draw</span></span>
    `
  },
  lir: {
    tag: "cerune · lir (regalloc)",
    color: 0xf9b8d4,
    html: `
      <span class="da-cl da-cl--in" style="animation-delay:0ms"><span class="reg">vreg0</span> -&gt; <span class="kw">rax</span>  <span class="dim">; abi: sysv</span></span>
      <span class="da-cl da-cl--in" style="animation-delay:80ms"><span class="kw">lea</span>  rax, [rip + @cats]</span>
      <span class="da-cl da-cl--in" style="animation-delay:150ms"><span class="kw">ret</span></span>
    `
  },
  sashimi: {
    tag: "sashimi · object emitter",
    color: 0xf9a8d4,
    html: `
      <span class="da-cl da-cl--in" style="animation-delay:0ms"><span class="kw">.text</span>  0x0000  hokutaka.o</span>
      <span class="da-cl da-cl--hex">7f 45 4c 46 02 01 01 00</span>
    `
  }
};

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
  shellOpen: false,
  overlayOpen: false,
  trackIdx: 0,
  secretTrackUnlocked: false,
  dialectIdx: 0,
  dialectClicks: 0,
  emitTarget: "native",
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

function highlightSkySource(raw) {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/("[^"]*")/g, '<span class="num">$1</span>')
    .replace(/\b(fn|let|mut|return|i64|infer)\b/g, '<span class="kw">$1</span>')
    .replace(/(\*|\+|-&gt;|:=|: =)/g, '<span class="op">$1</span>')
    .replace(/\b(\d+)\b/g, '<span class="num">$1</span>');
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
  const d = DIALECTS[state.dialectIdx];
  document.querySelectorAll("[data-dialect-slot]").forEach((el) => {
    const slot = el.getAttribute("data-dialect-slot");
    if (d[slot]) el.innerHTML = highlightCode(d[slot]);
  });
  if (director) director.resetNightSubPhase();
}

function cycleDialect() {
  state.dialectIdx = (state.dialectIdx + 1) % DIALECTS.length;
  state.dialectClicks += 1;
  refreshDialectSnippets();
  if (state.sceneIdx === 0 && director) {
    director.showNightSourceImmediate();
  }
  if (arcade) arcade.unlockSecret("dialect");
  const d = DIALECTS[state.dialectIdx];
  if (state.dialectClicks % 5 === 0) {
    showToast(`${state.pathCount} paths`, 1400);
  } else {
    showToast(d.name, 1400);
  }
  if (triggerSparkBurst) triggerSparkBurst(0xb9b2ff, 22, 0.02);
  return d.name;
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

function openShell(open) {
  const shell = document.getElementById("ee-shell");
  if (!shell) return;
  state.shellOpen = typeof open === "boolean" ? open : !state.shellOpen;
  shell.classList.toggle("is-open", state.shellOpen);
  document.body.classList.toggle("ee-shell-open", state.shellOpen);
  if (state.shellOpen) {
    if (arcade) arcade.unlockSecret("shell");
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
        "emit <target>  dialect  xray  sky  verify  paths  du  white  cats",
        "danmaku  catgame  doodle  kiriban  secret  clear"
      ].join("\n"),
      "dim"
    );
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
    if (!arg || !EMIT_TARGETS[arg]) {
      appendShellLog(`targets: ${Object.keys(EMIT_TARGETS).join(", ")}`, "dim");
      return;
    }
    state.emitTarget = arg;
    director?.goToScene(0);
    director?.jumpNightToEmit();
    appendShellLog(`emit -> ${arg}`, "ok");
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
    appendShellLog(`verifying ${state.pathCount} paths...`, "dim");
    setTimeout(() => {
      appendShellLog(`ok (${state.pathCount}/${state.pathCount})`, "ok");
      if (triggerSparkBurst) triggerSparkBurst(0x7ef2be, 42, 0.04);
    }, 340);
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
    if (m) appendShellLog(`sky -> ${m.id} (${m.label})`, "ok");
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
  let lastTypedLen = -1;

  function updateNightCode(sec) {
    const tagEl = document.getElementById("zs-sky-phase");
    const linesEl = document.getElementById("zs-code-lines");
    if (!tagEl || !linesEl) return;

    const dialect = DIALECTS[state.dialectIdx];
    const nightSource = dialect.night;
    const sub = sec < 3.6 ? 0 : sec < 6.4 ? 1 : sec < 9.3 ? 2 : 3;

    if (sub !== nightSubPhase) {
      nightSubPhase = sub;
      const pipe = document.getElementById("zs-sky-pipeline");
      if (pipe) {
        pipe.querySelectorAll("[data-pipe]").forEach((el) => {
          const p = Number(el.getAttribute("data-pipe"));
          el.classList.toggle("is-on", p === sub);
          el.classList.toggle("is-done", p < sub);
        });
      }
      if (sub === 0) {
        tagEl.textContent = state.dialectIdx === 0 ? "cerune" : `cerune · ${dialect.name.toLowerCase()}`;
        linesEl.innerHTML = "";
        lastTypedLen = -1;
      } else if (sub === 1) {
        tagEl.textContent = "cerune · mir";
        linesEl.innerHTML = `
          <span class="da-cl da-cl--in" style="animation-delay:0ms"><span class="dim">bb0:</span></span>
          <span class="da-cl da-cl--in" style="animation-delay:70ms">  <span class="reg">%0</span> = <span class="kw">call</span> @build(<span class="num">3</span>)</span>
          <span class="da-cl da-cl--in" style="animation-delay:140ms">  <span class="reg">%1</span> = <span class="kw">nop</span>  <span class="dim">; extra noise</span></span>
          <span class="da-cl da-cl--in" style="animation-delay:210ms">  <span class="reg">%2</span> = <span class="kw">call</span> @draw(%0)</span>
          <span class="da-cl da-cl--in" style="animation-delay:280ms">  <span class="kw">ret</span> %2</span>
        `;
        if (triggerSparkBurst) triggerSparkBurst(0xb2aaff, 24, 0.015);
      } else if (sub === 2) {
        tagEl.textContent = "cerune · ssa";
        linesEl.innerHTML = `
          <span class="da-cl da-cl--dead">  %1 = nop  ; extra noise</span>
          <span class="da-cl da-cl--fold" style="animation-delay:240ms">  <span class="num">%self</span> = <span class="kw">fuse</span> @code, @doodles</span>
          <span class="da-cl da-cl--in" style="animation-delay:360ms">  <span class="kw">ret</span> %self</span>
        `;
        if (triggerSparkBurst) triggerSparkBurst(0x6ee7b7, 36, 0.025);
      } else {
        const target = EMIT_TARGETS[state.emitTarget] || EMIT_TARGETS.native;
        tagEl.textContent = target.tag;
        linesEl.innerHTML = target.html;
        if (triggerSparkBurst) triggerSparkBurst(target.color, 40, 0.06);
      }
    }

    if (sub === 0) {
      const len = Math.floor(Math.min(1, sec / 2.8) * nightSource.length);
      if (len !== lastTypedLen) {
        lastTypedLen = len;
        linesEl.innerHTML = `<span class="da-cl">${highlightSkySource(nightSource.slice(0, len))}<span class="da-sky-cursor"></span></span>`;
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

    if (state.sceneIdx === 0) {
      nightSubPhase = -1;
      lastTypedLen = -1;
    }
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
    lastTypedLen = -1;
    if (state.sceneIdx === 0) updateNightCode(sceneElapsed);
  }

  function showNightSourceImmediate() {
    sceneElapsed = 2.85;
    nightSubPhase = -1;
    lastTypedLen = -1;
    updateNightCode(sceneElapsed);
  }

  function jumpNightToEmit() {
    sceneElapsed = 9.5;
    nightSubPhase = -1;
    updateNightCode(sceneElapsed);
  }

  state.sceneIdx = initialScene;
  applySceneDOM();
  lastFrameTime = performance.now();

  const tick = (now) => {
    requestAnimationFrame(tick);
    const dt = Math.min(0.08, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    const paused = !state.playing || state.hoverPaused || state.shellOpen || state.overlayOpen;
    if (!paused) sceneElapsed += dt;

    const dur = SCENES[state.sceneIdx].duration;
    const horizon = document.querySelector(".zs-horizon");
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
    fills.forEach((fill, idx) => {
      if (idx < state.sceneIdx) fill.style.transform = "scaleX(1)";
      else if (idx === state.sceneIdx) fill.style.transform = `scaleX(${Math.min(1, sceneElapsed / dur)})`;
      else fill.style.transform = "scaleX(0)";
    });

    if (!paused && sceneElapsed >= dur) {
      goToScene(state.sceneIdx + 1, "next");
    }
  };
  requestAnimationFrame(tick);

  window.addEventListener("wheel", (e) => {
    if (window.innerWidth <= 900 || state.shellOpen || state.overlayOpen) return;
    const primary = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(primary) < 12) return;
    const now = performance.now();
    if (now < wheelCooldown) return;
    wheelCooldown = now + 720;
    goToScene(state.sceneIdx + (primary > 0 ? 1 : -1), primary > 0 ? "next" : "prev");
  }, { passive: true });

  // Mobile Touch Swipe Scene Switching + Night Sky Finger Starlight Trail!
  let touchStartX = 0;
  let touchStartY = 0;
  let touchStartTime = 0;
  let lastTrailAt = 0;

  window.addEventListener("touchstart", (e) => {
    if (state.shellOpen || state.overlayOpen || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartX = t.clientX;
    touchStartY = t.clientY;
    touchStartTime = performance.now();
  }, { passive: true });

  window.addEventListener("touchmove", (e) => {
    if (state.sceneIdx !== 0 || state.shellOpen || state.overlayOpen || e.touches.length !== 1) return;
    const now = performance.now();
    if (now - lastTrailAt < 55) return;
    lastTrailAt = now;
    const t = e.touches[0];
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

  window.addEventListener("touchend", (e) => {
    if (state.shellOpen || state.overlayOpen || !touchStartTime || e.changedTouches.length !== 1) return;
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
    if (state.overlayOpen) return;
    const isTypingInput = e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA");

    if (e.key === "Escape") {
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
        state.emitTarget = "sashimi";
        goToScene(0);
        jumpNightToEmit();
        return;
      }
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

  const hoverSelector = ".zs-scenes a, .zs-scenes button, .da-work, .da-page-link, .da-social-item";
  document.addEventListener("pointerover", (e) => {
    if (e.target.closest(hoverSelector)) state.hoverPaused = true;
  });
  document.addEventListener("pointerout", (e) => {
    if (!e.relatedTarget || !e.relatedTarget.closest?.(hoverSelector)) state.hoverPaused = false;
  });

  return { goToScene, resetNightSubPhase, showNightSourceImmediate, jumpNightToEmit };
}

function syncPlayBtn() {
  const btn = document.getElementById("zs-play-btn");
  if (btn) btn.textContent = state.playing ? "⏸ Pause" : "▶ Play";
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
    xray: () => toggleXray(),
    dialect: () => cycleDialect(),
    emit: (target = "wat") => { openShell(true); runCeruneCommand(`emit ${target}`); },
    verify: () => { openShell(true); runCeruneCommand("verify"); },
    paths: () => { openShell(true); runCeruneCommand("paths"); },
    kiriban: () => { director?.goToScene(4); showKiriban(false); },
    sky: (mode) => {
      const m = mode !== undefined ? skyEngine?.setSky(mode) : skyEngine?.nextSky();
      director?.goToScene(0);
      if (m) showToast(m.label, 1400);
      return m;
    },
    sakuga: () => starSeeker?.openSakuga(),
    white: () => cycleWhite200(),
    cats: () => spawnPawParade()
  };

  console.log("%c🐾 cerune.help()", "color:#6a8396;font-family:monospace");
}

function bindEvents() {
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

    if (e.target.closest("[data-dialect-trigger]")) {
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

function init() {
  arcade = createArcadeHub({
    showToast,
    setOverlayOpen: (open) => { state.overlayOpen = open; },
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

  const initialScene = resolveHashScene() ?? 0;
  director = startDirector(initialScene);
  starSeeker = initStarSeeker();
  skyEngine = mountSkyCanvas(document.getElementById("zs-three"), {
    getSceneIdx: () => state.sceneIdx
  });
  triggerSparkBurst = (...args) => skyEngine?.triggerSparkBurst(...args);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
