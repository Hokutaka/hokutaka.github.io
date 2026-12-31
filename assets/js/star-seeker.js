/* ==========================================================================
   Original Character 24fps Sakuga + 60fps Retina Compositing Engine
   - Crisp RGB 4:4:4 lossless WebP sprites (600x600 per cell, spine-locked)
   - Zero CSS filter/scale raster blur (drawn directly in dpr-scaled Canvas)
   - Authentic 24fps anime spacing + 60fps camera push-in, landing cushion
     spring, dynamic contact shadow, and hand-drawn blink-smile idle
   ========================================================================== */

const SPRITE_BASE = "./assets/sprites/";
const CELL_PX = 600;

const CUTS = {
  wheel: {
    label: "C138 Wheel",
    sheet: "wheel.webp",
    t: [3, 2, 2, 2, 2, 2, 2, 2, 2],
    shadow: [1.0, 0.8, 0.78, 0.78, 0.84, 0.8, 0.78, 0.82, 1.0]
  },
  catch: {
    label: "C139 Catch",
    sheet: "catch.webp",
    t: [2, 2, 2, 3, 3, 3, 4, 5, 6],
    shadow: [1.02, 0.9, 0.92, 1.04, 1.04, 1.06, 1.08, 1.12, 1.08]
  },
  lift: {
    label: "C225 Lift",
    sheet: "lift.webp",
    t: [5, 4, 3, 3, 3, 2, 4, 4, 2],
    shadow: [1.0, 0.95, 0.88, 0.84, 0.82, 0.82, 0.84, 0.86, 0.92]
  },
  trip: {
    label: "C225 Trip",
    sheet: "trip.webp",
    t: [2, 2, 3, 2, 3, 3, 6, 5, 6],
    shadow: [0.85, 0.82, 0.84, 0.92, 0.98, 1.02, 1.08, 1.06, 1.04]
  },
  wait: {
    label: "Wait",
    sheet: "wait.webp",
    t: [6, 4, 4, 5, 4, 4, 5, 6, 10],
    shadow: [1.0, 0.92, 0.86, 0.86, 0.88, 0.92, 0.98, 1.02, 1.04]
  },
  beat: {
    label: "Beat",
    sheet: "beat.webp",
    t: [3, 3, 3, 3, 3, 3, 3, 3, 4],
    shadow: [1.04, 0.96, 0.88, 0.82, 0.78, 0.82, 0.9, 1.06, 1.02]
  }
};

const imageCache = new Map();

function loadSprite(filename) {
  if (imageCache.has(filename)) return imageCache.get(filename);
  const promise = new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = SPRITE_BASE + filename;
  });
  imageCache.set(filename, promise);
  return promise;
}

