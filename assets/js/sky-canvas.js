/* ==========================================================================
   Hokutaka Sky Engine — Cerune 0.13.0 WebAssembly + Retina 2D Generative Canvas
   - Powered live by `cerune/sky.ceru` compiled via `cerune emit-wat-library`
     and `wat2wasm` into `assets/cerune/library.wasm` (with JS fallback).
   - 4 curated night skies randomly selected each visit & softly cycled per loop:
       0: astrolabe (天球図 × 星座)
       1: flow      (銀のフローフィールド)
       2: aurora    (水彩オーロラ × 波紋)
       3: orbits    (星の軌道パス)
   ========================================================================== */

import { createLibrary, metadata as ceruneMetadata } from "../cerune/library.mjs";

const SKY_MODES = [
  { id: "astrolabe", label: "天球図 × 星座" },
  { id: "flow",      label: "銀のフロー" },
  { id: "aurora",    label: "水彩オーロラ" },
  { id: "orbits",    label: "星の軌道パス" }
];

const LAST_SKY_KEY = "hokutaka_last_sky_v1";

function hash2(ix, iy) {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y) {
  return noise2(x, y) * 0.65 + noise2(x * 2.03 + 11.4, y * 2.03 + 7.2) * 0.35;
}

function bezierPt(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
  };
}

function pickInitialSkyIndex() {
  // Respect optional ?sky=astrolabe|flow|aurora|orbits|1..4 for direct inspection
  try {
    const q = new URLSearchParams(window.location.search).get("sky");
    if (q) {
      const byId = SKY_MODES.findIndex((m) => m.id === q.toLowerCase());
      if (byId >= 0) return byId;
      const byNum = Number(q);
      if (byNum >= 1 && byNum <= SKY_MODES.length) return byNum - 1;
    }
  } catch {
    // ignore
  }

  let prevIdx = -1;
  try {
    const raw = sessionStorage.getItem(LAST_SKY_KEY);
    if (raw !== null && raw !== "") {
      const parsed = Number(raw);
      if (Number.isInteger(parsed)) prevIdx = parsed;
    }
  } catch {
    prevIdx = -1;
  }

  const candidates = SKY_MODES.map((_, i) => i).filter((i) => i !== prevIdx);
  const chosen = candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
  try {
    sessionStorage.setItem(LAST_SKY_KEY, String(chosen));
  } catch {
    // ignore
  }
  return chosen;
}

