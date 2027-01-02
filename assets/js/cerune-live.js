/* ==========================================================================
   Live In-Browser Cerune 0.13.0 Compiler Runtime (WebAssembly)
   - Lazily loads `assets/cerune/compiler/cerune_web_compiler_bg.wasm`
     after initial paint so frame-1 rendering stays instant.
   - Performs genuine real-time `format_source`, `emit_target` across all 11
     routes (hir, mir, ssa, wat, llvm, qbe, c, vm, lir, asm, obj/sashimi),
     and multi-path `execute` (hir, mir, ssa, vm) right inside the browser.
   ========================================================================== */

const WAVE_HELPER = "fn wave(x: f64) -> f64 { return x - x * x * x * 0.1666667; }";
export const DEFAULT_TWINKLE = [
  "pub fn twinkle(t: f64, ph: f64) -> f64 {",
  "    let s: infer = wave(t + ph);",
  "    return 0.58 + 0.42 * s;",
  "}"
].join("\n");

export const DEMO_SOURCE = `${WAVE_HELPER}\n${DEFAULT_TWINKLE}`;

let activeTwinkle = DEFAULT_TWINKLE;
let activeSource = DEMO_SOURCE;

export function getEditableSource() {
  return activeTwinkle;
}

export function isCustomSource() {
  return activeTwinkle.trim() !== DEFAULT_TWINKLE.trim();
}

export const PROFILES = [
  { id: "let_infer", name: "let + infer" },
  { id: "let_only",  name: "let" },
  { id: "minimal",   name: "minimal" },
  { id: "indent",    name: "indent" }
];

export const TARGET_META = {
  wat:     { label: "wat",         color: 0x7ef2be, css: "#7ef2be" },
  asm:     { label: "x86-64",      color: 0x8ee0fc, css: "#8ee0fc" },
  llvm:    { label: "llvm ir",     color: 0xb9b2ff, css: "#b9b2ff" },
  qbe:     { label: "qbe il",      color: 0x9de4fd, css: "#9de4fd" },
  c:       { label: "c99",         color: 0x8ee0fc, css: "#93d5fb" },
  vm:      { label: "vm",          color: 0xb2aaff, css: "#c4bfff" },
  lir:     { label: "lir",         color: 0xf4b6d4, css: "#f4b6d4" },
  obj:     { label: "sashimi elf", color: 0xf9a8d4, css: "#f9a8d4" },
  hir:     { label: "hir",         color: 0x7ef2be, css: "#7ef2be" },
  mir:     { label: "mir",         color: 0xb2aaff, css: "#cbc7f2" },
  ssa:     { label: "ssa",         color: 0x6ee7b7, css: "#7ef2be" }
};