class CelCanvas {
  constructor(canvas, size = 450) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.size = size;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = "high";
    this.lastKey = "";
  }

  drawFrame(img, frameIdx, dx = 0, dy = 0, sx = 1, sy = 1) {
    if (!img) return;
    const key = `${img.src}:${frameIdx}:${dx.toFixed(1)}:${dy.toFixed(1)}:${sx.toFixed(4)}:${sy.toFixed(4)}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    const col = frameIdx % 3;
    const row = Math.floor(frameIdx / 3);
    const anchorX = this.size * 0.5;
    const anchorY = this.size * 0.964;
    this.ctx.clearRect(0, 0, this.size, this.size);
    this.ctx.save();
    this.ctx.translate(anchorX + dx, anchorY + dy);
    this.ctx.scale(sx, sy);
    this.ctx.drawImage(
      img,
      col * CELL_PX,
      row * CELL_PX,
      CELL_PX,
      CELL_PX,
      -anchorX,
      -anchorY,
      this.size,
      this.size
    );
    this.ctx.restore();
  }
}

function buildSequence(cutNames) {
  const frames = [];
  let cursor = 0;
  for (const name of cutNames) {
    const cut = CUTS[name];
    for (let j = 0; j < 9; j++) {
      const len = cut.t[j];
      frames.push({
        cutName: name,
        label: cut.label,
        sheet: cut.sheet,
        idx: j,
        start: cursor,
        len,
        shadowScale: cut.shadow[j] ?? 1.0
      });
      cursor += len;
    }
  }
  return { frames, totalFrames24: cursor };
}

function getEntryIndex(seq, f24) {
  const clamped = Math.max(0, Math.min(seq.totalFrames24 - 0.01, f24));
  for (let i = 0; i < seq.frames.length; i++) {
    const e = seq.frames[i];
    if (clamped < e.start + e.len) return i;
  }
  return seq.frames.length - 1;
}

export function initStarSeeker() {
  const stage = document.getElementById("zs-stage");
  const morningCanvas = document.getElementById("an-morning-canvas");
  const morningStage = document.getElementById("an-morning-stage");
  const morningShadow = document.getElementById("an-morning-shadow");
  const beatCanvas = document.getElementById("an-beat-canvas");
  const beatShadow = document.getElementById("an-beat-shadow");
  if (!stage) return null;

  const morningCel = morningCanvas ? new CelCanvas(morningCanvas, 450) : null;
  const beatCel = beatCanvas ? new CelCanvas(beatCanvas, 220) : null;

  if (beatCanvas) {
    beatCanvas.addEventListener("click", (e) => {
      const notes = ["♪", "♫", "✦"];
      const el = document.createElement("div");
      el.className = "an-note-pop";
      el.textContent = notes[Math.floor(Math.random() * notes.length)];
      el.style.left = `${e.clientX}px`;
      el.style.top = `${e.clientY}px`;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 940);
    });
  }

  // Hidden Sakuga 24fps Exposure-Sheet Inspector Bar (double-click Morning character)
  const sakugaBar = document.createElement("aside");
  sakugaBar.className = "an-sakuga-bar";
  sakugaBar.id = "an-sakuga-bar";
  sakugaBar.innerHTML = `
    <span class="an-sakuga-readout" id="an-sakuga-readout">C138 Wheel · 01/09 · 3コマ · 24fps</span>
    <button type="button" class="an-sakuga-btn" data-sk-rate="0.25">¼速</button>
    <button type="button" class="an-sakuga-btn is-on" data-sk-rate="1">等速</button>
    <button type="button" class="an-sakuga-btn" data-sk-toggle>停止</button>
    <button type="button" class="an-sakuga-btn" data-sk-step="-1">◀</button>
    <button type="button" class="an-sakuga-btn" data-sk-step="1">▶</button>
    <button type="button" class="an-sakuga-btn" data-sk-seq="twirl">一周スピン</button>
    <button type="button" class="an-sakuga-btn" data-sk-seq="shoe">靴・おっと</button>
    <button type="button" class="an-sakuga-btn" data-sk-seq="wait">足踏み笑顔</button>
    <button type="button" class="an-sakuga-btn" data-sk-close>✕</button>
  `;
  document.body.appendChild(sakugaBar);

  const SEQUENCES = {
    twirl: buildSequence(["wheel", "catch"]),
    shoe: buildSequence(["lift", "trip"]),
    wait: buildSequence(["wait"])
  };

  const sk = {
    open: false,
    seqKey: "twirl",
    seq: SEQUENCES.twirl,
    frame24: 0,
    rate: 1,
    playing: true,
    idleSec: 0,
    clickCycle: 0
  };

  function startMorningSeq(key) {
    sk.seqKey = key;
    sk.seq = SEQUENCES[key] || SEQUENCES.twirl;
    sk.frame24 = 0;
    sk.idleSec = 0;
    sk.playing = true;
    const tBtn = sakugaBar.querySelector("[data-sk-toggle]");
    if (tBtn) tBtn.textContent = "停止";
  }

  function setSakugaOpen(open) {
    sk.open = typeof open === "boolean" ? open : !sk.open;
    sakugaBar.classList.toggle("is-open", sk.open);
  }

  if (morningStage) {
    morningStage.addEventListener("click", (e) => {
      const order = ["shoe", "wait", "twirl"];
      startMorningSeq(order[sk.clickCycle++ % order.length]);
      // Delicate luminous watercolor sparkles on click
      const rect = morningStage.getBoundingClientRect();
      const ox = e.clientX || (rect.left + rect.width * 0.5);
      const oy = e.clientY || (rect.top + rect.height * 0.72);
      for (let i = 0; i < 6; i++) {
        const sp = document.createElement("span");
        sp.className = "an-spark-pop";
        const ang = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.4;
        const dist = 24 + Math.random() * 28;
        sp.style.left = `${ox}px`;
        sp.style.top = `${oy}px`;
        sp.style.setProperty("--sx", `${(Math.cos(ang) * dist).toFixed(1)}px`);
        sp.style.setProperty("--sy", `${(Math.sin(ang) * dist - 18).toFixed(1)}px`);
        document.body.appendChild(sp);
        setTimeout(() => sp.remove(), 820);
      }
    });
    morningStage.addEventListener("dblclick", (e) => {
      e.preventDefault();
      setSakugaOpen();
    });
  }

  sakugaBar.addEventListener("click", (e) => {
    const rateBtn = e.target.closest("[data-sk-rate]");
    if (rateBtn) {
      sk.rate = Number(rateBtn.getAttribute("data-sk-rate"));
      sk.playing = true;
      sakugaBar.querySelectorAll("[data-sk-rate]").forEach((b) => b.classList.toggle("is-on", b === rateBtn));
      return;
    }
    if (e.target.closest("[data-sk-toggle]")) {
      sk.playing = !sk.playing;
      e.target.closest("[data-sk-toggle]").textContent = sk.playing ? "停止" : "再生";
      return;
    }
    const stepBtn = e.target.closest("[data-sk-step]");
    if (stepBtn) {
      sk.playing = false;
      sk.idleSec = 0;
      const curIdx = getEntryIndex(sk.seq, sk.frame24);
      const nextIdx = (curIdx + Number(stepBtn.getAttribute("data-sk-step")) + sk.seq.frames.length) % sk.seq.frames.length;
      sk.frame24 = sk.seq.frames[nextIdx].start + 0.01;
      const tBtn = sakugaBar.querySelector("[data-sk-toggle]");
      if (tBtn) tBtn.textContent = "再生";
      return;
    }
    const seqBtn = e.target.closest("[data-sk-seq]");
    if (seqBtn) {
      startMorningSeq(seqBtn.getAttribute("data-sk-seq"));
      return;
    }
    if (e.target.closest("[data-sk-close]")) setSakugaOpen(false);
  });

  // Smoothly damped 60fps pointer & mobile tilt parallax
  let targetAx = 0;
  let targetAy = 0;
  let curAx = 0;
  let curAy = 0;
  let curShadowScale = 1.0;

  window.addEventListener("pointermove", (e) => {
    targetAx = ((e.clientX / window.innerWidth) - 0.5) * 9;
    targetAy = ((e.clientY / window.innerHeight) - 0.5) * 4;
  }, { passive: true });

  window.addEventListener("deviceorientation", (e) => {
    if (typeof e.gamma !== "number" || typeof e.beta !== "number") return;
    targetAx = Math.max(-9, Math.min(9, e.gamma * 0.26));
    targetAy = Math.max(-4, Math.min(4, (e.beta - 45) * 0.12));
  }, { passive: true });

  let lastScene = stage.getAttribute("data-scene") || "0";
  const obs = new MutationObserver(() => {
    const cur = stage.getAttribute("data-scene") || "0";
    if (cur !== lastScene) {
      lastScene = cur;
      if (cur === "1") startMorningSeq("twirl");
      if (cur !== "1" && sk.open) setSakugaOpen(false);
    }
  });
  obs.observe(stage, { attributes: true, attributeFilter: ["data-scene"] });

  // Priority preload: Morning primary cuts first, then Beat & secondary cuts
  const imgs = {};
  Promise.all(["wheel.webp", "catch.webp"].map(async (f) => {
    imgs[f] = await loadSprite(f);
  })).then(() => {
    ["beat.webp", "lift.webp", "trip.webp", "wait.webp"].forEach(async (f) => {
      imgs[f] = await loadSprite(f);
    });
  });

  let prevNow = performance.now();
  let beatClock = 0;
  let beatRateCur = 0.84;
  let beatShadowCur = 1.0;
  const beatSeq = buildSequence(["beat"]);
  const readoutEl = document.getElementById("an-sakuga-readout");
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - prevNow) / 1000);
    prevNow = now;
    const activeScene = stage.getAttribute("data-scene") || "0";

    curAx += (targetAx - curAx) * 0.08;
    curAy += (targetAy - curAy) * 0.08;

    // Scene 1: Spine-Locked 24fps Cel + 60fps Camera & Weight Compositing
    if (activeScene === "1" && morningCel) {
      let landed = false;
      if (reducedMotion) {
        sk.frame24 = sk.seq.totalFrames24;
        landed = true;
      } else if (sk.playing) {
        if (sk.frame24 < sk.seq.totalFrames24) {
          sk.frame24 += dt * 24 * sk.rate;
          if (sk.frame24 >= sk.seq.totalFrames24) {
            sk.frame24 = sk.seq.totalFrames24;
            landed = true;
          }
        } else {
          landed = true;
          sk.idleSec += dt;
        }
      }

      const curIdx = getEntryIndex(sk.seq, sk.frame24);
      const entry = sk.seq.frames[curIdx];
      let drawSheet = entry.sheet;
      let drawIdx = entry.idx;

      // Living hand-drawn blink-smile idle after `twirl` lands on Catch #9
      if (landed && sk.seqKey === "twirl" && !sk.open && !reducedMotion) {
        const cycle = sk.idleSec % 3.1;
        if (cycle > 1.45 && cycle < 1.68) {
          drawSheet = "catch.webp";
          drawIdx = 7;
        } else {
          drawSheet = "catch.webp";
          drawIdx = 8;
        }
      }

      const normProg = Math.min(1, sk.frame24 / Math.max(1, sk.seq.totalFrames24));
      const easeOut = 1 - Math.pow(1 - normProg, 3);
      const camScale = reducedMotion ? 0.997 : 0.965 + easeOut * 0.032;

      let scaleX = camScale;
      let scaleY = camScale;
      if (landed && !reducedMotion) {
        const spring = Math.exp(-sk.idleSec * 6.5) * Math.sin(sk.idleSec * 15) * 0.013;
        const breath = Math.sin(sk.idleSec * 1.9) * 0.005;
        scaleY = camScale * (1 - spring + breath);
        scaleX = camScale * (1 + spring * 0.6 - breath * 0.35);
      }

      const img = imgs[drawSheet];
      if (img) {
        morningCel.drawFrame(
          img,
          drawIdx,
          reducedMotion ? 0 : curAx,
          reducedMotion ? 0 : curAy * 0.6,
          scaleX,
          scaleY
        );
      }

      curShadowScale += ((entry.shadowScale || 1.0) - curShadowScale) * 0.14;
      if (morningShadow) {
        morningShadow.style.transform = `translate3d(${(reducedMotion ? 0 : curAx).toFixed(2)}px, 0, 0) scaleX(${curShadowScale.toFixed(3)})`;
        morningShadow.style.opacity = String((0.52 + curShadowScale * 0.3).toFixed(2));
      }

      if (readoutEl && sk.open) {
        readoutEl.textContent = `${entry.label} · ${String(entry.idx + 1).padStart(2, "0")}/09 · ${entry.len}コマ · ${Math.round(24 * sk.rate)}fps`;
      }
    }

    // Scene 3: Atelier Spine-Registered Rhythm Hop synced smoothly to active artist tempo
    if (activeScene === "3" && beatCel && imgs["beat.webp"]) {
      if (reducedMotion) {
        beatCel.drawFrame(imgs["beat.webp"], 0);
      } else {
        const targetRate = Number(stage.getAttribute("data-beat-rate")) || 0.96;
        beatRateCur += (targetRate - beatRateCur) * 0.08;
        beatClock += dt * 24 * beatRateCur;
        const loopF = beatClock % beatSeq.totalFrames24;
        const entry = beatSeq.frames[getEntryIndex(beatSeq, loopF)];
        beatCel.drawFrame(imgs["beat.webp"], entry.idx);

        beatShadowCur += ((entry.shadowScale || 1.0) - beatShadowCur) * 0.22;
        if (beatShadow) {
          beatShadow.style.transform = `scaleX(${beatShadowCur.toFixed(3)})`;
          beatShadow.style.opacity = String((0.42 + beatShadowCur * 0.4).toFixed(2));
        }
      }
    }
  }
  requestAnimationFrame(tick);

  return {
    openSakuga: () => {
      document.querySelector('[data-goto-scene="1"]')?.click();
      setSakugaOpen(true);
    }
  };
}
