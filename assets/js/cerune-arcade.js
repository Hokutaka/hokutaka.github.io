/* ==========================================================================
   Cerune Secret Arcade & Classic Personal HP Easter Egg Engine
   - WebAudio Chiptune SFX + Procedural Touhou-style / Cozy Music-Box BGM
   - 10-item Secret Discovery Dex + Secret Room + Sound Test + Self-Hosted Ending
   - Game 1: CERUNE: DEAD CODE BULLET (Magic Circle Boss, Orbit Bits, 3 Bullet Shapes, Spell Cut-in, Rank)
   - Game 2: CAT.EMIT() (Parallax Clouds, Expressive Cat, Tint* Clear Bonus, Cozy BGM + Fever Remix)
   - Game 3: DOODLE -> CERUNE (Smooth Bezier Pen, 6 Colors, 3 Sizes, Glow, Source/SSA/WAT Tabs, Star Constellation)
   ========================================================================== */

const STORAGE_KEY = "hokutaka_cerune_secrets_v1";
const SCORE_KEY = "hokutaka_cerune_scores_v1";

export const SECRET_DEX = [
  {
    id: "dialect",
    title: "一言語とは？",
    clue: "ソースコードは見た目が変わっても意味は同じ。",
    spoiler: "夜空や各セクション左側の Cerune コードをクリック"
  },
  {
    id: "xray",
    title: "出自の観測者",
    clue: "このページも何かの IR から Lowering されているらしい。",
    spoiler: "キーボードの [x] キー、または左上のロゴを3回クリック"
  },
  {
    id: "shell",
    title: "隠しコンパイラ端末",
    clue: "言語の名前をそのまま唱えると扉が開く。",
    spoiler: "'cerune' とタイプ / : キー / モバイルは Hokutaka 長押し"
  },
  {
    id: "decompile",
    title: "0x686f6b75",
    clue: "夜空に浮かぶ名前を何度も叩くと中身が見える。",
    spoiler: "01 Night の 'Hokutaka' を5回クリック"
  },
  {
    id: "secret_track",
    title: "68 GiB Mix",
    clue: "回り続けるレコードには隠された4曲目がある。",
    spoiler: "04 Atelier のレコードを4回クリック"
  },
  {
    id: "white_text",
    title: "反転の呪文",
    clue: "昔の個人HPといえば、背景と同じ色の隠し文字。",
    spoiler: "05 Links 下部の '// hokutaka.dev' の右側をドラッグ選択（またはタップ）"
  },
  {
    id: "kiriban",
    title: "伝説のキリ番",
    clue: "個人サイトのフッターには訪問者数がつきもの。",
    spoiler: "05 Links の '// hokutaka.dev' を3回クリック（または kiriban）"
  },
  {
    id: "game_danmaku",
    title: "弾幕最適化：DEAD CODE BULLET",
    clue: "上上下下…あるいは夜空の隅で微かに瞬く星。",
    spoiler: "コナミコマンド (↑↑↓↓←→←→BA) / 夜空右上の隠し星 / danmaku"
  },
  {
    id: "game_cat",
    title: "猫の星屑キャッチ：CAT.EMIT()",
    clue: "ねこを何度も撫でると、肉球の先に遊び場が現れる。",
    spoiler: "05 Links のねこを5回クリックして出た 🐾 を押す / catgame"
  },
  {
    id: "game_doodle",
    title: "星座コンパイラ：DOODLE → CERUNE",
    clue: "アトリエのスケッチブックは、ただの飾りじゃない。",
    spoiler: "04 Atelier のスケッチブックをダブルクリック / doodle"
  }
];

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class CeruneAudio {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem("hokutaka_sfx_muted") === "1";
    this.bgmTimer = null;
    this.bgmTrack = null;
    this.bgmStep = 0;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem("hokutaka_sfx_muted", this.muted ? "1" : "0");
    if (this.muted) this.stopBgm(false);
    else if (this.bgmTrack) this.startBgm(this.bgmTrack);
    return this.muted;
  }

  tone(freq, dur = 0.08, type = "triangle", vol = 0.08, endFreq = null, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  startBgm(track) {
    this.stopBgm(false);
    this.bgmTrack = track;
    this.bgmStep = 0;
    if (this.muted) return;

    const DANMAKU_LEAD = [
      74, 0, 77, 81, 86, 0, 84, 81,  79, 81, 77, 0, 74, 0, 72, 74,
      77, 0, 81, 84, 89, 0, 88, 86,  84, 81, 86, 0, 81, 0, 79, 77,
      70, 0, 74, 77, 82, 0, 81, 79,  77, 0, 76, 77, 79, 81, 77, 74,
      76, 0, 79, 81, 85, 0, 88, 85,  86, 0, 81, 0, 74, 0, 0, 0
    ];
    const DANMAKU_BASS = [
      50, 50, 62, 50, 50, 50, 62, 50,  46, 46, 58, 46, 48, 48, 60, 48,
      45, 45, 57, 45, 46, 46, 58, 46,  48, 48, 60, 48, 50, 50, 62, 50,
      46, 46, 58, 46, 48, 48, 60, 48,  45, 45, 57, 45, 50, 50, 62, 50,
      45, 45, 57, 45, 45, 57, 49, 57,  50, 50, 62, 50, 50, 0, 57, 0
    ];

    const COZY_LEAD = [
      76, 0, 79, 0, 84, 0, 83, 79,  81, 0, 76, 0, 74, 0, 0, 0,
      72, 0, 76, 0, 79, 0, 81, 79,  76, 0, 74, 0, 72, 0, 0, 0
    ];
    const COZY_BASS = [
      60, 0, 67, 0, 64, 0, 67, 0,  57, 0, 64, 0, 62, 0, 67, 0,
      53, 0, 60, 0, 55, 0, 62, 0,  60, 0, 67, 0, 64, 0, 60, 0
    ];

    const stepMs = track === "danmaku" ? 112 : track === "fever" ? 128 : 175;
    this.bgmTimer = setInterval(() => {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;

      if (track === "danmaku") {
        const i = this.bgmStep % DANMAKU_LEAD.length;
        const lead = DANMAKU_LEAD[i];
        const bass = DANMAKU_BASS[i];
        if (lead) this.tone(midiToFreq(lead), 0.1, "square", 0.022);
        if (bass) this.tone(midiToFreq(bass), 0.09, "triangle", 0.038);
        if (i % 4 === 2) this.tone(3200, 0.02, "square", 0.008, 1200);
      } else {
        const i = this.bgmStep % COZY_LEAD.length;
        const shift = track === "fever" ? 12 : 0;
        const lead = COZY_LEAD[i];
        const bass = COZY_BASS[i];
        if (lead) this.tone(midiToFreq(lead + shift), 0.18, "sine", 0.032);
        if (bass) this.tone(midiToFreq(bass), 0.16, "triangle", 0.024);
      }
      this.bgmStep += 1;
    }, stepMs);
  }

  stopBgm(clearTrack = true) {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (clearTrack) this.bgmTrack = null;
  }

  graze() { this.tone(1620, 0.03, "sine", 0.042, 2260); }
  hit() { this.tone(195, 0.24, "sawtooth", 0.11, 48); }
  bomb() {
    this.tone(440, 0.36, "sawtooth", 0.085, 95, 0);
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
      this.tone(f, 0.13, "triangle", 0.055, f * 1.04, i * 0.04);
    });
  }
  spellCutIn() {
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
      this.tone(f, 0.16, "sine", 0.06, f * 1.02, i * 0.045);
    });
  }
  catch(combo = 1) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const f = scale[Math.min(combo - 1, scale.length - 1)];
    this.tone(f, 0.095, "triangle", 0.072, f * 1.06);
  }
  fever() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
      this.tone(f, 0.14, "sine", 0.07, null, i * 0.048);
    });
  }
  unlock() {
    [659.25, 830.61, 987.77, 1318.51].forEach((f, i) => {
      this.tone(f, 0.14, "triangle", 0.068, null, i * 0.06);
    });
  }
  clear() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093].forEach((f, i) => {
      this.tone(f, 0.24, "triangle", 0.08, null, i * 0.07);
    });
  }
}