// Instant fallback lines used only during the brief window before the Wasm
// compiler finishes loading in the background.
const FALLBACK_LINES = {
  mir: [
    "bb0:",
    "  i2 %4 = binary.Add %2, %3  ; hir=#12",
    "  i3 %5 = call @wave(%4)     ; hir=#11",
    "  i8 %10 = binary.Multiply %8, %9",
    "  i10 return %11             ; f64"
  ],
  ssa: [
    "bb0(v0, v1):",
    "  v4 = binary.Add v2, v3     ; hir=#12",
    "  v5 = call @wave(v4)        ; hir=#11",
    "  v11 = binary.Add v7, v10   ; ssa-sccp"
  ],
  wat: [
    "(func $twinkle (param $t f64) (result f64)",
    "  local.get $t · local.get $ph · f64.add",
    "  call $wave · f64.const 0.58 · f64.mul",
    "  f64.add · return)"
  ],
  asm: [
    "cerune_fn_module_1_twinkle_1:",
    "  addsd %xmm1, %xmm0         ; t + ph",
    "  callq cerune_fn_module_1_wave_0",
    "  mulsd .Lcerune_f64(%rip), %xmm0"
  ],
  llvm: [
    "define double @module_1_twinkle(double, double) {",
    "  %tmp2 = fadd double %tmp0, %tmp1",
    "  %tmp3 = call double @wave(double %tmp2)",
    "  ret double %tmp6 }"
  ],
  qbe: [
    "function d $module_1_twinkle_1(d %arg0, d %arg1) {",
    "  %tmp2 =d add %tmp0, %tmp1",
    "  %tmp3 =d call $wave_0(d %tmp2)",
    "  %tmp6 =d add d_0.58, %tmp5 · ret %tmp6 }"
  ],
  c: [
    "double cerune_fn_twinkle(double t, double ph) {",
    "  double s = cerune_fn_wave(t + ph);",
    "  return 0.58 + 0.42 * s;",
    "}"
  ],
  vm: [
    ".function 1 module_1_twinkle(t, ph) -> f64",
    "  0002 add.f64 · 0003 call 0 1 ; wave",
    "  0005 push.f64 0.58 · push.f64 0.42",
    "  0008 mul.f64 · add.f64 · return.value"
  ],
  lir: [
    "function 1 \"module_1_twinkle\" frame=96 {",
    "  i4: LoadF64FromStack(-8)   ; node=13",
    "  i6: LoadF64FromStack(-16)  ; node=14",
    "  call @wave -> ReturnF64"
  ],
  obj: [
    "; sashimi elf64-x86-64 (1816 bytes)",
    "elf.hdr  7f 45 4c 46 02 01 01 00",
    ".text    55 48 89 e5 48 81 ec 50 00"
  ],
  hir: [
    "fn %module_1_twinkle@1(%t: f64, %ph: f64) -> f64",
    "  #10 %s = call %wave@0(add.f64(%t, %ph))",
    "  #15 return add.f64(0.58, mul.f64(0.42, %s))"
  ]
};

let compilerMod = null;
let loadPromise = null;
const rawCache = new Map();

export function isCompilerReady() {
  return Boolean(compilerMod);
}

export function loadCeruneCompiler() {
  if (compilerMod) return Promise.resolve(compilerMod);
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const mod = await import("../cerune/compiler/cerune_web_compiler.js");
    await mod.default({ module_or_path: "./assets/cerune/compiler/cerune_web_compiler_bg.wasm" });
    compilerMod = mod;
    return mod;
  })().catch((err) => {
    loadPromise = null;
    throw err;
  });

  return loadPromise;
}

function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function clip(line, max = 48) {
  return line.length <= max ? line : `${line.slice(0, max - 1)}…`;
}