export function mountSkyCanvas(container, { getSceneIdx, onWasmReady } = {}) {
  if (!container) {
    return {
      triggerSparkBurst: () => {},
      nextSky: () => SKY_MODES[0],
      setSky: () => SKY_MODES[0],
      getSkyMode: () => SKY_MODES[0],
      setTwinkleParams: () => {},
      getRuntimeInfo: () => ({ ready: false, engine: "js-fallback", metadata: ceruneMetadata, functions: null })
    };
  }

  // Load real Cerune 0.13.0 WebAssembly module (`cerune/sky.ceru` -> `assets/cerune/library.wasm`)
  let ceruneFns = null;
  (async () => {
    try {
      const res = await fetch("./assets/cerune/library.wasm");
      if (!res.ok) return;
      const bytes = new Uint8Array(await res.arrayBuffer());
      const lib = await createLibrary(bytes);
      ceruneFns = lib.functions;
      onWasmReady?.({
        ready: true,
        engine: "cerune-wasm",
        metadata: ceruneMetadata,
        functions: ceruneFns
      });
    } catch {
      // Fall back gracefully to pure JS math if Wasm is unavailable
    }
  })();

  const canvas = document.createElement("canvas");
  canvas.className = "st-three-canvas";
  container.innerHTML = "";
  container.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  const stageNode = document.getElementById("zs-stage");
  const reducedMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

  let W = 0;
  let H = 0;
  let dpr = 1;
  let skyIdx = pickInitialSkyIndex();
  let skyFade = 1;
  let nightAlpha = getSceneIdx() === 0 ? 1 : 0;
  let dayMoteAlpha = (getSceneIdx() === 1 || getSceneIdx() === 3) ? 1 : 0;

  // Live twinkle curve parameters (updated dynamically when user edits Cerune source!)
  let twBase = 0.58;
  let twAmp = 0.42;
  let twSpeed = 1.0;
  let twBaseTarget = 0.58;
  let twAmpTarget = 0.42;
  let twSpeedTarget = 1.0;
  let isCustomTwinkle = false;

  function setTwinkleParams({ base = 0.58, amp = 0.42, speed = 1.0 } = {}) {
    twBaseTarget = base;
    twAmpTarget = amp;
    twSpeedTarget = speed;
    isCustomTwinkle = Math.abs(base - 0.58) > 0.005 || Math.abs(amp - 0.42) > 0.005 || Math.abs(speed - 1.0) > 0.02;
  }

  // Damped pointer & tilt parallax
  let mx = 0.5;
  let my = 0.44;
  let smx = 0.5;
  let smy = 0.44;
  let pointerActive = false;

  window.addEventListener("pointermove", (e) => {
    mx = e.clientX / Math.max(1, window.innerWidth);
    my = e.clientY / Math.max(1, window.innerHeight);
    pointerActive = true;
  }, { passive: true });

  window.addEventListener("deviceorientation", (e) => {
    if (typeof e.gamma !== "number" || typeof e.beta !== "number") return;
    mx = Math.max(0.05, Math.min(0.95, 0.5 + e.gamma / 84));
    my = Math.max(0.05, Math.min(0.95, 0.5 + (e.beta - 45) / 110));
  }, { passive: true });

  // Procedural elements
  let stars = [];
  let flowParticles = [];
  let orbitPaths = [];
  let dayMotes = [];
  const ripples = [];
  const sparks = [];
  let meteor = { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, cd: 3.8 };

  function makeFlowParticle(randomProgress, colPrefix) {
    let x = Math.random() * W * 1.15 - W * 0.1;
    let y = Math.random() * H * 1.15 - H * 0.05;
    const maxLife = 4.6 + Math.random() * 5.0;
    const speed = 24 + Math.random() * 22;
    const maxPts = 28 + Math.floor(Math.random() * 24);
    const pts = [{ x, y }];
    // Warm-start initial flow strokes so frame 1 already shows silky ribbons
    if (randomProgress) {
      const warmSteps = 10 + Math.floor(Math.random() * 14);
      for (let s = 0; s < warmSteps; s++) {
        const angle = ceruneFns
          ? ceruneFns.flow_angle(x, y, 0)
          : (-0.32 + (fbm(x * 0.0022, y * 0.0022) - 0.5) * 2.15);
        x += Math.cos(angle) * speed * 0.06;
        y += Math.sin(angle) * speed * 0.06;
        pts.push({ x, y });
      }
    }
    return {
      x,
      y,
      pts,
      maxPts,
      life: randomProgress ? (0.18 + Math.random() * 0.64) * maxLife : 0,
      maxLife,
      speed,
      col: colPrefix,
      w: 0.55 + Math.random() * 0.55
    };
  }

  function seedSceneData() {
    stars = [];
    const cols = ["#ffffff", "#dcebff", "#cbc7f2", "#a8d4f4", "#fff0db"];
    for (let i = 0; i < 220; i++) {
      const isHero = i < 9;
      let x = Math.random();
      let y = Math.random();
      if (isHero) {
        y = i % 2 === 0 ? 0.08 + Math.random() * 0.24 : 0.7 + Math.random() * 0.22;
      }
      const inText = !isHero && y > 0.32 && y < 0.68 && x > 0.08 && x < 0.92;
      stars.push({
        x,
        y,
        r: isHero ? 1.55 : (Math.random() < 0.78 ? 0.55 + Math.random() * 0.55 : 1.0 + Math.random() * 0.55),
        baseA: (inText ? 0.32 : 0.74) * (0.45 + Math.random() * 0.55),
        ph: Math.random() * Math.PI * 2,
        sp: 0.7 + Math.random() * 1.4,
        hero: isHero,
        col: cols[i % 7 === 0 ? 4 : i % 4],
        depth: 0.3 + Math.random() * 0.9
      });
    }

    const fCols = [
      "rgba(232, 240, 255,",
      "rgba(180, 212, 246,",
      "rgba(204, 198, 240,",
      "rgba(155, 204, 240,"
    ];
    flowParticles = Array.from({ length: 92 }, (_, i) => makeFlowParticle(true, fCols[i % fCols.length]));

    orbitPaths = [];
    const pathCount = 13;
    for (let i = 0; i < pathCount; i++) {
      const frac = i / (pathCount - 1);
      const yStart = H * (0.14 + frac * 0.74);
      const yEnd = H * (0.08 + frac * 0.78) - H * 0.08;
      const ctrl1Y = yStart + Math.sin(frac * Math.PI * 2) * H * 0.16;
      const ctrl2Y = yEnd - Math.cos(frac * Math.PI * 1.6) * H * 0.14;
      orbitPaths.push({
        p0: { x: -W * 0.06, y: yStart },
        p1: { x: W * (0.28 + (i % 3) * 0.04), y: ctrl1Y },
        p2: { x: W * (0.68 - (i % 2) * 0.05), y: ctrl2Y },
        p3: { x: W * 1.06, y: yEnd },
        alpha: 0.04 + (i % 3) * 0.018,
        col: i % 3 === 0 ? "204, 198, 240" : "162, 208, 244",
        t: Math.random(),
        speed: 0.042 + (i % 5) * 0.014,
        depth: 0.4 + frac * 0.8
      });
    }

    dayMotes = Array.from({ length: 38 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 1.4 + Math.random() * 2.4,
      vy: 8 + Math.random() * 14,
      ph: Math.random() * Math.PI * 2,
      a: 0.25 + Math.random() * 0.45
    }));
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(container.clientWidth, 320);
    H = Math.max(container.clientHeight, 320);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seedSceneData();
  }
  resize();
  window.addEventListener("resize", resize);

  function triggerSparkBurst(colorHex, count = 20, speedX = 0.025, normX = null, normY = null) {
    const r = (colorHex >> 16) & 255;
    const g = (colorHex >> 8) & 255;
    const b = colorHex & 255;
    const ox = normX !== null ? normX * W : (W >= 900 ? W * 0.65 : W * 0.5);
    const oy = normY !== null ? normY * H : H * 0.49;

    // Emit gentle ripple ring synced with Cerune pass or sky click
    ripples.push({
      x: ox / Math.max(1, W),
      y: oy / Math.max(1, H),
      r: 0,
      maxR: Math.max(W, H) * (normX !== null ? 0.26 : 0.38),
      alpha: normX !== null ? 0.34 : 0.44
    });

    const n = Math.min(count, 26);
    for (let i = 0; i < n; i++) {
      sparks.push({
        x: ox + (Math.random() - 0.5) * (normX !== null ? 24 : 110),
        y: oy + (Math.random() - 0.5) * (normY !== null ? 24 : 44),
        vx: normX !== null ? (Math.random() - 0.5) * 95 : speedX * 1400 + (Math.random() - 0.25) * 55,
        vy: normX !== null ? (Math.random() - 0.5) * 85 - 12 : (Math.random() - 0.5) * 42,
        r: 0.9 + Math.random() * 1.15,
        life: 1.0,
        col: `${r},${g},${b}`
      });
    }
    if (sparks.length > 140) sparks.splice(0, sparks.length - 140);
  }

  function applySkyIndex(idx) {
    skyIdx = ((idx % SKY_MODES.length) + SKY_MODES.length) % SKY_MODES.length;
    skyFade = 0;
    try {
      sessionStorage.setItem(LAST_SKY_KEY, String(skyIdx));
    } catch {
      // ignore
    }
    return SKY_MODES[skyIdx];
  }

  function nextSky() {
    if (ceruneFns) {
      const next = ceruneFns.pick_sky(skyIdx, 0);
      return applySkyIndex(next);
    }
    return applySkyIndex(skyIdx + 1);
  }

  function setSky(idOrIdx) {
    if (typeof idOrIdx === "number" && Number.isFinite(idOrIdx)) {
      return applySkyIndex(idOrIdx);
    }
    const raw = String(idOrIdx).trim().toLowerCase();
    const found = SKY_MODES.findIndex((m) => m.id === raw);
    if (found >= 0) return applySkyIndex(found);
    const num = Number(raw);
    if (Number.isInteger(num) && num >= 1 && num <= SKY_MODES.length) {
      return applySkyIndex(num - 1);
    }
    return SKY_MODES[skyIdx];
  }

  function drawPinpointStars(tSec, pxOff, pyOff, alphaMul) {
    twBase += (twBaseTarget - twBase) * 0.08;
    twAmp += (twAmpTarget - twAmp) * 0.08;
    twSpeed += (twSpeedTarget - twSpeed) * 0.08;
    for (const s of stars) {
      const sx = s.x * W + pxOff * s.depth;
      const sy = s.y * H + pyOff * s.depth;
      let tw;
      if (reducedMotion) {
        tw = 0.85;
      } else if (!isCustomTwinkle && ceruneFns) {
        tw = ceruneFns.twinkle(tSec * s.sp, s.ph);
      } else {
        const w = ceruneFns ? ceruneFns.wave(tSec * s.sp * twSpeed + s.ph) : Math.sin(tSec * s.sp * twSpeed + s.ph);
        tw = Math.max(0.06, Math.min(1.4, twBase + twAmp * w));
      }
      const a = Math.min(1, s.baseA * tw * alphaMul);
      ctx.fillStyle = s.col;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();

      if (s.hero) {
        const len = 7 + tw * 5;
        ctx.strokeStyle = s.col;
        ctx.lineWidth = 0.6;
        ctx.globalAlpha = a * 0.62;
        ctx.beginPath();
        ctx.moveTo(sx - len, sy);
        ctx.lineTo(sx + len, sy);
        ctx.moveTo(sx, sy - len);
        ctx.lineTo(sx, sy + len);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawMeteor(dt, alphaMul) {
    if (reducedMotion) return;
    if (!meteor.active) {
      meteor.cd -= dt;
      if (meteor.cd <= 0) {
        meteor = {
          active: true,
          x: W * (0.48 + Math.random() * 0.42),
          y: H * (0.08 + Math.random() * 0.2),
          vx: -(380 + Math.random() * 180),
          vy: 145 + Math.random() * 75,
          life: 1.0,
          cd: 5.5 + Math.random() * 5.0
        };
      }
      return;
    }
    meteor.x += meteor.vx * dt;
    meteor.y += meteor.vy * dt;
    meteor.life -= dt * 1.9;
    const a = Math.max(0, Math.sin(meteor.life * Math.PI) * 0.82) * alphaMul;
    const tx = meteor.x - meteor.vx * 0.16;
    const ty = meteor.y - meteor.vy * 0.16;
    const g = ctx.createLinearGradient(meteor.x, meteor.y, tx, ty);
    g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
    g.addColorStop(0.35, `rgba(175, 218, 250, ${a * 0.55})`);
    g.addColorStop(1, "rgba(175, 218, 250, 0)");
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(meteor.x, meteor.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    if (meteor.life <= 0) meteor.active = false;
  }

  function renderAstrolabe(tSec, dt, pxOff, pyOff, alphaMul) {
    const cx = W * 0.64 + pxOff * 0.35;
    const cy = H * 0.5 + pyOff * 0.35;
    const baseR = Math.min(W, H) * 0.38;

    ctx.save();
    ctx.globalAlpha = alphaMul;
    ctx.translate(cx, cy);
    const rings = [baseR * 0.62, baseR * 0.96, baseR * 1.32];
    rings.forEach((rad, ri) => {
      ctx.save();
      if (!reducedMotion) ctx.rotate(tSec * (ri % 2 === 0 ? 0.012 : -0.008));
      ctx.strokeStyle = ri === 1 ? "rgba(182, 212, 245, 0.09)" : "rgba(204, 203, 232, 0.055)";
      ctx.lineWidth = 0.7;
      ctx.setLineDash(ri === 2 ? [3, 9] : []);
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (ri === 1) {
        ctx.strokeStyle = "rgba(196, 220, 248, 0.14)";
        for (let d = 0; d < 72; d++) {
          const ang = (d / 72) * Math.PI * 2;
          const len = d % 6 === 0 ? 6 : 2.5;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * (rad - len), Math.sin(ang) * (rad - len));
          ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          ctx.stroke();
        }
      }
      ctx.restore();
    });

    ctx.strokeStyle = "rgba(196, 218, 246, 0.045)";
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-baseR * 1.5, 0);
    ctx.lineTo(baseR * 1.5, 0);
    ctx.moveTo(0, -baseR * 1.5);
    ctx.lineTo(0, baseR * 1.5);
    ctx.stroke();
    ctx.restore();

    drawPinpointStars(tSec, pxOff, pyOff, 0.95 * alphaMul);

    const fx = pointerActive ? smx * W : W * (0.52 + Math.sin(tSec * 0.25) * 0.18);
    const fy = pointerActive ? smy * H : H * (0.46 + Math.cos(tSec * 0.2) * 0.14);
    const radius = Math.min(W, H) * 0.26;
    const near = [];
    for (const s of stars) {
      const sx = s.x * W + pxOff * s.depth;
      const sy = s.y * H + pyOff * s.depth;
      const d = Math.hypot(sx - fx, sy - fy);
      if (d < radius) near.push({ sx, sy, d });
    }
    near.sort((a, b) => a.d - b.d);
    const top = near.slice(0, 14);

    ctx.lineWidth = 0.65;
    for (let i = 0; i < top.length; i++) {
      const a = top[i];
      const proxA = 1 - a.d / radius;
      ctx.strokeStyle = `rgba(186, 222, 250, ${(proxA * 0.28 * alphaMul).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(a.sx, a.sy, 3.5, 0, Math.PI * 2);
      ctx.stroke();

      let links = 0;
      for (let j = i + 1; j < top.length && links < 2; j++) {
        const b = top[j];
        const dist = Math.hypot(a.sx - b.sx, a.sy - b.sy);
        if (dist > 28 && dist < 135) {
          const al = Math.min(proxA, 1 - b.d / radius) * (1 - dist / 135) * 0.42 * alphaMul;
          ctx.strokeStyle = `rgba(198, 224, 252, ${al.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.stroke();
          links++;
        }
      }
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += dt * 160;
      const prog = rp.r / rp.maxR;
      if (prog >= 1) { ripples.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(182, 220, 252, ${((1 - prog) * rp.alpha * 0.62 * alphaMul).toFixed(3)})`;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.arc(rp.x * W, rp.y * H, rp.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawMeteor(dt, alphaMul);
  }

  function renderFlow(tSec, dt, pxOff, pyOff, alphaMul) {
    drawPinpointStars(tSec, pxOff, pyOff, 0.76 * alphaMul);
    if (reducedMotion) return;

    const ptx = smx * W;
    const pty = smy * H;

    for (let i = 0; i < flowParticles.length; i++) {
      const p = flowParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife || p.x < -120 || p.x > W + 120 || p.y < -120 || p.y > H + 120) {
        flowParticles[i] = makeFlowParticle(false, p.col);
        continue;
      }

      let angle = ceruneFns
        ? ceruneFns.flow_angle(p.x, p.y, tSec)
        : (-0.32 + (fbm(p.x * 0.0022 + tSec * 0.04, p.y * 0.0022 - tSec * 0.025) - 0.5) * 2.15);
      if (pointerActive) {
        const dx = p.x - ptx;
        const dy = p.y - pty;
        const d = Math.hypot(dx, dy);
        if (d < 190 && d > 2) {
          angle += Math.atan2(dy, dx) * (1 - d / 190) * 0.22;
        }
      }

      p.x += Math.cos(angle) * p.speed * dt;
      p.y += Math.sin(angle) * p.speed * dt;
      p.pts.push({ x: p.x, y: p.y });
      if (p.pts.length > p.maxPts) p.pts.shift();
      if (p.pts.length < 3) continue;

      const lifeEnv = Math.sin((p.life / p.maxLife) * Math.PI) * alphaMul;
      const len = p.pts.length;
      const head = p.pts[len - 1];
      const tail = p.pts[0];
      const grad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
      grad.addColorStop(0, `${p.col} 0)`);
      grad.addColorStop(0.65, `${p.col} ${(0.24 * lifeEnv).toFixed(3)})`);
      grad.addColorStop(1, `${p.col} ${(0.44 * lifeEnv).toFixed(3)})`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = p.w;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.pts[0].x, p.pts[0].y);
      for (let k = 1; k < len - 1; k++) {
        const xc = (p.pts[k].x + p.pts[k + 1].x) * 0.5;
        const yc = (p.pts[k].y + p.pts[k + 1].y) * 0.5;
        ctx.quadraticCurveTo(p.pts[k].x, p.pts[k].y, xc, yc);
      }
      ctx.lineTo(head.x, head.y);
      ctx.stroke();

      if (i % 4 === 0) {
        ctx.fillStyle = `rgba(244, 248, 255, ${(0.55 * lifeEnv).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 1.05, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += dt * 145;
      const prog = rp.r / rp.maxR;
      if (prog >= 1) { ripples.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(196, 222, 250, ${((1 - prog) * rp.alpha * 0.45 * alphaMul).toFixed(3)})`;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.arc(rp.x * W, rp.y * H, rp.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawMeteor(dt, alphaMul);
  }

  function renderAurora(tSec, dt, pxOff, pyOff, alphaMul) {
    const clouds = [
      { cx: 0.24, cy: 0.34, rx: 0.38, ry: 0.24, sx: 0.19, sy: 0.14, col: [142, 182, 238], a: 0.14 },
      { cx: 0.62, cy: 0.48, rx: 0.42, ry: 0.26, sx: -0.15, sy: 0.18, col: [182, 176, 236], a: 0.13 },
      { cx: 0.48, cy: 0.68, rx: 0.46, ry: 0.22, sx: 0.22, sy: -0.12, col: [130, 198, 240], a: 0.11 },
      { cx: 0.78, cy: 0.28, rx: 0.32, ry: 0.2, sx: -0.21, sy: -0.16, col: [164, 210, 246], a: 0.11 }
    ];

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const c of clouds) {
      const driftX = reducedMotion
        ? 0
        : (ceruneFns ? ceruneFns.aurora_drift(tSec, c.sx, 0.08) : Math.sin(tSec * c.sx) * 0.08);
      const driftY = reducedMotion
        ? 0
        : (ceruneFns ? ceruneFns.aurora_drift(tSec + 1.5707963267948966, c.sy, 0.06) : Math.cos(tSec * c.sy) * 0.06);
      const x = (c.cx + driftX) * W + pxOff * 0.5;
      const y = (c.cy + driftY) * H + pyOff * 0.5;
      const rad = Math.max(W * c.rx, H * c.ry);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, (H * c.ry) / Math.max(1, rad));
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
      const [r, gr, b] = c.col;
      const a0 = c.a * alphaMul;
      g.addColorStop(0, `rgba(${r},${gr},${b},${a0.toFixed(3)})`);
      g.addColorStop(0.45, `rgba(${r},${gr},${b},${(a0 * 0.48).toFixed(3)})`);
      g.addColorStop(1, `rgba(${r},${gr},${b},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    drawPinpointStars(tSec, pxOff, pyOff, 0.9 * alphaMul);

    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += dt * 115;
      const prog = rp.r / rp.maxR;
      if (prog >= 1) { ripples.splice(i, 1); continue; }
      const env = Math.sin(prog * Math.PI) * rp.alpha * alphaMul;
      ctx.strokeStyle = `rgba(206, 224, 250, ${(env * 0.72).toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(rp.x * W, rp.y * H, rp.r, 0, Math.PI * 2);
      ctx.stroke();

      if (rp.r > 18) {
        ctx.strokeStyle = `rgba(204, 198, 240, ${(env * 0.42).toFixed(3)})`;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.arc(rp.x * W, rp.y * H, rp.r * 0.76, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    drawMeteor(dt, alphaMul);
  }

  function renderOrbits(tSec, dt, pxOff, pyOff, alphaMul) {
    drawPinpointStars(tSec, pxOff, pyOff, 0.78 * alphaMul);

    for (let i = 0; i < orbitPaths.length; i++) {
      const o = orbitPaths[i];
      const ox = pxOff * o.depth * 0.8;
      const oy = pyOff * o.depth * 0.8;
      const wave1 = reducedMotion ? 0 : Math.sin(tSec * 0.35 + i) * 18;
      const wave2 = reducedMotion ? 0 : Math.cos(tSec * 0.28 + i) * 18;
      const p0 = { x: o.p0.x + ox, y: o.p0.y + oy };
      const p1 = { x: o.p1.x + ox, y: o.p1.y + oy + wave1 };
      const p2 = { x: o.p2.x + ox, y: o.p2.y + oy + wave2 };
      const p3 = { x: o.p3.x + ox, y: o.p3.y + oy };

      ctx.strokeStyle = `rgba(${o.col}, ${(o.alpha * alphaMul).toFixed(3)})`;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
      ctx.stroke();

      const evalPt = (t) => (
        ceruneFns
          ? { x: ceruneFns.bezier(p0.x, p1.x, p2.x, p3.x, t), y: ceruneFns.bezier(p0.y, p1.y, p2.y, p3.y, t) }
          : bezierPt(p0, p1, p2, p3, t)
      );
      if (!reducedMotion) o.t = (o.t + o.speed * dt) % 1.0;
      const segs = 14;
      const trailSpan = 0.085;
      for (let s = 0; s < segs; s++) {
        const tA = o.t - (s / segs) * trailSpan;
        const tB = o.t - ((s + 1) / segs) * trailSpan;
        if (tA < 0 || tB < 0 || tA > 1 || tB > 1) continue;
        const ptA = evalPt(tA);
        const ptB = evalPt(tB);
        const env = Math.sin(o.t * Math.PI) * alphaMul;
        const fade = (1 - s / segs) * env;
        ctx.strokeStyle = `rgba(${o.col}, ${(fade * 0.55).toFixed(3)})`;
        ctx.lineWidth = 1.2 * (1 - s / segs) + 0.35;
        ctx.beginPath();
        ctx.moveTo(ptA.x, ptA.y);
        ctx.lineTo(ptB.x, ptB.y);
        ctx.stroke();
      }
      const head = evalPt(o.t);
      const headEnv = Math.sin(o.t * Math.PI) * alphaMul;
      ctx.fillStyle = `rgba(248, 251, 255, ${(headEnv * 0.9).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(head.x, head.y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += dt * 145;
      const prog = rp.r / rp.maxR;
      if (prog >= 1) { ripples.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(196, 222, 250, ${((1 - prog) * rp.alpha * 0.45 * alphaMul).toFixed(3)})`;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.arc(rp.x * W, rp.y * H, rp.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawMeteor(dt, alphaMul);
  }

  function renderSparks(dt, alphaMul) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.97;
      p.vy *= 0.97;
      p.life -= dt * 1.25;
      if (p.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(${p.col}, ${(p.life * 0.85 * alphaMul).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function renderDayMotes(tSec, dt, pxOff, pyOff, alphaMul) {
    for (const m of dayMotes) {
      if (!reducedMotion) {
        m.y -= m.vy * dt;
        m.x += Math.sin(tSec * 0.65 + m.ph) * 8 * dt;
        if (m.y < -12) {
          m.y = H + 12;
          m.x = Math.random() * W;
        }
      }
      const sx = m.x + pxOff * 0.5;
      const sy = m.y + pyOff * 0.35;
      const tw = 0.5 + 0.5 * Math.sin(tSec * 1.1 + m.ph);
      const a = m.a * tw * alphaMul * 0.72;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, m.r * 2.2);
      g.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, a * 1.35).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(182, 220, 246, ${(a * 0.52).toFixed(3)})`);
      g.addColorStop(1, "rgba(182, 220, 246, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, m.r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  let prevNow = performance.now();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) prevNow = performance.now();
  });

  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden) {
      prevNow = now;
      return;
    }
    const dt = Math.min(0.05, (now - prevNow) / 1000);
    prevNow = now;
    const tSec = now * 0.001;

    smx += (mx - smx) * 0.055;
    smy += (my - smy) * 0.055;
    if (stageNode) {
      stageNode.style.setProperty("--px", `${(smx * 100).toFixed(2)}%`);
      stageNode.style.setProperty("--py", `${(smy * 100).toFixed(2)}%`);
    }

    const activeScene = getSceneIdx();
    const isNight = activeScene === 0;
    const isDayMotes = activeScene === 1 || activeScene === 3;
    nightAlpha += ((isNight ? 1 : 0) - nightAlpha) * 0.07;
    dayMoteAlpha += ((isDayMotes ? 1 : 0) - dayMoteAlpha) * 0.06;
    if (skyFade < 1) skyFade = Math.min(1, skyFade + dt * 1.6);

    if (nightAlpha < 0.008 && dayMoteAlpha < 0.008) {
      ctx.clearRect(0, 0, W, H);
      return;
    }

    ctx.clearRect(0, 0, W, H);
    const pxOff = (smx - 0.5) * -28;
    const pyOff = (smy - 0.5) * -16;

    if (nightAlpha >= 0.008) {
      const a = nightAlpha * skyFade;
      const modeId = SKY_MODES[skyIdx].id;
      if (modeId === "astrolabe") renderAstrolabe(tSec, dt, pxOff, pyOff, a);
      else if (modeId === "flow") renderFlow(tSec, dt, pxOff, pyOff, a);
      else if (modeId === "aurora") renderAurora(tSec, dt, pxOff, pyOff, a);
      else renderOrbits(tSec, dt, pxOff, pyOff, a);
      renderSparks(dt, a);
    }

    if (dayMoteAlpha >= 0.008) {
      renderDayMotes(tSec, dt, pxOff, pyOff, dayMoteAlpha);
    }
  }
  requestAnimationFrame(loop);

  return {
    triggerSparkBurst,
    nextSky,
    setSky,
    setTwinkleParams,
    getSkyMode: () => SKY_MODES[skyIdx],
    getRuntimeInfo: () => ({
      ready: Boolean(ceruneFns),
      engine: ceruneFns ? "cerune-wasm" : "js-fallback",
      metadata: ceruneMetadata,
      functions: ceruneFns
    })
  };
}