export const sfx = new CeruneAudio();

function loadFoundSet() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return new Set(Array.isArray(raw) ? raw : []);
  } catch {
    return new Set();
  }
}

function saveFoundSet(set) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...set])); } catch {}
}

function loadScores() {
  try {
    return JSON.parse(localStorage.getItem(SCORE_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

function saveScore(gameId, score, extra = {}) {
  const scores = loadScores();
  const prev = Number(scores[gameId] || 0);
  const isNew = score > prev;
  if (isNew) scores[gameId] = Math.floor(score);
  Object.assign(scores, extra);
  try { localStorage.setItem(SCORE_KEY, JSON.stringify(scores)); } catch {}
  return { best: Math.max(prev, Math.floor(score)), isNew };
}

export function createArcadeHub(hooks) {
  const found = loadFoundSet();
  let activeCleanup = null;
  let activeModalId = null;

  function renderFoundPill() {
    let pill = document.getElementById("ee-dex-pill");
    if (!pill) {
      pill = document.createElement("button");
      pill.id = "ee-dex-pill";
      pill.type = "button";
      pill.className = "ee-dex-pill";
      pill.addEventListener("click", () => openSecretRoom());
      document.body.appendChild(pill);
    }
    const count = found.size;
    const total = SECRET_DEX.length;
    pill.style.display = count > 0 ? "inline-flex" : "none";
    pill.classList.toggle("is-complete", count >= total);
    pill.innerHTML = count >= total
      ? `✦ SELF-HOSTED (${count}/${total})`
      : `✦ ${count} / ${total}`;
  }

  function unlockSecret(id, customMsg = null) {
    const entry = SECRET_DEX.find((s) => s.id === id);
    if (!entry) return false;
    const isFirst = !found.has(id);
    if (isFirst) {
      found.add(id);
      saveFoundSet(found);
      sfx.unlock();
      renderFoundPill();
      if (found.size === SECRET_DEX.length) {
        hooks.showToast(`✦ 全${SECRET_DEX.length}種の隠し要素をコンプリート！ SELF-HOSTED COMPLETE`, 4400);
        if (hooks.triggerSparkBurst) hooks.triggerSparkBurst(0x7ef2be, 95, 0.08);
      } else {
        hooks.showToast(customMsg || `✦ 隠し要素を発見 (${found.size}/${SECRET_DEX.length}): ${entry.title}`, 3000);
      }
    }
    return isFirst;
  }

  function resetSecrets() {
    found.clear();
    saveFoundSet(found);
    renderFoundPill();
  }

  function closeModal() {
    sfx.stopBgm(true);
    if (activeCleanup) {
      try { activeCleanup(); } catch {}
      activeCleanup = null;
    }
    activeModalId = null;
    const root = document.getElementById("ee-arcade-root");
    if (root) root.remove();
    hooks.setOverlayOpen(false);
  }

  function mountModal(id, title, subtitle, bodyHtml) {
    closeModal();
    activeModalId = id;
    hooks.setOverlayOpen(true);

    const root = document.createElement("div");
    root.id = "ee-arcade-root";
    root.className = "ee-arcade-backdrop";
    root.innerHTML = `
      <div class="ee-arcade-card" role="dialog" aria-modal="true" aria-label="${title}">
        <header class="ee-arcade-head">
          <div>
            <div class="ee-arcade-title">${title}</div>
            <div class="ee-arcade-sub">${subtitle}</div>
          </div>
          <div class="ee-arcade-actions">
            <button type="button" class="ee-arcade-btn" data-ee-mute title="サウンド切替">${sfx.muted ? "🔇 Mute" : "🔊 BGM/SFX"}</button>
            <button type="button" class="ee-arcade-btn" data-ee-room title="秘密の部屋">✦ ${found.size}/${SECRET_DEX.length}</button>
            <button type="button" class="ee-arcade-btn ee-arcade-btn--close" data-ee-close>esc ×</button>
          </div>
        </header>
        <div class="ee-arcade-body">${bodyHtml}</div>
      </div>
    `;
    document.body.appendChild(root);

    root.addEventListener("click", (e) => {
      if (e.target === root || e.target.closest("[data-ee-close]")) {
        closeModal();
      } else if (e.target.closest("[data-ee-mute]")) {
        const muted = sfx.toggleMute();
        const btn = root.querySelector("[data-ee-mute]");
        if (btn) btn.textContent = muted ? "🔇 Mute" : "🔊 BGM/SFX";
      } else if (e.target.closest("[data-ee-room]")) {
        if (activeModalId !== "secret_room") openSecretRoom();
      }
    });

    return root;
  }

  function launchCreditsFireworks() {
    closeModal();
    hooks.goToScene(0);
    sfx.clear();
    const colors = [0x8ee0fc, 0xb9b2ff, 0x7ef2be, 0xf9a8d4];
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        if (hooks.triggerSparkBurst) {
          hooks.triggerSparkBurst(colors[i % colors.length], 48, 0.055, 0.18 + Math.random() * 0.64, 0.22 + Math.random() * 0.45);
        }
      }, i * 320);
    }
    hooks.showToast("✦ CERUNE SELF-HOSTED // 36/36 paths verified · 🐾 Powered by cats.", 4600);
  }

  function openSecretRoom() {
    const scores = loadScores();
    const count = found.size;
    const total = SECRET_DEX.length;
    const rankStr = scores.danmakuRank ? ` · RANK ${scores.danmakuRank}` : "";

    const html = `
      <div class="ee-room">
        <div class="ee-room-hero">
          <div class="ee-room-toprow">
            <div>
              <div class="ee-room-badge">${count >= total ? "✦ SELF-HOSTED COMPLETE" : `DISCOVERED ${count} / ${total}`}</div>
              <p class="ee-room-note">昔の個人HPにあった「秘密の部屋」。未発見のヒント欄は<strong>ドラッグ反転</strong>で読めます。</p>
            </div>
            <div class="ee-soundtest">
              <span class="ee-soundtest__lbl">♪ SOUND TEST</span>
              <button type="button" class="ee-arcade-btn" data-bgm="danmaku">弾幕BGM</button>
              <button type="button" class="ee-arcade-btn" data-bgm="cozy">ねこBGM</button>
              <button type="button" class="ee-arcade-btn" data-bgm="stop">■</button>
            </div>
          </div>

          <div class="ee-room-launchers">
            <button type="button" class="ee-launch-btn" data-launch="danmaku">
              <span>⚡ DEAD CODE BULLET</span>
              <small>東方風弾幕 · BEST ${scores.danmaku || 0}${rankStr}</small>
            </button>
            <button type="button" class="ee-launch-btn" data-launch="cat">
              <span>🐾 CAT.EMIT()</span>
              <small>ねこキャッチ · BEST ${scores.cat || 0}</small>
            </button>
            <button type="button" class="ee-launch-btn" data-launch="doodle">
              <span>✎ DOODLE → CERUNE</span>
              <small>星座お絵かきコンパイラ</small>
            </button>
          </div>
          ${count >= total ? `
            <button type="button" class="ee-launch-btn ee-launch-btn--gold" data-launch="credits">
              ✦ 真・夜明け（SELF-HOSTED 祝福花火を見る）
            </button>
          ` : ""}
        </div>

        <div class="ee-dex-grid">
          ${SECRET_DEX.map((item, idx) => {
            const ok = found.has(item.id);
            return `
              <div class="ee-dex-item ${ok ? "is-found" : ""}">
                <div class="ee-dex-item__head">
                  <span class="ee-dex-num">#${String(idx + 1).padStart(2, "0")}</span>
                  <span class="ee-dex-name">${ok ? item.title : "？？？"}</span>
                  <span class="ee-dex-state">${ok ? "✔ FOUND" : "LOCKED"}</span>
                </div>
                <p class="ee-dex-clue">${item.clue}</p>
                <div class="ee-dex-spoiler" title="ドラッグ反転でヒントを表示">${item.spoiler}</div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;

    const root = mountModal(
      "secret_room",
      "✦ SECRET ROOM // 秘密の部屋",
      "hokutaka.dev — hidden personal homepage archive",
      html
    );

    root.querySelectorAll("[data-launch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-launch");
        if (target === "danmaku") launchDanmaku();
        else if (target === "cat") launchCatGame();
        else if (target === "doodle") launchDoodleCompiler();
        else if (target === "credits") launchCreditsFireworks();
      });
    });

    root.querySelectorAll("[data-bgm]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tr = btn.getAttribute("data-bgm");
        if (tr === "stop") sfx.stopBgm(true);
        else sfx.startBgm(tr);
      });
    });
  }

  /* ========================================================================
     GAME 1: CERUNE: DEAD CODE BULLET
     ======================================================================== */
  function launchDanmaku() {
    unlockSecret("game_danmaku");
    const W = 620;
    const H = 430;
    const scores = loadScores();

    const root = mountModal(
      "danmaku",
      "CERUNE: DEAD CODE BULLET",
      "移動: マウス or 矢印/WASD ｜ 低速＆ビット収束: Shift/左クリック ｜ DCEボム: X/右クリック",
      `
        <div class="ee-game-wrap">
          <div class="ee-hud">
            <span>SCORE <strong id="dm-score">0</strong></span>
            <span>BEST <strong id="dm-best">${scores.danmaku || 0}</strong></span>
            <span>GRAZE <strong id="dm-graze">0</strong></span>
            <span>LIFE <strong id="dm-life">♥♥♥</strong></span>
            <span>DCE BOMB <strong id="dm-bomb">⚡⚡</strong></span>
            <button type="button" class="ee-hud-btn" id="dm-bomb-btn">DCE発動 [X]</button>
          </div>
          <div class="ee-canvas-box">
            <canvas id="dm-canvas" width="${W}" height="${H}"></canvas>
            <div class="ee-game-overlay" id="dm-overlay" style="display:none;"></div>
          </div>
        </div>
      `
    );

    sfx.startBgm("danmaku");

    const canvas = root.querySelector("#dm-canvas");
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = "100%";
    canvas.style.maxWidth = `${W}px`;
    canvas.style.height = "auto";
    ctx.scale(dpr, dpr);

    const scoreEl = root.querySelector("#dm-score");
    const bestEl = root.querySelector("#dm-best");
    const grazeEl = root.querySelector("#dm-graze");
    const lifeEl = root.querySelector("#dm-life");
    const bombEl = root.querySelector("#dm-bomb");
    const overlayEl = root.querySelector("#dm-overlay");
    const bombBtn = root.querySelector("#dm-bomb-btn");

    const PHASES = [
      { name: "HIR: Spiral Parser", spell: "解析符『スパイラル・パース』", maxHp: 420, color: "#8ee0fc" },
      { name: "MIR: Control Flow Web", spell: "制御符『基本ブロックの網』", maxHp: 500, color: "#b9b2ff" },
      { name: "SSA: 36 Execution Paths", spell: "終符『36経路同時実行・全部同じバグ』", maxHp: 620, color: "#7ef2be" }
    ];
    const RUNES = ["HIR", "MIR", "SSA", "LIR", "VM", "WAT", "LLVM", "QBE", "NATIVE"];

    const keys = new Set();
    let pointerActive = false;
    let pointerX = W / 2;
    let pointerY = H - 70;
    let mouseFocus = false;

    const g = {
      running: true,
      over: false,
      t: 0,
      score: 0,
      graze: 0,
      lives: 3,
      bombs: 2,
      invuln: 0,
      shake: 0,
      hitFlash: 0,
      bossFlash: 0,
      phase: 0,
      bossHp: PHASES[0].maxHp,
      bossX: W / 2,
      bossY: 92,
      cutInTimer: 2.2,
      bombWave: 0,
      px: W / 2,
      py: H - 70,
      bitSpread: 26,
      shotCd: 0,
      fireTimer: 0,
      pBullets: [],
      eBullets: [],
      particles: [],
      stars: Array.from({ length: 85 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        s: 0.7 + Math.random() * 1.6,
        v: 18 + Math.random() * 34,
        a: 0.25 + Math.random() * 0.55
      }))
    };

    function spawnParticles(x, y, color, n = 10, label = null) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * 145;
        g.particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.4 + Math.random() * 0.45,
          maxLife: 0.85,
          color,
          r: 1.5 + Math.random() * 2.4,
          label: i === 0 ? label : null
        });
      }
    }

    function triggerBomb() {
      if (!g.running || g.over || g.bombs <= 0 || g.bombWave > 0.05) return;
      g.bombs -= 1;
      g.bombWave = 1.0;
      g.shake = 0.35;
      g.invuln = Math.max(g.invuln, 1.9);
      sfx.bomb();
      let cleared = 0;
      for (const b of g.eBullets) {
        cleared += 1;
        g.score += 40;
        spawnParticles(b.x, b.y, "#7ef2be", 3, cleared % 5 === 0 ? "nop×" : null);
      }
      g.eBullets.length = 0;
      g.bossHp = Math.max(1, g.bossHp - 65);
      g.bossFlash = 0.25;
    }

    function showEndOverlay(won) {
      g.running = false;
      g.over = true;
      sfx.stopBgm(true);
      const rank = !won ? "C" : (g.lives >= 3 && g.graze >= 25 ? "S" : g.lives >= 2 ? "A" : "B");
      const { best, isNew } = saveScore("danmaku", g.score, won ? { danmakuRank: rank } : {});
      bestEl.textContent = String(best);
      if (won) sfx.clear();
      overlayEl.style.display = "flex";
      overlayEl.innerHTML = `
        <div class="ee-end-box">
          <div class="ee-end-tag">${won ? `✔ OPTIMIZATION COMPLETE · RANK ${rank}` : "✖ SEGFAULT IN BB0"}</div>
          <h3>${won ? "68.4 GiB → 0.4 KB 最適化完了！" : "未定義動作に被弾しました"}</h3>
          <p>SCORE: <strong>${Math.floor(g.score)}</strong> ${isNew ? '<span class="ee-new">NEW BEST!</span>' : ""} ｜ GRAZE: <strong>${g.graze}</strong></p>
          <div class="ee-end-btns">
            <button type="button" class="ee-launch-btn" id="dm-retry">もういちど挑む</button>
            <button type="button" class="ee-arcade-btn" data-ee-room>秘密の部屋へ</button>
          </div>
        </div>
      `;
      overlayEl.querySelector("#dm-retry")?.addEventListener("click", () => launchDanmaku());
    }

    function emitBossPattern(dt) {
      g.fireTimer += dt;
      const p = g.phase;
      if (p === 0 && g.fireTimer >= 0.22) {
        g.fireTimer = 0;
        const base = g.t * 2.2;
        for (let k = 0; k < 6; k++) {
          const ang = base + (k * Math.PI * 2) / 6;
          g.eBullets.push({
            x: g.bossX, y: g.bossY,
            vx: Math.cos(ang) * 130, vy: Math.sin(ang) * 130,
            r: 4.5, shape: k % 2 === 0 ? "needle" : "orb",
            color: k % 2 === 0 ? "#8ee0fc" : "#b9b2ff", grazed: false
          });
        }
      } else if (p === 1 && g.fireTimer >= 0.19) {
        g.fireTimer = 0;
        const swing = Math.sin(g.t * 2.5) * 0.68;
        for (let k = -3; k <= 3; k++) {
          const ang = Math.PI / 2 + swing + k * 0.23;
          g.eBullets.push({
            x: g.bossX, y: g.bossY,
            vx: Math.cos(ang) * 148, vy: Math.sin(ang) * 148,
            r: 4.6, shape: "needle",
            color: k % 2 === 0 ? "#c4b5fd" : "#f472b6", grazed: false
          });
        }
        if (Math.floor(g.t * 5) % 3 === 0) {
          const aim = Math.atan2(g.py - g.bossY, g.px - g.bossX);
          g.eBullets.push({
            x: g.bossX, y: g.bossY,
            vx: Math.cos(aim) * 182, vy: Math.sin(aim) * 182,
            r: 5.8, shape: "star", color: "#7ef2be", grazed: false
          });
        }
      } else if (p === 2 && g.fireTimer >= 0.16) {
        g.fireTimer = 0;
        const petals = 8;
        const spin = g.t * 1.95;
        for (let k = 0; k < petals; k++) {
          const a1 = spin + (k * Math.PI * 2) / petals;
          const a2 = -spin * 1.18 + (k * Math.PI * 2) / petals;
          g.eBullets.push({
            x: g.bossX, y: g.bossY,
            vx: Math.cos(a1) * 138, vy: Math.sin(a1) * 138,
            r: 4.4, shape: "needle", color: "#8ee0fc", grazed: false
          });
          if (k % 2 === 0) {
            g.eBullets.push({
              x: g.bossX, y: g.bossY,
              vx: Math.cos(a2) * 114, vy: Math.sin(a2) * 114,
              r: 5.2, shape: "star", color: "#f9a8d4", grazed: false
            });
          }
        }
      }
    }

    const onKeyDown = (e) => {
      if (e.key === "Escape") { closeModal(); return; }
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (k === "x") triggerBomb();
      keys.add(k);
    };
    const onKeyUp = (e) => keys.delete(e.key.toLowerCase());
    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const touchOffsetY = e.pointerType === "touch" ? -38 : 0;
      pointerX = ((e.clientX - rect.left) / rect.width) * W;
      pointerY = ((e.clientY - rect.top) / rect.height) * H + touchOffsetY;
      pointerActive = true;
    };
    const onDown = (e) => {
      if (e.button === 2) { e.preventDefault(); triggerBomb(); return; }
      if (e.pointerType !== "touch") mouseFocus = true;
      onMove(e);
    };
    const onUp = () => { mouseFocus = false; };
    const onCtx = (e) => { e.preventDefault(); triggerBomb(); };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    canvas.addEventListener("contextmenu", onCtx);
    bombBtn.addEventListener("click", triggerBomb);

    let last = performance.now();
    let rafId = 0;

    function loop(now) {
      rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const focus = keys.has("shift") || mouseFocus;

      if (g.running) {
        g.t += dt;
        if (g.invuln > 0) g.invuln = Math.max(0, g.invuln - dt);
        if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
        if (g.hitFlash > 0) g.hitFlash = Math.max(0, g.hitFlash - dt);
        if (g.bossFlash > 0) g.bossFlash = Math.max(0, g.bossFlash - dt);
        if (g.cutInTimer > 0) g.cutInTimer = Math.max(0, g.cutInTimer - dt);
        if (g.bombWave > 0) g.bombWave = Math.max(0, g.bombWave - dt * 1.55);

        g.bitSpread += ((focus ? 11 : 28) - g.bitSpread) * 0.18;

        let dx = (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0);
        let dy = (keys.has("arrowdown") || keys.has("s") ? 1 : 0) - (keys.has("arrowup") || keys.has("w") ? 1 : 0);

        if (dx !== 0 || dy !== 0) {
          pointerActive = false;
          const len = Math.hypot(dx, dy) || 1;
          const spd = focus ? 122 : 265;
          g.px += (dx / len) * spd * dt;
          g.py += (dy / len) * spd * dt;
        } else if (pointerActive) {
          const lerp = focus ? 0.16 : 0.34;
          g.px += (pointerX - g.px) * lerp;
          g.py += (pointerY - g.py) * lerp;
        }
        g.px = Math.max(18, Math.min(W - 18, g.px));
        g.py = Math.max(44, Math.min(H - 18, g.py));

        g.bossX = W / 2 + Math.sin(g.t * (0.9 + g.phase * 0.35)) * (112 + g.phase * 24);
        g.bossY = 92 + Math.cos(g.t * 1.4) * 14;

        g.shotCd -= dt;
        if (g.shotCd <= 0) {
          g.shotCd = 0.08;
          g.pBullets.push({ x: g.px - 5, y: g.py - 12, vy: -540, color: "#8ee0fc", dmg: 2.1 });
          g.pBullets.push({ x: g.px + 5, y: g.py - 12, vy: -540, color: "#8ee0fc", dmg: 2.1 });
          g.pBullets.push({ x: g.px - g.bitSpread, y: g.py - 4, vy: -510, color: "#b9b2ff", dmg: 1.4 });
          g.pBullets.push({ x: g.px + g.bitSpread, y: g.py - 4, vy: -510, color: "#7ef2be", dmg: 1.4 });
        }

        emitBossPattern(dt);

        for (let i = g.pBullets.length - 1; i >= 0; i--) {
          const b = g.pBullets[i];
          b.y += b.vy * dt;
          if (b.y < -14) { g.pBullets.splice(i, 1); continue; }
          if (Math.hypot(b.x - g.bossX, b.y - g.bossY) < 30) {
            g.pBullets.splice(i, 1);
            g.bossHp -= b.dmg;
            g.bossFlash = 0.05;
            g.score += 10;
            spawnParticles(b.x, b.y, b.color, 2);
            if (g.bossHp <= 0) {
              g.eBullets.length = 0;
              g.shake = 0.42;
              spawnParticles(g.bossX, g.bossY, "#7ef2be", 34, "PASS OK!");
              g.score += 2000 * (g.phase + 1);
              if (g.phase < PHASES.length - 1) {
                g.phase += 1;
                g.bossHp = PHASES[g.phase].maxHp;
                g.cutInTimer = 2.4;
                g.bombs = Math.min(3, g.bombs + 1);
                sfx.spellCutIn();
              } else {
                showEndOverlay(true);
              }
            }
          }
        }

        for (let i = g.eBullets.length - 1; i >= 0; i--) {
          const b = g.eBullets[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < -22 || b.x > W + 22 || b.y < -22 || b.y > H + 22) {
            g.eBullets.splice(i, 1);
            continue;
          }
          const dist = Math.hypot(b.x - g.px, b.y - g.py);
          if (!b.grazed && dist < 26 && dist >= b.r + 3.0) {
            b.grazed = true;
            g.graze += 1;
            g.score += 65;
            sfx.graze();
            spawnParticles(g.px, g.py, "#ffffff", 3);
            if (g.graze % 32 === 0 && g.bombs < 3) {
              g.bombs += 1;
              spawnParticles(g.px, g.py, "#7ef2be", 12, "+DCE BOMB");
            }
          }
          if (g.invuln <= 0 && dist < b.r + 2.8) {
            g.eBullets.splice(i, 1);
            g.lives -= 1;
            g.invuln = 2.1;
            g.shake = 0.4;
            g.hitFlash = 0.28;
            sfx.hit();
            spawnParticles(g.px, g.py, "#f472b6", 24, "UB!");
            if (g.lives <= 0) showEndOverlay(false);
          }
        }

        for (const s of g.stars) {
          s.y += s.v * dt;
          if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
        }
        for (let i = g.particles.length - 1; i >= 0; i--) {
          const pt = g.particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
          if (pt.life <= 0) g.particles.splice(i, 1);
        }

        scoreEl.textContent = String(Math.floor(g.score));
        grazeEl.textContent = String(g.graze);
        lifeEl.textContent = "♥".repeat(Math.max(0, g.lives)) || "—";
        bombEl.textContent = "⚡".repeat(Math.max(0, g.bombs)) || "—";
      }

      ctx.save();
      if (g.shake > 0) {
        ctx.translate((Math.random() - 0.5) * g.shake * 16, (Math.random() - 0.5) * g.shake * 16);
      }

      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#070e1f");
      grad.addColorStop(0.65, "#112146");
      grad.addColorStop(1, "#1c3262");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      for (const s of g.stars) {
        ctx.fillStyle = `rgba(210, 236, 255, ${s.a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.s * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      const phaseInfo = PHASES[g.phase];
      ctx.save();
      ctx.translate(g.bossX, g.bossY);
      ctx.rotate(g.t * 0.45);
      ctx.strokeStyle = `${phaseInfo.color}44`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `${phaseInfo.color}88`;
      ctx.font = "8px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      RUNES.forEach((rune, idx) => {
        const a = (idx * Math.PI * 2) / RUNES.length;
        ctx.save();
        ctx.rotate(a);
        ctx.fillText(rune, 0, -47);
        ctx.restore();
      });
      ctx.restore();

      if (g.bombWave > 0) {
        const rad = (1 - g.bombWave) * 560;
        ctx.beginPath();
        ctx.arc(g.px, g.py, rad, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(126, 242, 190, ${g.bombWave * 0.85})`;
        ctx.lineWidth = 5;
        ctx.stroke();
      }

      const hpRatio = Math.max(0, g.bossHp / phaseInfo.maxHp);
      ctx.beginPath();
      ctx.arc(g.bossX, g.bossY, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpRatio);
      ctx.strokeStyle = phaseInfo.color;
      ctx.lineWidth = 3.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(g.bossX, g.bossY, 20, 0, Math.PI * 2);
      ctx.fillStyle = g.bossFlash > 0 ? "rgba(142, 224, 252, 0.45)" : "rgba(14, 24, 52, 0.94)";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = "#e6f6ff";
      ctx.font = "bold 9px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText("68GiB", g.bossX, g.bossY + 3);

      ctx.fillStyle = "rgba(10, 18, 38, 0.78)";
      ctx.fillRect(10, 10, W - 20, 24);
      ctx.fillStyle = phaseInfo.color;
      ctx.font = "bold 11px 'JetBrains Mono', monospace";
      ctx.textAlign = "left";
      ctx.fillText(`PHASE ${g.phase + 1}/3  ${phaseInfo.spell}`, 18, 26);

      if (g.cutInTimer > 0) {
        const slide = Math.min(1, (2.4 - g.cutInTimer) * 4) * Math.min(1, g.cutInTimer * 2);
        ctx.save();
        ctx.globalAlpha = slide;
        ctx.fillStyle = "rgba(14, 26, 56, 0.88)";
        ctx.fillRect(0, H * 0.42 - 22, W, 44);
        ctx.strokeStyle = phaseInfo.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, H * 0.42 - 22); ctx.lineTo(W, H * 0.42 - 22);
        ctx.moveTo(0, H * 0.42 + 22); ctx.lineTo(W, H * 0.42 + 22);
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 14px 'Zen Maru Gothic', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`✦ ${phaseInfo.spell} ✦`, W / 2 + (1 - slide) * 40, H * 0.42 + 5);
        ctx.restore();
      }

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      for (const b of g.pBullets) {
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x - 1.5, b.y - 8, 3, 15);
      }

      for (const b of g.eBullets) {
        if (b.shape === "needle") {
          const ang = Math.atan2(b.vy, b.vx);
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(ang);
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, b.r * 1.9, b.r * 0.78, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.ellipse(1, 0, b.r * 1.1, b.r * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (b.shape === "star") {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(g.t * 4);
          ctx.fillStyle = b.color;
          ctx.beginPath();
          for (let v = 0; v < 8; v++) {
            const rad = v % 2 === 0 ? b.r * 1.45 : b.r * 0.6;
            const a = (v * Math.PI) / 4;
            if (v === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(0, 0, b.r * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r + 1.8, 0, Math.PI * 2);
          ctx.fillStyle = b.color;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r * 0.55, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
        }
      }
      ctx.restore();

      const blink = g.invuln > 0 && Math.floor(g.t * 16) % 2 === 0;
      if (!blink) {
        if (focus) {
          ctx.beginPath();
          ctx.arc(g.px, g.py, 22, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(142, 224, 252, 0.35)";
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        const bob = Math.sin(g.t * 6) * 2.5;
        ctx.fillStyle = "#b9b2ff";
        ctx.beginPath(); ctx.arc(g.px - g.bitSpread, g.py + bob, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#7ef2be";
        ctx.beginPath(); ctx.arc(g.px + g.bitSpread, g.py - bob, 4, 0, Math.PI * 2); ctx.fill();

        ctx.save();
        ctx.translate(g.px, g.py);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = "rgba(142, 224, 252, 0.32)";
        ctx.strokeStyle = "#8ee0fc";
        ctx.lineWidth = 1.8;
        ctx.fillRect(-8, -8, 16, 16);
        ctx.strokeRect(-8, -8, 16, 16);
        ctx.restore();

        ctx.beginPath();
        ctx.arc(g.px, g.py, focus ? 3.5 : 2.2, 0, Math.PI * 2);
        ctx.fillStyle = focus ? "#ff6b9d" : "#ffffff";
        ctx.fill();
      }

      for (const pt of g.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        if (pt.label) {
          ctx.fillStyle = pt.color;
          ctx.font = "bold 10px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(pt.label, pt.x, pt.y);
        } else {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      if (g.hitFlash > 0) {
        ctx.fillStyle = `rgba(244, 114, 182, ${g.hitFlash * 0.7})`;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.restore();
    }

    rafId = requestAnimationFrame(loop);

    activeCleanup = () => {
      sfx.stopBgm(true);
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointerup", onUp);
    };
  }

  /* ========================================================================
     GAME 2: CAT.EMIT()
     ======================================================================== */
  function launchCatGame() {
    unlockSecret("game_cat");
    const W = 620;
    const H = 410;
    const scores = loadScores();

    const root = mountModal(
      "cat",
      "CAT.EMIT() — 星屑コンパイル・キャッチ",
      "移動: マウス or ←/→ ｜ fn・ssa・🐾・Tint* をキャッチ！ UB と 68GiB は避けよう",
      `
        <div class="ee-game-wrap">
          <div class="ee-hud">
            <span>SCORE <strong id="ct-score">0</strong></span>
            <span>BEST <strong id="ct-best">${scores.cat || 0}</strong></span>
            <span>COMBO <strong id="ct-combo">x1</strong></span>
            <span>LIFE <strong id="ct-life">♥♥♥</strong></span>
            <span id="ct-fever" class="ee-fever-badge" style="display:none;">✦ LEAN FEVER ×2</span>
          </div>
          <div class="ee-canvas-box">
            <canvas id="ct-canvas" width="${W}" height="${H}"></canvas>
            <div class="ee-game-overlay" id="ct-overlay" style="display:none;"></div>
          </div>
        </div>
      `
    );

    sfx.startBgm("cozy");

    const canvas = root.querySelector("#ct-canvas");
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = "100%";
    canvas.style.maxWidth = `${W}px`;
    canvas.style.height = "auto";
    ctx.scale(dpr, dpr);

    const scoreEl = root.querySelector("#ct-score");
    const bestEl = root.querySelector("#ct-best");
    const comboEl = root.querySelector("#ct-combo");
    const lifeEl = root.querySelector("#ct-life");
    const feverEl = root.querySelector("#ct-fever");
    const overlayEl = root.querySelector("#ct-overlay");

    const keys = new Set();
    let pointerX = null;

    const g = {
      running: true,
      t: 0,
      score: 0,
      combo: 0,
      maxCombo: 0,
      lives: 3,
      fever: 0,
      catX: W / 2,
      catVx: 0,
      catHop: 0,
      catHappy: 0,
      catHurt: 0,
      spawnCd: 0.35,
      pawCd: 0,
      items: [],
      popups: [],
      confetti: [],
      paws: [],
      clouds: [
        { x: 90, y: 66, s: 1.0, v: 11 },
        { x: 340, y: 48, s: 0.78, v: 8 },
        { x: 520, y: 92, s: 1.15, v: 14 }
      ]
    };

    const GOOD_POOL = [
      { label: "fn", pts: 100, bg: "#f2f1fe", stroke: "#6b66d4", txt: "#4f49be" },
      { label: "i64", pts: 120, bg: "#eef8ff", stroke: "#3699bc", txt: "#1c6e8c" },
      { label: "ssa", pts: 180, bg: "#ecfdf5", stroke: "#10b981", txt: "#047857" },
      { label: "🐾", pts: 240, bg: "#fdf2f8", stroke: "#ec4899", txt: "#be185d" }
    ];

    function burstConfetti(x, y, n = 10) {
      const cols = ["#6b66d4", "#3699bc", "#10b981", "#f472b6", "#f59e0b"];
      for (let i = 0; i < n; i++) {
        const a = -Math.PI * Math.random();
        const sp = 55 + Math.random() * 115;
        g.confetti.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 30,
          color: cols[i % cols.length],
          life: 0.7 + Math.random() * 0.4
        });
      }
    }

    function spawnItem() {
      const r = Math.random();
      const speedBoost = Math.min(135, g.t * 2.5);
      const x = 36 + Math.random() * (W - 72);
      if (g.fever <= 0 && r < 0.05) {
        g.items.push({ x, y: -20, vy: 130 + speedBoost * 0.5, kind: "tint", label: "Tint*", r: 21 });
      } else if (g.fever <= 0 && r < 0.11) {
        g.items.push({ x, y: -20, vy: 138 + speedBoost * 0.6, kind: "fever", label: "★Lean", r: 20 });
      } else if (g.fever <= 0 && r < 0.33) {
        const heavy = Math.random() < 0.45;
        g.items.push({
          x, y: -20,
          vy: (heavy ? 185 : 155) + speedBoost,
          kind: "bad",
          label: heavy ? "68GiB" : "UB!",
          r: heavy ? 22 : 17
        });
      } else {
        const pick = g.fever > 0 ? GOOD_POOL[3] : GOOD_POOL[Math.floor(Math.random() * GOOD_POOL.length)];
        g.items.push({
          x, y: -20,
          vy: 128 + Math.random() * 64 + speedBoost,
          kind: "good",
          ...pick,
          r: 18
        });
      }
    }

    function drawCloud(x, y, s) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = "rgba(255, 255, 255, 0.76)";
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.arc(18, -5, 22, 0, Math.PI * 2);
      ctx.arc(38, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawCat(x, y, hop, happy, hurt, vx) {
      ctx.save();
      const tilt = Math.max(-0.16, Math.min(0.16, vx * 0.0005));
      const scaleX = 1 + hop * 0.14;
      const scaleY = 1 - hop * 0.1;
      ctx.translate(x, y - hop * 18);
      ctx.rotate(tilt);
      ctx.scale(scaleX, scaleY);

      ctx.fillStyle = "rgba(107, 102, 212, 0.12)";
      ctx.beginPath();
      ctx.ellipse(0, 22 + hop * 14, 24 - hop * 4, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (g.fever > 0) {
        ctx.strokeStyle = "rgba(107, 102, 212, 0.45)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, -1, 30 + Math.sin(g.t * 10) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.moveTo(22, 6);
      ctx.quadraticCurveTo(35 + Math.sin(g.t * 7) * 5, 2, 31, -11);
      ctx.strokeStyle = "#6b66d4";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 6, 24, 15, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#6b66d4";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-16, -6); ctx.lineTo(-20, -24); ctx.lineTo(-5, -14); ctx.closePath();
      ctx.moveTo(16, -6); ctx.lineTo(20, -24); ctx.lineTo(5, -14); ctx.closePath();
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -4, 17, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "#6b66d4";
      ctx.fillStyle = "#6b66d4";
      ctx.lineWidth = 1.9;
      if (hurt > 0) {
        ctx.font = "bold 10px monospace";
        ctx.textAlign = "center";
        ctx.fillText("×   ×", 0, -2);
      } else if (happy > 0 || g.fever > 0) {
        ctx.beginPath();
        ctx.arc(-6, -4, 3.2, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(6, -4, 3.2, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else if (Math.sin(g.t * 1.6) > 0.96) {
        ctx.beginPath();
        ctx.moveTo(-8, -5); ctx.lineTo(-4, -5);
        ctx.moveTo(4, -5); ctx.lineTo(8, -5);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(-6, -5, 2.2, 0, Math.PI * 2);
        ctx.arc(6, -5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = "rgba(249, 168, 212, 0.72)";
      ctx.beginPath();
      ctx.arc(-11, -1, 2.5, 0, Math.PI * 2);
      ctx.arc(11, -1, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-3, 0); ctx.quadraticCurveTo(0, 3.2, 3, 0);
      ctx.strokeStyle = "#6b66d4";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.restore();
    }

    function showOver() {
      g.running = false;
      sfx.stopBgm(true);
      const { best, isNew } = saveScore("cat", g.score);
      bestEl.textContent = String(best);
      overlayEl.style.display = "flex";
      overlayEl.innerHTML = `
        <div class="ee-end-box">
          <div class="ee-end-tag">🐾 CAT.EMIT() FINISHED</div>
          <h3>おつかれにゃん！</h3>
          <p>SCORE: <strong>${Math.floor(g.score)}</strong> ${isNew ? '<span class="ee-new">NEW BEST!</span>' : ""} ｜ MAX COMBO: <strong>${g.maxCombo}</strong></p>
          <div class="ee-end-btns">
            <button type="button" class="ee-launch-btn" id="ct-retry">もういちど遊ぶ</button>
            <button type="button" class="ee-arcade-btn" data-ee-room>秘密の部屋へ</button>
          </div>
        </div>
      `;
      overlayEl.querySelector("#ct-retry")?.addEventListener("click", () => launchCatGame());
    }

    const onKeyDown = (e) => {
      if (e.key === "Escape") { closeModal(); return; }
      keys.add(e.key.toLowerCase());
    };
    const onKeyUp = (e) => keys.delete(e.key.toLowerCase());
    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / rect.width) * W;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onMove);

    let last = performance.now();
    let rafId = 0;

    function loop(now) {
      rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (g.running) {
        g.t += dt;
        const prevX = g.catX;
        if (g.catHop > 0) g.catHop = Math.max(0, g.catHop - dt * 3.8);
        if (g.catHappy > 0) g.catHappy = Math.max(0, g.catHappy - dt);
        if (g.catHurt > 0) g.catHurt = Math.max(0, g.catHurt - dt);
        if (g.fever > 0) {
          g.fever = Math.max(0, g.fever - dt);
          if (g.fever <= 0) {
            feverEl.style.display = "none";
            sfx.startBgm("cozy");
          }
        }

        const dir = (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0);
        if (dir !== 0) {
          pointerX = null;
          g.catX += dir * 370 * dt;
        } else if (pointerX !== null) {
          g.catX += (pointerX - g.catX) * 0.28;
        }
        g.catX = Math.max(32, Math.min(W - 32, g.catX));
        g.catVx = (g.catX - prevX) / Math.max(dt, 0.001);

        g.pawCd -= dt;
        if (Math.abs(g.catVx) > 65 && g.pawCd <= 0) {
          g.pawCd = 0.14;
          g.paws.push({ x: g.catX, y: H - 24, life: 0.7 });
        }

        for (const c of g.clouds) {
          c.x += c.v * dt;
          if (c.x > W + 70) c.x = -70;
        }

        g.spawnCd -= dt;
        if (g.spawnCd <= 0) {
          g.spawnCd = Math.max(0.22, (g.fever > 0 ? 0.2 : 0.6) - g.t * 0.005);
          spawnItem();
        }

        const catY = H - 48;
        for (let i = g.items.length - 1; i >= 0; i--) {
          const it = g.items[i];
          it.y += it.vy * dt;
          if (it.y > H + 30) { g.items.splice(i, 1); continue; }

          if (Math.hypot(it.x - g.catX, it.y - catY) < it.r + 25) {
            g.items.splice(i, 1);
            if (it.kind === "bad") {
              g.lives -= 1;
              g.combo = 0;
              g.catHurt = 0.7;
              sfx.hit();
              g.popups.push({ x: it.x, y: catY - 28, text: it.label, color: "#e11d48", life: 0.75 });
              if (g.lives <= 0) showOver();
            } else if (it.kind === "tint") {
              g.score += 500;
              g.catHop = 1;
              g.catHappy = 1.0;
              sfx.bomb();
              burstConfetti(it.x, catY - 12, 18);
              g.popups.push({ x: it.x, y: catY - 30, text: "Tint* CLEAR +500!", color: "#0284c7", life: 1.0 });
              g.items.forEach((other) => {
                if (other.kind === "bad") Object.assign(other, { kind: "good", ...GOOD_POOL[3], r: 18 });
              });
            } else if (it.kind === "fever") {
              g.fever = 5.5;
              feverEl.style.display = "inline-flex";
              g.catHop = 1;
              g.catHappy = 1.2;
              sfx.fever();
              sfx.startBgm("fever");
              burstConfetti(it.x, catY - 10, 20);
              g.popups.push({ x: it.x, y: catY - 30, text: "LEAN PROOF FEVER!", color: "#6b66d4", life: 1.0 });
            } else {
              g.combo += 1;
              g.maxCombo = Math.max(g.maxCombo, g.combo);
              const mult = Math.min(5, 1 + Math.floor(g.combo / 4)) * (g.fever > 0 ? 2 : 1);
              const gained = it.pts * mult;
              g.score += gained;
              g.catHop = 0.92;
              g.catHappy = 0.45;
              sfx.catch(g.combo);
              if (g.combo % 10 === 0) burstConfetti(it.x, catY - 12, 14);
              g.popups.push({ x: it.x, y: catY - 26, text: `+${gained}`, color: "#4f49be", life: 0.65 });
            }
          }
        }

        for (let i = g.popups.length - 1; i >= 0; i--) {
          const p = g.popups[i];
          p.y -= 38 * dt;
          p.life -= dt;
          if (p.life <= 0) g.popups.splice(i, 1);
        }
        for (let i = g.confetti.length - 1; i >= 0; i--) {
          const c = g.confetti[i];
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.vy += 220 * dt;
          c.life -= dt;
          if (c.life <= 0) g.confetti.splice(i, 1);
        }
        for (let i = g.paws.length - 1; i >= 0; i--) {
          g.paws[i].life -= dt;
          if (g.paws[i].life <= 0) g.paws.splice(i, 1);
        }

        scoreEl.textContent = String(Math.floor(g.score));
        comboEl.textContent = `x${Math.min(5, 1 + Math.floor(g.combo / 4))}`;
        lifeEl.textContent = "♥".repeat(Math.max(0, g.lives)) || "—";
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      if (g.fever > 0) {
        bg.addColorStop(0, "#d8f0ff");
        bg.addColorStop(0.55, "#f3e8ff");
        bg.addColorStop(1, "#ecfdf5");
      } else {
        bg.addColorStop(0, "#cfe9fb");
        bg.addColorStop(0.68, "#f3faff");
        bg.addColorStop(1, "#ffffff");
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      for (const c of g.clouds) drawCloud(c.x, c.y, c.s);

      ctx.strokeStyle = "#dceaf2";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, H - 22); ctx.lineTo(W, H - 22);
      ctx.stroke();

      for (const pw of g.paws) {
        ctx.globalAlpha = pw.life * 0.45;
        ctx.font = "11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("🐾", pw.x, pw.y);
      }
      ctx.globalAlpha = 1;

      for (const it of g.items) {
        ctx.save();
        ctx.translate(it.x, it.y);
        if (it.kind === "bad") {
          ctx.fillStyle = it.label === "68GiB" ? "#1e293b" : "#fff1f2";
          ctx.strokeStyle = it.label === "68GiB" ? "#ef4444" : "#f43f5e";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-it.r, -13, it.r * 2, 26, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = it.label === "68GiB" ? "#fca5a5" : "#e11d48";
          ctx.font = "bold 11px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(it.label, 0, 4);
        } else if (it.kind === "tint") {
          ctx.fillStyle = "#e0f2fe";
          ctx.strokeStyle = "#0284c7";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, it.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#0369a1";
          ctx.font = "bold 10.5px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText("Tint*", 0, 4);
        } else if (it.kind === "fever") {
          ctx.fillStyle = "#fef9c3";
          ctx.strokeStyle = "#6b66d4";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, it.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#4f49be";
          ctx.font = "bold 10px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText("★Lean", 0, 4);
        } else {
          ctx.fillStyle = it.bg;
          ctx.strokeStyle = it.stroke;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, it.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = it.txt;
          ctx.font = "bold 12px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(it.label, 0, 4);
        }
        ctx.restore();
      }

      drawCat(g.catX, H - 48, g.catHop, g.catHappy, g.catHurt, g.catVx);

      for (const c of g.confetti) {
        ctx.globalAlpha = Math.max(0, c.life);
        ctx.fillStyle = c.color;
        ctx.fillRect(c.x - 2.5, c.y - 2.5, 5, 5);
      }
      for (const p of g.popups) {
        ctx.globalAlpha = Math.max(0, p.life / 0.75);
        ctx.fillStyle = p.color;
        ctx.font = "bold 12px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText(p.text, p.x, p.y);
      }
      ctx.globalAlpha = 1;
    }

    rafId = requestAnimationFrame(loop);

    activeCleanup = () => {
      sfx.stopBgm(true);
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }

  /* ========================================================================
     GAME 3: DOODLE -> CERUNE
     ======================================================================== */
  function launchDoodleCompiler() {
    unlockSecret("game_doodle");
    const W = 560;
    const H = 275;

    const root = mountModal(
      "doodle",
      "DOODLE → CERUNE // 星座お絵かきコンパイラ",
      "滑らかなベジェ線でらくがき → Source / SSA / WAT へリアルタイム変換し、01 Night の夜空に星座を浮かべられます！",
      `
        <div class="ee-doodle-wrap">
          <div class="ee-doodle-tools">
            <div class="ee-swatches">
              <button type="button" class="ee-swatch is-on" data-color="#6b66d4" style="background:#6b66d4" title="Lavender"></button>
              <button type="button" class="ee-swatch" data-color="#3699bc" style="background:#3699bc" title="Cerune Sky"></button>
              <button type="button" class="ee-swatch" data-color="#10b981" style="background:#10b981" title="SSA Mint"></button>
              <button type="button" class="ee-swatch" data-color="#ec4899" style="background:#ec4899" title="Sakura"></button>
              <button type="button" class="ee-swatch" data-color="#f59e0b" style="background:#f59e0b" title="Star Gold"></button>
              <button type="button" class="ee-swatch" data-color="#1f3244" style="background:#1f3244" title="Ink"></button>
            </div>
            <div class="ee-doodle-btns">
              <button type="button" class="ee-arcade-btn is-active-tool" data-size="2.5">S</button>
              <button type="button" class="ee-arcade-btn" data-size="4.8">M</button>
              <button type="button" class="ee-arcade-btn" data-size="8.5">L</button>
              <button type="button" class="ee-arcade-btn" id="dd-glow">✦Glow</button>
              <button type="button" class="ee-arcade-btn" id="dd-undo">戻す</button>
              <button type="button" class="ee-arcade-btn" id="dd-clear">全消し</button>
              <button type="button" class="ee-arcade-btn" id="dd-png">PNG</button>
              <button type="button" class="ee-launch-btn ee-launch-btn--sm" id="dd-deploy">✦ 夜空へデプロイ</button>
            </div>
          </div>

          <canvas id="dd-canvas" class="ee-doodle-canvas" width="${W}" height="${H}"></canvas>

          <div class="ee-doodle-out">
            <div class="ee-doodle-tabs">
              <button type="button" class="ee-doodle-tab is-on" data-tab="source">Cerune Source</button>
              <button type="button" class="ee-doodle-tab" data-tab="ssa">SSA IR</button>
              <button type="button" class="ee-doodle-tab" data-tab="wat">WAT (Wasm)</button>
            </div>
            <pre class="ee-doodle-code" id="dd-code">// キャンバスに描くと自動で Cerune コードへ変換されます</pre>
          </div>
        </div>
      `
    );

    const canvas = root.querySelector("#dd-canvas");
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = "100%";
    canvas.style.maxWidth = `${W}px`;
    canvas.style.height = "auto";
    ctx.scale(dpr, dpr);

    const codeEl = root.querySelector("#dd-code");
    let color = "#6b66d4";
    let brushSize = 2.8;
    let glowMode = false;
    let outTab = "source";
    let drawing = false;
    let strokes = [];
    let current = null;

    function redraw() {
      ctx.fillStyle = glowMode ? "#0d1830" : "#fbfdff";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = glowMode ? "rgba(142, 224, 252, 0.16)" : "rgba(107, 102, 212, 0.14)";
      for (let gx = 20; gx < W; gx += 24) {
        for (let gy = 20; gy < H; gy += 24) {
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const s of strokes) {
        if (s.pts.length < 2) continue;
        ctx.save();
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size;
        if (s.glow) {
          ctx.shadowColor = s.color;
          ctx.shadowBlur = 12;
        }
        ctx.beginPath();
        ctx.moveTo(s.pts[0][0], s.pts[0][1]);
        for (let i = 1; i < s.pts.length - 1; i++) {
          const mx = (s.pts[i][0] + s.pts[i + 1][0]) / 2;
          const my = (s.pts[i][1] + s.pts[i + 1][1]) / 2;
          ctx.quadraticCurveTo(s.pts[i][0], s.pts[i][1], mx, my);
        }
        const lastPt = s.pts[s.pts.length - 1];
        ctx.lineTo(lastPt[0], lastPt[1]);
        ctx.stroke();
        ctx.restore();
      }
    }

    function updateCeruneCode() {
      const totalPts = strokes.reduce((acc, s) => acc + s.pts.length, 0);
      if (strokes.length === 0) {
        codeEl.textContent = "// キャンバスに描くと自動で Cerune コードへ変換されます";
        return;
      }
      const recent = strokes.slice(-2);
      if (outTab === "ssa") {
        const lines = recent.map((s, idx) =>
          `  %v${idx} = path.bezier "${s.color}", len=${s.pts.length}, width=${s.size.toFixed(1)}`
        );
        codeEl.textContent = [
          `bb0:  ; ${strokes.length} strokes, ${totalPts} vertices`,
          ...lines,
          `  %sky = fuse @constellation, %v0..%v${recent.length - 1}`,
          `  ret %sky`
        ].join("\n");
      } else if (outTab === "wat") {
        const s = strokes[strokes.length - 1];
        const p0 = s.pts[0];
        const p1 = s.pts[s.pts.length - 1];
        codeEl.textContent = [
          `(func $doodle (export "night_constellation")`,
          `  (call $stroke (f32.const ${p0[0].toFixed(1)}) (f32.const ${p0[1].toFixed(1)}) (f32.const ${p1[0].toFixed(1)}) (f32.const ${p1[1].toFixed(1)}))`,
          `  ;; ${strokes.length} paths · ${totalPts} pts compiled to wasm)`
        ].join("\n");
      } else {
        const lines = recent.map((s, idx) => {
          const sampled = s.pts.filter((_, i) => i % 5 === 0 || i === s.pts.length - 1).slice(0, 4);
          const coords = sampled.map(([x, y]) => `(${Math.round(x)},${Math.round(y)})`).join(", ");
          return `  stroke("${s.color}", [${coords}${s.pts.length > 15 ? ", .." : ""}]); // #${strokes.length - recent.length + idx + 1}`;
        });
        codeEl.textContent = [
          `fn doodle() -> Constellation {  // ${strokes.length} strokes, ${totalPts} pts`,
          ...lines,
          `  emit @night_sky;`,
          `}`
        ].join("\n");
      }
    }

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      return [
        ((e.clientX - rect.left) / rect.width) * W,
        ((e.clientY - rect.top) / rect.height) * H
      ];
    }

    canvas.addEventListener("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      drawing = true;
      current = { color, size: brushSize, glow: glowMode, pts: [getPos(e)] };
      strokes.push(current);
      redraw();
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!drawing || !current) return;
      const pt = getPos(e);
      const prev = current.pts[current.pts.length - 1];
      if (Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) >= 3.5) {
        current.pts.push(pt);
        redraw();
      }
    });

    const endStroke = () => {
      if (!drawing) return;
      drawing = false;
      current = null;
      sfx.catch(Math.min(8, strokes.length));
      updateCeruneCode();
    };
    canvas.addEventListener("pointerup", endStroke);
    canvas.addEventListener("pointercancel", endStroke);

    root.querySelectorAll("[data-color]").forEach((btn) => {
      btn.addEventListener("click", () => {
        color = btn.getAttribute("data-color");
        root.querySelectorAll("[data-color]").forEach((b) => b.classList.toggle("is-on", b === btn));
      });
    });

    root.querySelectorAll("[data-size]").forEach((btn) => {
      btn.addEventListener("click", () => {
        brushSize = Number(btn.getAttribute("data-size"));
        root.querySelectorAll("[data-size]").forEach((b) => b.classList.toggle("is-active-tool", b === btn));
      });
    });

    root.querySelector("#dd-glow")?.addEventListener("click", (e) => {
      glowMode = !glowMode;
      e.currentTarget.classList.toggle("is-active-tool", glowMode);
      redraw();
    });

    root.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        outTab = btn.getAttribute("data-tab");
        root.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("is-on", b === btn));
        updateCeruneCode();
      });
    });

    root.querySelector("#dd-undo")?.addEventListener("click", () => {
      strokes.pop(); redraw(); updateCeruneCode();
    });

    root.querySelector("#dd-clear")?.addEventListener("click", () => {
      strokes = []; redraw(); updateCeruneCode();
    });

    root.querySelector("#dd-png")?.addEventListener("click", () => {
      const a = document.createElement("a");
      a.download = "hokutaka-doodle.png";
      a.href = canvas.toDataURL("image/png");
      a.click();
      hooks.showToast("doodle.png を保存しました！");
    });

    root.querySelector("#dd-deploy")?.addEventListener("click", () => {
      if (strokes.length === 0) {
        hooks.showToast("まずは何か線を1本描いてみて！");
        return;
      }
      const normalized = strokes.map((s) => {
        const stars = s.pts.filter((_, i) => i === 0 || i === s.pts.length - 1 || i % 9 === 0)
          .map(([x, y]) => [Number((x / W * 560).toFixed(1)), Number((y / H * 275).toFixed(1))]);
        return {
          color: s.color === "#1f3244" ? "#8ee0fc" : s.color,
          d: s.pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${(x / W * 560).toFixed(1)},${(y / H * 275).toFixed(1)}`).join(" "),
          stars
        };
      });
      sfx.clear();
      hooks.onDeployConstellation(normalized);
      closeModal();
      hooks.goToScene(0);
      hooks.showToast("✦ 描いたらくがきを 01 Night の夜空に星座としてデプロイしました！", 3400);
    });

    const onKey = (e) => { if (e.key === "Escape") closeModal(); };
    window.addEventListener("keydown", onKey);
    activeCleanup = () => window.removeEventListener("keydown", onKey);

    redraw();
  }

  renderFoundPill();

  return {
    unlockSecret,
    resetSecrets,
    openSecretRoom,
    launchDanmaku,
    launchCatGame,
    launchDoodleCompiler,
    launchCreditsFireworks,
    closeModal,
    isOpen: () => activeModalId !== null,
    getFoundCount: () => found.size
  };
}