function cleanMirLine(t) {
  return t
    .replace(/^mir-i\d+\s+/, "")
    .replace(/ownership=Owned\s*/g, "")
    .replace(/source=\d+\s+bytes=\d+\.\.\d+/g, "")
    .replace(/call @0\s*\(/g, "call @wave(")
    .replace(/\s+;\s*/g, "  ; ")
    .replace(/\s+$/, "");
}

function extractTwinkleSource(formatted) {
  const lines = formatted.split(/\r?\n/);
  const idx = lines.findIndex((l) => l.includes("pub fn twinkle"));
  if (idx < 0) return formatted.trim();
  return lines.slice(idx).join("\n").trim();
}

function distillLiveOutput(target, raw) {
  const lines = raw.split(/\r?\n/);

  if (target === "mir") {
    const fnIdx = lines.findIndex((l) => l.includes('"module_1_twinkle"'));
    const bbIdx = lines.findIndex((l, i) => i > fnIdx && l.trim().startsWith("bb0:"));
    if (bbIdx >= 0) {
      const picked = ["bb0:"];
      for (const ln of lines.slice(bbIdx + 1, bbIdx + 16)) {
        const t = ln.trim();
        if (t.startsWith("i2 ") || t.startsWith("i3 ") || t.startsWith("i8 ") || t.startsWith("i10 ")) {
          picked.push("  " + clip(cleanMirLine(t), 46));
        }
      }
      if (picked.length >= 3) return picked;
    }
  }

  if (target === "ssa") {
    const bbIdx = lines.findIndex((l) => l.trim().startsWith("bb0(v0, v1)"));
    if (bbIdx >= 0) {
      const picked = ["bb0(v0, v1):"];
      for (const ln of lines.slice(bbIdx + 1, bbIdx + 16)) {
        const t = ln.trim();
        if (t.startsWith("mir-i2 ") || t.startsWith("mir-i3 ") || t.startsWith("mir-i9 ") || t.startsWith("mir-i10 ")) {
          picked.push("  " + clip(cleanMirLine(t), 46));
        }
      }
      if (picked.length >= 3) return picked;
    }
  }

  if (target === "wat") {
    const idx = lines.findIndex((l) => l.includes("$cerune_fn_module_1_twinkle"));
    if (idx >= 0) {
      const core = lines
        .slice(idx + 1, idx + 20)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith(";;") && !l.startsWith("(local") && l !== ")" && !l.startsWith("i32.const"))
        .map((l) => l.replace(/\$cerune_fn_module_1_wave_\d+/, "$wave").replace(/\$cerune_/g, "$"));
      if (core.length >= 10) {
        return [
          "(func $twinkle (param $t f64) (result f64)",
          "  " + core.slice(0, 3).join(" · "),
          "  " + core.slice(3, 5).join(" · "),
          "  " + core.slice(8, 11).join(" · ") + ")",
          "00 61 73 6d 01 00 00 00  ; sky.wasm"
        ];
      }
    }
  }

  if (target === "asm") {
    const idx = lines.findIndex((l) => l.startsWith("cerune_fn_module_1_twinkle"));
    if (idx >= 0) {
      const picked = ["cerune_fn_twinkle:"];
      const wanted = [/^addsd\b/, /^callq\b/, /^mulsd\b/, /^retq?\b/];
      let w = 0;
      for (const ln of lines.slice(idx + 1, idx + 52)) {
        const t = ln.trim();
        if (w < wanted.length && wanted[w].test(t)) {
          picked.push("  " + t.replace(/cerune_fn_module_1_wave_\d+/, "wave"));
          w += 1;
        }
      }
      if (picked.length >= 3) return picked;
    }
  }

  if (target === "llvm") {
    const idx = lines.findIndex((l) => l.startsWith("define double @cerune.fn.module_1_twinkle"));
    if (idx >= 0) {
      const picked = ["define double @twinkle(double, double) {"];
      const wanted = [/fadd double/, /call double/, /fmul double/, /^ret double/];
      let w = 0;
      for (const ln of lines.slice(idx + 1, idx + 22)) {
        const t = ln.trim();
        if (w < wanted.length && wanted[w].test(t)) {
          picked.push("  " + clip(t.replace(/@cerune\.fn\.module_1_wave\.\d+/, "@wave"), 46));
          w += 1;
        }
      }
      if (picked.length >= 3) return picked;
    }
  }

  if (target === "qbe") {
    const idx = lines.findIndex((l) => l.startsWith("function d $cerune_fn_module_1_twinkle"));
    if (idx >= 0) {
      const picked = ["function d $twinkle(d %arg0, d %arg1) {"];
      const wanted = [/=d add\b/, /=d call\b/, /=d mul\b/, /^ret\b/];
      let w = 0;
      for (const ln of lines.slice(idx + 1, idx + 22)) {
        const t = ln.trim();
        if (w < wanted.length && wanted[w].test(t)) {
          picked.push("  " + clip(t.replace(/\$cerune_fn_module_1_wave_\d+/, "$wave"), 46));
          w += 1;
        }
      }
      if (picked.length >= 3) return picked;
    }
  }

  if (target === "c") {
    const idx = lines.findIndex((l) => l.includes("cerune_fn_module_1_twinkle") && l.includes("{"));
    if (idx >= 0) {
      return lines.slice(idx, idx + 4).map((l) =>
        clip(
          l
            .replace(/^    /, "  ")
            .replace(/cerune_fn_module_1_twinkle_\d+/, "twinkle")
            .replace(/cerune_fn_module_1_wave_\d+/, "wave")
            .replace(/cerune_binding_\d+_/g, ""),
          48
        )
      );
    }
  }

  if (target === "vm") {
    const idx = lines.findIndex((l) => l.includes(".function") && l.includes("module_1_twinkle"));
    if (idx >= 0) {
      const ops = lines
        .slice(idx + 1, idx + 18)
        .map((l) => l.trim().replace(/\s+/g, " ").replace("module_1_", ""))
        .filter((l) => /^\d{4}/.test(l));
      if (ops.length >= 11) {
        return [
          ".function twinkle(t:f64, ph:f64) -> f64",
          "  " + ops[2] + " · " + ops[3],
          "  " + ops[5] + " · " + ops[6],
          "  " + ops[8] + " · " + ops[9] + " · return.value"
        ];
      }
    }
  }

  if (target === "hir") {
    const idx = lines.findIndex((l) => l.includes("fn %module_1_twinkle"));
    if (idx >= 0) {
      return lines.slice(idx, idx + 4).map((l) =>
        clip(
          l
            .replace(/module_1_/g, "")
            .replace(/@\d+/g, "")
            .replace(/:f64/g, "")
            .replace(/(\d+\.\d+)f64/g, "$1")
            .replace(/#\d+\s+(?=(?:call|add\.f64|mul\.f64|0\.|%))/g, ""),
          48
        )
      );
    }
  }

  if (target === "lir") {
    const idx = lines.findIndex((l) => l.includes('"module_1_twinkle"'));
    if (idx >= 0) {
      const picked = [lines[idx].trim().replace("module_1_", "")];
      const wanted = [/LoadF64FromStack\(-8\)/, /F64Binary\(Add\)/, /LoadF64Constant\(1\)/, /F64Binary\(Multiply\)/];
      let w = 0;
      for (const ln of lines.slice(idx + 1, idx + 90)) {
        const t = ln.trim();
        if (w < wanted.length && wanted[w].test(t)) {
          picked.push("  " + clip(t, 46));
          w += 1;
        }
      }
      if (picked.length >= 3) return picked;
    }
  }

  if (target === "obj") {
    return lines.slice(0, 3).map((ln) => {
      const t = ln.trim();
      const m = t.match(/^(elf\.hdr|\.text)\s+(.+)$/);
      if (m) {
        const bytes = m[2].trim().split(/\s+/).slice(0, 12).join(" ");
        return `${m[1].padEnd(8, " ")} ${bytes}`;
      }
      return t;
    });
  }

  return FALLBACK_LINES[target] || lines.slice(0, 4).map((l) => clip(l, 48));
}

function tokenizeHighlight(raw, re, classify) {
  let out = "";
  let last = 0;
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(raw)) !== null) {
    if (m.index > last) out += esc(raw.slice(last, m.index));
    const tok = m[0];
    const cls = classify(tok);
    out += cls ? `<span class="${cls}">${esc(tok)}</span>` : esc(tok);
    last = m.index + tok.length;
  }
  if (last < raw.length) out += esc(raw.slice(last));
  return out;
}

