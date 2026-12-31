import { createArcadeHub } from "./cerune-arcade.js";
import { initStarSeeker } from "./star-seeker.js";

const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";

const BASE_TRACKS = [
  { artist: "somunia",            secret: false, beatRate: 0.84, dialSec: "19s",  rippleSec: "3.4s" },
  { artist: "Foreground Eclipse", secret: false, beatRate: 1.34, dialSec: "8.5s", rippleSec: "1.9s" },
  { artist: "凋叶棕",              secret: false, beatRate: 1.04, dialSec: "13s",  rippleSec: "2.6s" }
];
const SECRET_TRACK = { artist: "Cerune VM — 0x48 0xC7 (68 GiB Mix)", secret: true, beatRate: 1.88, dialSec: "1.4s", rippleSec: "1.05s" };

const SCENES = [
  { id: "night",   label: "01 Night",   duration: 12.2 },
  { id: "morning", label: "02 Morning", duration: 6.2 },
  { id: "profile", label: "03 Profile", duration: 9.5 },
  { id: "atelier", label: "04 Atelier", duration: 7.5 },
  { id: "links",   label: "05 Links",   duration: 9.0 }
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
  { num: "000036", note: "キリ番踏みました！BBSへ報告してください（※BBSはありません）" },
  { num: "000037", note: "ニアピン！あと1人で36経路だったのに" },
  { num: "000777", note: "ゾロ目キリ番！記念に何か Cerune で書いてください" },
  { num: "068400", note: "target/debug の容量 (68.4 GiB) に到達しました" }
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
   Starfield Renderer: Three.js (CDN ESM) with Seamless 2D Canvas Fallback
   ========================================================================== */
function mountCanvasFallback(container) {
  const canvas = document.createElement("canvas");
  canvas.className = "st-three-canvas";
  container.innerHTML = "";
  container.appendChild(canvas);
  const ctx = canvas.getContext("2d");

  let w = 0;
  let h = 0;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(container.clientWidth, 320);
    h = Math.max(container.clientHeight, 320);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  const colors = ["#e6f7ff", "#c4bfff", "#8ee0fc", "#ffffff"];
  const stars = Array.from({ length: 180 }, (_, i) => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: 0.7 + Math.random() * 1.6,
    v: 4 + Math.random() * 12,
    ph: Math.random() * Math.PI * 2,
    color: colors[i % colors.length]
  }));
  const sparks = [];
  let meteor = { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, cd: 3.5 };

  triggerSparkBurst = (colorHex, count, speedX = 0.03, normX = null, normY = null) => {
    const hex = `#${colorHex.toString(16).padStart(6, "0")}`;
    const ox = normX !== null ? normX * w : (w >= 900 ? w * 0.64 : w * 0.5);
    const oy = normY !== null ? normY * h : h * 0.48;
    for (let i = 0; i < count; i++) {
      sparks.push({
        x: ox + (Math.random() - 0.5) * 40,
        y: oy + (Math.random() - 0.5) * 30,
        vx: (normX !== null ? (Math.random() - 0.5) * 140 : speedX * 2200 + Math.random() * 80),
        vy: (Math.random() - 0.5) * 90,
        life: 0.9,
        color: hex
      });
    }
  };

  let prev = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    const t = now * 0.001;
    ctx.clearRect(0, 0, w, h);

    for (const s of stars) {
      s.x += s.v * dt;
      if (s.x > w + 4) s.x = -4;
      ctx.globalAlpha = 0.45 + 0.45 * Math.sin(t * 1.8 + s.ph);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!meteor.active) {
      meteor.cd -= dt;
      if (meteor.cd <= 0) {
        meteor = { active: true, x: w * (0.45 + Math.random() * 0.45), y: h * (0.12 + Math.random() * 0.2), vx: -320, vy: 130, life: 1, cd: 5 + Math.random() * 4 };
      }
    } else {
      meteor.x += meteor.vx * dt;
      meteor.y += meteor.vy * dt;
      meteor.life -= dt * 1.4;
      ctx.globalAlpha = Math.max(0, Math.sin(meteor.life * Math.PI) * 0.72);
      ctx.strokeStyle = "#bcecff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(meteor.x, meteor.y);
      ctx.lineTo(meteor.x - meteor.vx * 0.14, meteor.y - meteor.vy * 0.14);
      ctx.stroke();
      if (meteor.life <= 0) meteor.active = false;
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 1.1;
      if (p.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  requestAnimationFrame(loop);
}

async function mountStarfield(container) {
  if (!container) return;

  let THREE;
  try {
    THREE = await import(THREE_CDN);
  } catch {
    mountCanvasFallback(container);
    return;
  }

  const w = Math.max(container.clientWidth, 320);
  const h = Math.max(container.clientHeight, 320);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    mountCanvasFallback(container);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  renderer.domElement.className = "st-three-canvas";
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
  camera.position.z = 9;

  const tc = document.createElement("canvas");
  tc.width = 64;
  tc.height = 64;
  const tg = tc.getContext("2d");
  const grad = tg.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.28, "rgba(220,245,255,0.85)");
  grad.addColorStop(0.6, "rgba(155,215,255,0.22)");
  grad.addColorStop(1, "rgba(155,215,255,0)");
  tg.fillStyle = grad;
  tg.fillRect(0, 0, 64, 64);
  const starTex = new THREE.CanvasTexture(tc);
  starTex.needsUpdate = true;

  // Delicate 4-point cross-diffraction sparkle texture for hero stars
  const sc = document.createElement("canvas");
  sc.width = 96;
  sc.height = 96;
  const sg = sc.getContext("2d");
  const sGrad = sg.createRadialGradient(48, 48, 1, 48, 48, 36);
  sGrad.addColorStop(0, "rgba(255,255,255,1)");
  sGrad.addColorStop(0.22, "rgba(218,238,255,0.72)");
  sGrad.addColorStop(0.55, "rgba(176,196,245,0.14)");
  sGrad.addColorStop(1, "rgba(176,196,245,0)");
  sg.fillStyle = sGrad;
  sg.fillRect(0, 0, 96, 96);
  sg.save();
  sg.translate(48, 48);
  for (let arm = 0; arm < 2; arm++) {
    const lg = sg.createLinearGradient(-44, 0, 44, 0);
    lg.addColorStop(0, "rgba(255,255,255,0)");
    lg.addColorStop(0.45, "rgba(230,244,255,0.75)");
    lg.addColorStop(0.5, "rgba(255,255,255,1)");
    lg.addColorStop(0.55, "rgba(230,244,255,0.75)");
    lg.addColorStop(1, "rgba(255,255,255,0)");
    sg.fillStyle = lg;
    sg.fillRect(-44, -1.2, 88, 2.4);
    sg.rotate(Math.PI / 2);
  }
  sg.restore();
  const sparkleTex = new THREE.CanvasTexture(sc);
  sparkleTex.needsUpdate = true;

  const STAR_COUNT = 300;
  const starPos = new Float32Array(STAR_COUNT * 3);
  const starColors = new Float32Array(STAR_COUNT * 3);
  const baseColors = new Float32Array(STAR_COUNT * 3);
  const starDrift = [];
  const starPhase = [];
  const palette = [new THREE.Color(0xeef5ff), new THREE.Color(0xcbc7f2), new THREE.Color(0x9fcff0), new THREE.Color(0xffffff)];

  for (let i = 0; i < STAR_COUNT; i++) {
    // 45% gently clustered along a diagonal Milky Way band for real night-sky composition
    const inBand = i % 9 < 4;
    const x = (Math.random() - 0.5) * 24;
    const y = inBand
      ? x * 0.28 + (Math.random() - 0.5) * 4.4
      : (Math.random() - 0.5) * 13;
    starPos[i * 3] = x;
    starPos[i * 3 + 1] = Math.max(-6.8, Math.min(6.8, y));
    starPos[i * 3 + 2] = (Math.random() - 0.5) * 8 - 1;
    const c = palette[i % palette.length];
    baseColors[i * 3] = c.r;
    baseColors[i * 3 + 1] = c.g;
    baseColors[i * 3 + 2] = c.b;
    starColors[i * 3] = c.r;
    starColors[i * 3 + 1] = c.g;
    starColors[i * 3 + 2] = c.b;
    starDrift.push(0.003 + Math.random() * 0.011);
    starPhase.push(Math.random() * Math.PI * 2);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(starColors, 3));
  const starsMat = new THREE.PointsMaterial({
    size: 0.21,
    map: starTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const stars = new THREE.Points(starGeo, starsMat);
  scene.add(stars);

  // 26 bright 4-point Shinkai cross-sparkle stars
  const HERO_COUNT = 26;
  const heroPos = new Float32Array(HERO_COUNT * 3);
  const heroColors = new Float32Array(HERO_COUNT * 3);
  const heroPhase = [];
  for (let i = 0; i < HERO_COUNT; i++) {
    heroPos[i * 3] = (Math.random() - 0.5) * 21;
    heroPos[i * 3 + 1] = (Math.random() - 0.5) * 11;
    heroPos[i * 3 + 2] = (Math.random() - 0.5) * 4 - 1.5;
    heroPhase.push(Math.random() * Math.PI * 2);
  }
  const heroGeo = new THREE.BufferGeometry();
  heroGeo.setAttribute("position", new THREE.BufferAttribute(heroPos, 3));
  heroGeo.setAttribute("color", new THREE.BufferAttribute(heroColors, 3));
  const heroMat = new THREE.PointsMaterial({
    size: 0.58,
    map: sparkleTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const heroStars = new THREE.Points(heroGeo, heroMat);
  scene.add(heroStars);

  // Delicate rising sunlit bokeh motes for Morning & Atelier
  const MOTE_COUNT = 54;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  const moteVelY = [];
  const motePhase = [];
  for (let i = 0; i < MOTE_COUNT; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 20;
    motePos[i * 3 + 1] = (Math.random() - 0.5) * 11;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 5 - 1;
    moteVelY.push(0.004 + Math.random() * 0.007);
    motePhase.push(Math.random() * Math.PI * 2);
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xd8ecfa,
    size: 0.34,
    map: starTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.NormalBlending
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  const meteorPos = new Float32Array(6);
  const meteorGeo = new THREE.BufferGeometry();
  meteorGeo.setAttribute("position", new THREE.BufferAttribute(meteorPos, 3));
  const meteorMat = new THREE.LineBasicMaterial({ color: 0xbcecff, transparent: true, opacity: 0 });
  const meteorLine = new THREE.Line(meteorGeo, meteorMat);
  scene.add(meteorLine);
  const meteor = { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, cooldown: 3.4 };

  const SPARK_COUNT = 120;
  const sparkPos = new Float32Array(SPARK_COUNT * 3);
  const sparkVel = Array.from({ length: SPARK_COUNT }, () => new THREE.Vector3());
  const sparkLife = new Float32Array(SPARK_COUNT);
  for (let i = 0; i < SPARK_COUNT; i++) sparkPos[i * 3 + 2] = -50;
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0x8ee0fc,
    size: 0.26,
    map: starTex,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  scene.add(sparks);

  let sparkCursor = 0;
  let windBoost = 0;

  triggerSparkBurst = (colorHex, count, speedX = 0.03, normX = null, normY = null) => {
    sparkMat.color.setHex(colorHex);
    windBoost = speedX > 0.04 ? 1 : 0.28;
    const originX = normX !== null ? (normX - 0.5) * 14 : (container.clientWidth >= 900 ? 2.4 : 0);
    const originY = normY !== null ? -(normY - 0.5) * 7.5 : 0;
    for (let k = 0; k < count; k++) {
      const idx = sparkCursor++ % SPARK_COUNT;
      sparkPos[idx * 3] = originX + (Math.random() - 0.5) * (normX !== null ? 0.6 : 3.4);
      sparkPos[idx * 3 + 1] = originY + (Math.random() - 0.5) * (normY !== null ? 0.6 : 1.2);
      sparkPos[idx * 3 + 2] = (Math.random() - 0.5) * 0.5;
      const spreadX = normX !== null ? (Math.random() - 0.5) * 0.08 : speedX + Math.random() * 0.045;
      const spreadY = normY !== null ? (Math.random() - 0.5) * 0.08 : 0.008 + Math.random() * 0.025;
      sparkVel[idx].set(spreadX, spreadY, (Math.random() - 0.5) * 0.015);
      sparkLife[idx] = 1.0;
    }
    sparkGeo.attributes.position.needsUpdate = true;
  };

  let targetX = 0;
  let targetY = 0;
  let cursorTargetX = 50;
  let cursorTargetY = 42;
  let cursorCurX = 50;
  let cursorCurY = 42;
  const stageNode = document.getElementById("zs-stage");

  window.addEventListener("pointermove", (e) => {
    const nx = e.clientX / window.innerWidth;
    const ny = e.clientY / window.innerHeight;
    targetX = (nx - 0.5) * 0.45;
    targetY = -(ny - 0.5) * 0.25;
    cursorTargetX = nx * 100;
    cursorTargetY = ny * 100;
  }, { passive: true });

  // Gentle mobile tilt (DeviceOrientation) parallax when supported
  window.addEventListener("deviceorientation", (e) => {
    if (typeof e.gamma !== "number" || typeof e.beta !== "number") return;
    targetX = Math.max(-0.55, Math.min(0.55, e.gamma / 42));
    targetY = Math.max(-0.35, Math.min(0.35, (e.beta - 45) / 55));
  }, { passive: true });

  window.addEventListener("resize", () => {
    const nw = Math.max(container.clientWidth, 240);
    const nh = Math.max(container.clientHeight, 240);
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
  });

  let prevTime = performance.now();
  const renderLoop = (now) => {
    requestAnimationFrame(renderLoop);
    const dt = Math.min(0.05, (now - prevTime) / 1000);
    prevTime = now;
    const tSec = now * 0.001;
    windBoost *= 0.985;

    // Damped ambient light cursor position
    cursorCurX += (cursorTargetX - cursorCurX) * 0.06;
    cursorCurY += (cursorTargetY - cursorCurY) * 0.06;
    if (stageNode) {
      stageNode.style.setProperty("--px", `${cursorCurX.toFixed(2)}%`);
      stageNode.style.setProperty("--py", `${cursorCurY.toFixed(2)}%`);
    }

    const isNight = state.sceneIdx === 0;
    const isDayMotes = state.sceneIdx === 1 || state.sceneIdx === 3;
    starsMat.opacity += ((isNight ? 0.92 : 0) - starsMat.opacity) * 0.05;
    heroMat.opacity += ((isNight ? 0.88 : 0) - heroMat.opacity) * 0.05;
    moteMat.opacity += ((isDayMotes ? 0.56 : 0) - moteMat.opacity) * 0.05;

    stars.position.x += (targetX * 0.55 - stars.position.x) * 0.03;
    stars.position.y += (targetY * 0.35 - stars.position.y) * 0.03;
    heroStars.position.x = stars.position.x * 1.35;
    heroStars.position.y = stars.position.y * 1.35;
    motes.position.x = stars.position.x * 0.7;
    motes.position.y = stars.position.y * 0.5;

    if (starsMat.opacity > 0.01) {
      const sArr = starGeo.attributes.position.array;
      const cArr = starGeo.attributes.color.array;
      for (let i = 0; i < STAR_COUNT; i++) {
        sArr[i * 3] += starDrift[i] * (0.35 + windBoost * 4.5);
        if (sArr[i * 3] > 12) sArr[i * 3] = -12;
        const tw = 0.6 + 0.4 * Math.sin(tSec * 1.8 + starPhase[i]);
        cArr[i * 3] = baseColors[i * 3] * tw;
        cArr[i * 3 + 1] = baseColors[i * 3 + 1] * tw;
        cArr[i * 3 + 2] = baseColors[i * 3 + 2] * tw;
      }
      starGeo.attributes.position.needsUpdate = true;
      starGeo.attributes.color.needsUpdate = true;

      const hcArr = heroGeo.attributes.color.array;
      for (let i = 0; i < HERO_COUNT; i++) {
        const gl = 0.48 + 0.52 * Math.pow(0.5 + 0.5 * Math.sin(tSec * 1.35 + heroPhase[i]), 2);
        hcArr[i * 3] = 0.92 * gl;
        hcArr[i * 3 + 1] = 0.95 * gl;
        hcArr[i * 3 + 2] = 1.0 * gl;
      }
      heroGeo.attributes.color.needsUpdate = true;
    }

    if (moteMat.opacity > 0.01) {
      const mArr = moteGeo.attributes.position.array;
      for (let i = 0; i < MOTE_COUNT; i++) {
        mArr[i * 3 + 1] += moteVelY[i];
        mArr[i * 3] += Math.sin(tSec * 0.65 + motePhase[i]) * 0.0022;
        if (mArr[i * 3 + 1] > 6.2) {
          mArr[i * 3 + 1] = -6.2;
          mArr[i * 3] = (Math.random() - 0.5) * 20;
        }
      }
      moteGeo.attributes.position.needsUpdate = true;
    }

    if (!meteor.active) {
      meteor.cooldown -= dt;
      if (meteor.cooldown <= 0) {
        meteor.active = true;
        meteor.x = (Math.random() - 0.1) * 9;
        meteor.y = 2.6 + Math.random() * 2.4;
        meteor.vx = -0.22 - Math.random() * 0.12;
        meteor.vy = -0.09 - Math.random() * 0.06;
        meteor.life = 1.0;
        meteor.cooldown = 4.5 + Math.random() * 4.5;
      }
    } else {
      meteor.x += meteor.vx;
      meteor.y += meteor.vy;
      meteor.life -= dt * 1.5;
      const mArr = meteorGeo.attributes.position.array;
      mArr[0] = meteor.x;
      mArr[1] = meteor.y;
      mArr[2] = -1;
      mArr[3] = meteor.x - meteor.vx * 5.2;
      mArr[4] = meteor.y - meteor.vy * 5.2;
      mArr[5] = -1;
      meteorGeo.attributes.position.needsUpdate = true;
      meteorMat.opacity = Math.max(0, Math.sin(meteor.life * Math.PI) * 0.72);
      if (meteor.life <= 0) {
        meteor.active = false;
        meteorMat.opacity = 0;
      }
    }

    const pArr = sparkGeo.attributes.position.array;
    for (let i = 0; i < SPARK_COUNT; i++) {
      if (sparkLife[i] > 0.01) {
        sparkLife[i] *= 0.97;
        pArr[i * 3] += sparkVel[i].x;
        pArr[i * 3 + 1] += sparkVel[i].y;
        pArr[i * 3 + 2] += sparkVel[i].z;
      } else {
        pArr[i * 3 + 2] = -50;
      }
    }
    sparkGeo.attributes.position.needsUpdate = true;

    renderer.render(scene, camera);
  };
  requestAnimationFrame(renderLoop);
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
    showToast(`4 frontends × 9 backends = ${state.pathCount} paths  // 一言語とは？`, 3200);
  } else {
    showToast(`cerune frontend: ${d.name}  // 同じ意味、別の見た目`);
  }
  if (triggerSparkBurst) triggerSparkBurst(0xb9b2ff, 22, 0.02);
  return d.name;
}

function toggleXray(force) {
  state.xray = typeof force === "boolean" ? force : !state.xray;
  const stageEl = document.getElementById("zs-stage");
  if (stageEl) stageEl.classList.toggle("ee-xray", state.xray);
  if (state.xray && arcade) arcade.unlockSecret("xray");
  showToast(
    state.xray
      ? "cerune --provenance=on  // IR / 出自透視モード (x で解除)"
      : "cerune --provenance=off"
  );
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
    note.textContent = `人目の訪問者です — ${k.note}`;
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
  showToast("emit @cats -> x86_64  (ねこの隣に 🐾 隠しゲームへの扉が開きました！)", 3200);
}

function cycleWhite200() {
  state.whiteIdx = (state.whiteIdx + 1) % WHITES_200.length;
  const w = WHITES_200[state.whiteIdx];
  document.documentElement.style.setProperty("--day-paper", w.hex);
  showToast(`白は200色あるらしい — #${String(w.id).padStart(3, "0")}/200 ${w.name} (${w.hex})`, 2800);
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
        "games & secrets:",
        "  danmaku   ⚡ 東方風・弾幕最適化シューティング (DEAD CODE BULLET)",
        "  catgame   🐾 ねこの星屑コンパイルキャッチ (CAT.EMIT())",
        "  doodle    ✎ らくがき → Ceruneコード変換＆夜空へ星座デプロイ",
        "  secret    ✦ 秘密の部屋（全10種イースターエッグ実績図鑑）",
        "  kiriban   昔ながらのキリ番アクセスカウンター",
        "  credits   ✦ 夜空の祝福花火",
        "compiler passes:",
        "  emit <native|wat|llvm|qbe|c|vm|hir|lir|sashimi>",
        "  dialect / xray / verify / paths / du / white / nerune / zangyo / cats / reset"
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
    appendShellLog("実績図鑑を 0/10 にリセットしました", "dim");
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
    appendShellLog("キリ番カウンターを起動しました（05 Links 下部）", "ok");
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
    appendShellLog(`ok: night sky backend switched to '${arg}' (${EMIT_TARGETS[arg].tag})`, "ok");
    showToast(`cerune --emit=${arg}`);
    return;
  }
  if (cmd === "dialect" || cmd === "syntax") {
    const name = cycleDialect();
    appendShellLog(`frontend dialect -> ${name}`, "ok");
    return;
  }
  if (cmd === "xray" || cmd === "provenance") {
    const on = toggleXray();
    appendShellLog(`provenance xray -> ${on ? "ON" : "OFF"}`, "ok");
    return;
  }
  if (cmd === "verify" || cmd === "lean" || cmd === "k") {
    appendShellLog(`verifying ${state.pathCount} execution paths (HIR/MIR/SSA/VM/C/WAT/LLVM/QBE/Native)...`, "dim");
    setTimeout(() => {
      appendShellLog(`✔ ${state.pathCount}/${state.pathCount} paths matched  [K eval: ok, Lean proof: ok]`, "ok");
      appendShellLog("⚠ note: 全経路が同じ間違いをしている可能性は 0 ではありません", "warn");
      if (triggerSparkBurst) triggerSparkBurst(0x7ef2be, 42, 0.04);
    }, 380);
    return;
  }
  if (cmd === "paths" || cmd === "cranelift") {
    const idx = Math.min(state.pathCount - 36, PATH_ADDITIONS.length - 1);
    state.pathCount += 1;
    const msg = state.pathCount <= 40 ? PATH_ADDITIONS[idx] : `さらに実験経路を追加 → ${state.pathCount}通り（もう止まりません）`;
    appendShellLog(`「必要ある？コレでよくない？」\n→ ${msg}`, "warn");
    showToast(`Cerune execution paths: ${state.pathCount}`);
    return;
  }
  if (cmd === "du" || cmd === "storage" || cmd === "df") {
    appendShellLog("68.4 GiB   cerune/target/debug\n// 言語仕様より先にストレージ戦略を考えている", "warn");
    return;
  }
  if (cmd === "white" || cmd === "color") {
    const w = cycleWhite200();
    appendShellLog(`white #${String(w.id).padStart(3, "0")}/200: ${w.name} (${w.hex})  // 足りないのはユーザーかも`, "ok");
    return;
  }
  if (cmd === "nerune") {
    const stageEl = document.getElementById("zs-stage");
    if (stageEl) {
      stageEl.classList.remove("ee-nerune");
      void stageEl.offsetWidth;
      stageEl.classList.add("ee-nerune");
    }
    appendShellLog("Nerune bidirectional compiler: extracting Model Semantic IR... 💤", "ok");
    showToast("Cerune-Lang/Nerune — bidirectional pass");
    return;
  }
  if (cmd === "zangyo") {
    const stageEl = document.getElementById("zs-stage");
    if (stageEl) {
      const on = stageEl.classList.toggle("ee-zangyo");
      appendShellLog(
        on
          ? "sashimi: emitted zangyo.o  // やりたかっただけ（定時で帰ろう）"
          : "zangyo mode off  // おつかれさまでした",
        on ? "warn" : "ok"
      );
    }
    return;
  }
  if (cmd === "cats" || cmd === "nyan" || cmd === "cat") {
    spawnPawParade();
    appendShellLog("🐾 Powered by cats. — 0 warnings, 100% purr", "ok");
    return;
  }

  appendShellLog(`error[E042]: unknown pass '${raw}' (try 'help')`, "warn");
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

  function applySceneDOM() {
    const stageEl = document.getElementById("zs-stage");
    if (!stageEl) return;
    stageEl.setAttribute("data-scene", String(state.sceneIdx));

    document.querySelectorAll(".zs-scene").forEach((el, idx) => {
      el.classList.toggle("is-active", idx === state.sceneIdx);
      el.classList.toggle("is-past", idx < state.sceneIdx);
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
    const dir = dirHint || (nextIdx < prevIdx && !(prevIdx === SCENES.length - 1 && nextIdx === 0) ? "prev" : "next");
    const stageEl = document.getElementById("zs-stage");
    if (stageEl) stageEl.setAttribute("data-dir", dir);
    state.sceneIdx = nextIdx;
    sceneElapsed = 0;
    applySceneDOM();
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
      goToScene(state.sceneIdx + 1);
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
    goToScene(state.sceneIdx + (primary > 0 ? 1 : -1));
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
        showToast("cerune shell unlocked // type 'help'");
        return;
      }
      if (keyBuffer.endsWith("sashimi")) {
        keyBuffer = "";
        state.emitTarget = "sashimi";
        goToScene(0);
        jumpNightToEmit();
        showToast("sashimi: emitted hokutaka.o");
        return;
      }
    }

    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      goToScene(state.sceneIdx + 1);
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      goToScene(state.sceneIdx - 1);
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
        "%cCerune Secret Arcade & Compiler API\n%c" +
        "cerune.secret()     — 秘密の部屋（全10種実績図鑑＆ランチャー）\n" +
        "cerune.danmaku()    — ⚡ 弾幕最適化シューティング (DEAD CODE BULLET)\n" +
        "cerune.catgame()    — 🐾 猫の星屑キャッチ (CAT.EMIT())\n" +
        "cerune.doodle()     — ✎ 星座お絵かきコンパイラ (DOODLE → CERUNE)\n" +
        "cerune.credits()    — ✦ 夜空の祝福花火\n" +
        "cerune.shell()      — 隠しコンパイラ端末 ('cerune')\n" +
        "cerune.xray()       — IR / 出自透視モード ('x')\n" +
        "cerune.dialect()    — 4種のフロントエンド文法切替\n" +
        "cerune.emit('wat')  — 夜空の出力経路を変更\n" +
        "cerune.sakuga()     — 24fps 作画タイムシート操作バー\n" +
        "cerune.kiriban()    — キリ番アクセスカウンター",
        "color:#8ee0fc;font-weight:bold;font-size:13px",
        "color:#cbd5e1;font-family:monospace"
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
    sakuga: () => starSeeker?.openSakuga(),
    white: () => cycleWhite200(),
    cats: () => spawnPawParade()
  };

  console.log(
    "%c🐾 Cerune Runtime %c 36 execution paths + 10 hidden secrets ready.",
    "background:#6b66d4;color:#fff;padding:2px 7px;border-radius:4px;font-weight:bold",
    "color:#3699bc;font-family:monospace"
  );
  console.log(
    "%cTry ↑↑↓↓←→←→BA, type 'cerune', drag-select footer whitespace, or call cerune.help()",
    "color:#6a8396;font-family:monospace"
  );
}

function bindEvents() {
  document.addEventListener("selectionchange", () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const secretEl = document.getElementById("ee-white-secret");
    if (secretEl && sel.containsNode(secretEl, true)) {
      arcade?.unlockSecret("white_text", "✦ 反転テキストを見つけた！（↑↑↓↓←→←→BA も試してみて）");
    }
  });

  document.addEventListener("dblclick", (e) => {
    if (e.target.closest("[data-doodle-trigger]")) arcade?.launchDoodleCompiler();
    if (e.target.closest("#zs-sky-phase")) openShell(true);
  });

  // Mobile-friendly Long-Press (600ms) on "Hokutaka" opens hidden Cerune Shell!
  let longPressTimer = null;
  document.addEventListener("pointerdown", (e) => {
    if (e.target.closest("[data-title-egg]")) {
      clearTimeout(longPressTimer);
      longPressTimer = setTimeout(() => {
        openShell(true);
        showToast("cerune shell unlocked // タップでコマンド実行できます");
      }, 600);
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
    const chip = e.target.closest("[data-shell-cmd]");
    if (chip) {
      runCeruneCommand(chip.getAttribute("data-shell-cmd"));
      return;
    }
    if (e.target.closest("[data-close-shell]")) { openShell(false); return; }
    if (e.target.closest("[data-secret-star]")) { arcade?.launchDanmaku(); return; }
    if (e.target.closest("[data-launch-cat]")) { arcade?.launchCatGame(); return; }

    if (e.target.closest("#ee-white-secret")) {
      const ws = document.getElementById("ee-white-secret");
      if (ws) ws.classList.add("is-revealed");
      arcade?.unlockSecret("white_text", "✦ 反転テキストを見つけた！（↑↑↓↓←→←→BA も試してみて）");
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
        showToast("decompiled @hokutaka  // type 'cerune' for compiler shell", 3200);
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
        showToast("unlocked secret track: Cerune VM — 68 GiB Mix", 2800);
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
  mountStarfield(document.getElementById("zs-three"));
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