const EMIT_IR_RE = /;.*$|"[^"]*"|\b(?:define|function|double|return|ret|retq|call|callq|addsd|mulsd|fadd|fmul|f64\.add|f64\.mul|f64\.const|local\.get|local\.set|binary\.Add|binary\.Multiply|add\.f64|mul\.f64|push\.f64|return\.value|func|param|result|export|fn|LoadF64FromStack|LoadF64Constant|F64Binary)\b|(?:%\w+|\$\w+|@\w+|\bv\d+\b)|\b(?:0x[0-9a-fA-F]+|\d+\.\d+|d_\d+\.\d+)\b/g;
const EMIT_C_RE = /\/\/.*$|"[^"]*"|\b(?:double|int|void|return)\b|\b(?:0x[0-9a-fA-F]+|\d+\.\d+)\b/g;

export function highlightEmittedLine(line, target) {
  const trimmed = line.trim();
  if (target === "obj") {
    if (trimmed.startsWith(";")) return `<span class="dim">${esc(line)}</span>`;
    const m = line.match(/^(\s*)(elf\.hdr|\.text)(\s+)([0-9a-f]{2}(?:\s+[0-9a-f]{2})*)(.*)$/);
    if (m) {
      return `${esc(m[1])}<span class="kw">${esc(m[2])}</span>${esc(m[3])}<span class="num">${esc(m[4])}</span>${esc(m[5])}`;
    }
  }
  if (/^00 61 73 6d/.test(trimmed)) {
    const semi = line.indexOf(";");
    if (semi >= 0) {
      return `${esc(line.slice(0, semi))}<span class="dim">${esc(line.slice(semi))}</span>`;
    }
    return esc(line);
  }
  if (target === "c") {
    return tokenizeHighlight(line, EMIT_C_RE, (tok) => {
      if (tok.startsWith("//")) return "dim";
      if (tok.startsWith('"') || /^(?:0x|\d)/.test(tok)) return "num";
      return "kw";
    });
  }
  return tokenizeHighlight(line, EMIT_IR_RE, (tok) => {
    if (tok.startsWith(";")) return "dim";
    if (tok.startsWith('"')) return "num";
    if (tok.startsWith("%") || tok.startsWith("$") || tok.startsWith("@") || /^v\d+$/.test(tok)) return "reg";
    if (/^(?:0x|\d|d_)/.test(tok)) return "num";
    return "kw";
  });
}

export function formatLiveSource(profileId) {
  if (compilerMod) {
    const t0 = performance.now();
    try {
      const formatted = compilerMod.format_source(activeSource, profileId);
      const ms = performance.now() - t0;
      return {
        live: true,
        ms,
        code: extractTwinkleSource(formatted)
      };
    } catch {
      // fall through
    }
  }
  if (isCustomSource()) {
    return { live: false, ms: null, code: activeTwinkle };
  }
  // Instant pre-load fallback matching exact Cerune 0.13 fmt output
  const map = {
    let_infer: "pub fn twinkle(t: f64, ph: f64) -> f64 {\n    let s: infer = wave(t + ph);\n    return 0.58 + 0.42 * s;\n}",
    let_only:  "pub fn twinkle(t: f64, ph: f64) -> f64 {\n    let s: = wave(t + ph);\n    return 0.58 + 0.42 * s;\n}",
    minimal:   "pub fn twinkle(t: f64, ph: f64) -> f64 {\n    s: = wave(t + ph);\n    return 0.58 + 0.42 * s;\n}",
    indent:    "pub fn twinkle(t: f64, ph: f64) -> f64:\n    s: = wave(t + ph);\n    return 0.58 + 0.42 * s;"
  };
  return { live: false, ms: null, code: map[profileId] || map.let_infer };
}

export function compileLiveTarget(target) {
  const key = target === "native" ? "asm" : target === "sashimi" ? "obj" : target;
  const meta = TARGET_META[key] || TARGET_META.wat;

  if (compilerMod) {
    const t0 = performance.now();
    try {
      const raw = compilerMod.emit_target(activeSource, key);
      const ms = performance.now() - t0;
      rawCache.set(key, raw);
      const lines = distillLiveOutput(key, raw);
      return {
        live: true,
        target: key,
        meta,
        ms,
        bytes: raw.length,
        raw,
        lines
      };
    } catch {
      // fall through
    }
  }

  return {
    live: false,
    target: key,
    meta,
    ms: null,
    bytes: null,
    raw: null,
    lines: FALLBACK_LINES[key] || FALLBACK_LINES.wat
  };
}

export function applyCustomSource(twinkleCode) {
  const trimmed = String(twinkleCode || "").trim();
  if (!trimmed) return { ok: false, error: "empty source" };
  const candidate = trimmed.includes("fn wave(") ? trimmed : `${WAVE_HELPER}\n${trimmed}`;
  if (!compilerMod) {
    return { ok: false, error: "compiler loading..." };
  }
  const t0 = performance.now();
  try {
    // 1. Real Cerune compile check (WAT emit)
    const rawWat = compilerMod.emit_target(candidate, "wat");
    // 2. Real Cerune VM probe to measure actual twinkle(t, ph) curve for live night-sky sync
    const probe = [
      candidate,
      "print(twinkle(0.0, 0.0));",
      "print(twinkle(1.57, 0.0));",
      "print(twinkle(-1.57, 0.0));",
      "print(twinkle(0.4, 0.0));"
    ].join("\n");
    const out = compilerMod.execute(probe, "vm");
    const nums = out.trim().split(/\s+/).map(Number);
    const ms = performance.now() - t0;

    let base = 0.58;
    let amp = 0.42;
    let speed = 1.0;
    if (nums.length >= 4 && nums.every(Number.isFinite)) {
      const [v0, vHi, vLo, v04] = nums;
      base = Math.max(0.08, Math.min(1.35, v0));
      amp = Math.max(-1.1, Math.min(1.1, (vHi - vLo) / (2 * 0.925)));
      if (Math.abs(amp) > 0.04) {
        const slope = (v04 - v0) / (amp * 0.3893);
        if (Number.isFinite(slope) && Math.abs(slope) > 0.1) {
          speed = Math.max(0.35, Math.min(3.5, Math.abs(slope)));
        }
      }
    }

    activeTwinkle = trimmed;
    activeSource = candidate;
    rawCache.clear();
    rawCache.set("wat", rawWat);
    return { ok: true, ms, base, amp, speed };
  } catch (err) {
    const msg = String(err).replace(/^Error:\s*/i, "").split(/\r?\n/)[0].slice(0, 88);
    return { ok: false, error: msg || "compile error" };
  }
}

export function resetCustomSource() {
  activeTwinkle = DEFAULT_TWINKLE;
  activeSource = DEMO_SOURCE;
  rawCache.clear();
  return { base: 0.58, amp: 0.42, speed: 1.0 };
}

export function executeLive(source, path = "vm") {
  if (!compilerMod) return null;
  return compilerMod.execute(source, path);
}

export function getRawEmit(target) {
  const key = target === "native" ? "asm" : target === "sashimi" ? "obj" : target;
  if (rawCache.has(key)) return rawCache.get(key);
  if (!compilerMod) return null;
  const raw = compilerMod.emit_target(activeSource, key);
  rawCache.set(key, raw);
  return raw;
}

export function emitCustomRaw(source, target) {
  const key = target === "native" ? "asm" : target === "sashimi" ? "obj" : target;
  if (!compilerMod) return null;
  try {
    return compilerMod.emit_target(source, key);
  } catch (err) {
    const msg = String(err || "");
    if (msg.includes("requires an explicit --target") && /\bprint\s*\(/.test(source)) {
      const stripped = source
        .split(/\r?\n/)
        .filter((ln) => !/^\s*print\s*\(.*\)\s*;?\s*$/.test(ln))
        .join("\n")
        .trim();
      if (stripped && stripped !== source.trim()) {
        try {
          const out = compilerMod.emit_target(stripped, key);
          return `// [cerune-web] emitted pure functions for ${key} (top-level print requires native --target)\n${out}`;
        } catch (_) {
          // fall through to original diagnostic
        }
      }
    }
    throw err;
  }
}
