const HISTORY_KEY = "calc_clean_history_v1";
const THEME_KEY = "calc_clean_theme_v1";
const MODE_KEY = "calc_clean_mode_v1";

const historyListEl = document.getElementById("history-list");
const calcExprEl = document.getElementById("calc-expr");
const calcValEl = document.getElementById("calc-val");
const modeBadgeEl = document.getElementById("mode-badge");
const angleBadgeEl = document.getElementById("angle-badge");
const bitGridEl = document.getElementById("bit-grid");
const themeToggleBtn = document.getElementById("theme-toggle");

// --- Drawer & Tab ---
const navDrawer = document.getElementById("nav-drawer");
const drawerBackdrop = document.getElementById("drawer-backdrop");
const openDrawer = () => { navDrawer.classList.add("is-open"); drawerBackdrop.hidden = false; };
const closeDrawer = () => { navDrawer.classList.remove("is-open"); drawerBackdrop.hidden = true; };

document.getElementById("menu-btn").addEventListener("click", openDrawer);
document.getElementById("drawer-close").addEventListener("click", closeDrawer);
drawerBackdrop.addEventListener("click", closeDrawer);

function switchTab(tab) {
  document.querySelectorAll(".nav-pill").forEach((p) => p.classList.toggle("is-active", p.dataset.tab === tab));
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("is-active", panel.id === `panel-${tab}`);
  });
  if (tab === "warna") drawHoneycomb();
  closeDrawer();
}

document.querySelectorAll(".nav-pill").forEach((p) => p.addEventListener("click", () => switchTab(p.dataset.tab)));
document.querySelectorAll("[data-jump-tab]").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.jumpTab)));

// --- 1. TEMA WARNA (MURNI Gelap / Terang, tidak mengubah fungsi!) ---
function applyTheme(theme) {
  const t = theme === "light" ? "light" : "dark";
  document.body.setAttribute("data-theme", t);
  themeToggleBtn.textContent = t === "light" ? "☀️ Terang" : "🌙 Gelap";
  try { localStorage.setItem(THEME_KEY, t); } catch {}
}

themeToggleBtn.addEventListener("click", () => {
  const next = document.body.getAttribute("data-theme") === "dark" ? "light" : "dark";
  applyTheme(next);
});

// --- 2. MODE KALKULATOR (Terpisah: Desimal / Scientific / HEX) ---
function applyMode(mode) {
  const m = ["desimal", "scientific", "hex"].includes(mode) ? mode : "desimal";
  document.body.setAttribute("data-mode", m);
  document.querySelectorAll(".mode-pill").forEach((p) => p.classList.toggle("is-active", p.dataset.mode === m));
  try { localStorage.setItem(MODE_KEY, m); } catch {}

  if (m === "desimal") {
    modeBadgeEl.textContent = "DESIMAL";
    calcExprEl.textContent = decExpr;
    calcValEl.textContent = decLastVal;
  } else if (m === "scientific") {
    modeBadgeEl.textContent = "SCIENTIFIC";
    calcExprEl.textContent = sciExpr;
    calcValEl.textContent = sciLastVal;
  } else {
    modeBadgeEl.textContent = "HEX / 64-BIT";
    calcExprEl.textContent = hexInput ? `HEX ${hexInput}` : "0";
    renderHexBits(hexVal);
  }
}

document.querySelectorAll(".mode-pill").forEach((p) => {
  p.addEventListener("click", () => applyMode(p.dataset.mode));
});

// --- Riwayat ---
function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; }
}
function saveHistory(item) {
  const items = [item, ...loadHistory()].slice(0, 25);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  renderHistory();
}
function renderHistory() {
  const items = loadHistory();
  historyListEl.innerHTML = items.length
    ? items.map((it, i) => `<li class="history-item" data-i="${i}"><div class="history-expr">${it.expr}</div><div class="history-val">${it.val}</div></li>`).join("")
    : '<li class="history-empty">Belum ada riwayat.</li>';
}
historyListEl.addEventListener("click", (e) => {
  const li = e.target.closest(".history-item");
  if (!li) return;
  const item = loadHistory()[Number(li.dataset.i)];
  if (!item) return;
  calcExprEl.textContent = item.expr;
  calcValEl.textContent = item.val;
  switchTab("kalkulator");
});
document.getElementById("clear-history-btn").addEventListener("click", () => {
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
});

// --- Mode 1: DESIMAL (Normal, 4*4 = 16, bisa koma) ---
let decExpr = "";
let decLastVal = "0";

function evalMath(raw) {
  try {
    const cleaned = raw.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
    if (!/^[0-9+\-*/().\s]+$/.test(cleaned)) return "Error";
    const res = Function(`"use strict"; return (${cleaned});`)();
    if (!Number.isFinite(res)) return "Error";
    return Number(res.toPrecision(12)).toString();
  } catch {
    return "Error";
  }
}

document.getElementById("dec-keypad").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const k = btn.dataset.d;

  if (k === "clr") {
    decExpr = ""; decLastVal = "0";
    calcExprEl.textContent = ""; calcValEl.textContent = "0";
  } else if (k === "del") {
    decExpr = decExpr.slice(0, -1);
    calcExprEl.textContent = decExpr;
    calcValEl.textContent = decExpr || "0";
  } else if (k === "neg") {
    if (!decExpr && decLastVal !== "0") {
      decExpr = String(Number(decLastVal) * -1);
    } else {
      decExpr = decExpr.startsWith("-") ? decExpr.slice(1) : `-${decExpr}`;
    }
    calcExprEl.textContent = decExpr;
    calcValEl.textContent = decExpr || "0";
  } else if (k === "=") {
    if (!decExpr) return;
    const out = evalMath(decExpr);
    const label = `${decExpr} =`;
    calcExprEl.textContent = label;
    calcValEl.textContent = out;
    decLastVal = out;
    saveHistory({ expr: label, val: out });
    decExpr = out === "Error" ? "" : out;
  } else {
    decExpr += k;
    calcExprEl.textContent = decExpr;
    calcValEl.textContent = decExpr;
  }
});

// --- Mode 2: SCIENTIFIC ---
let sciExpr = "";
let sciLastVal = "0";
let sciDeg = true;
let sciShift = false;

function evalSci(raw) {
  try {
    let s = raw
      .replace(/π/g, `(${Math.PI})`)
      .replace(/\^/g, "**")
      .replace(/\bmod\b/gi, "%")
      .replace(/(\d+(?:\.\d+)?)%/g, "($1/100)");
    const open = (s.match(/\(/g) || []).length;
    const close = (s.match(/\)/g) || []).length;
    if (open > close) s += ")".repeat(open - close);

    const toRad = (x) => (sciDeg ? (Number(x) * Math.PI) / 180 : Number(x));
    const fromTrig = (x) => (sciDeg ? (Number(x) * 180) / Math.PI : Number(x));

    s = s.replace(/asin\(([^()]+)\)/g, (_, x) => fromTrig(Math.asin(Number(x))));
    s = s.replace(/acos\(([^()]+)\)/g, (_, x) => fromTrig(Math.acos(Number(x))));
    s = s.replace(/atan\(([^()]+)\)/g, (_, x) => fromTrig(Math.atan(Number(x))));
    s = s.replace(/sin\(([^()]+)\)/g, (_, x) => Math.sin(toRad(x)));
    s = s.replace(/cos\(([^()]+)\)/g, (_, x) => Math.cos(toRad(x)));
    s = s.replace(/tan\(([^()]+)\)/g, (_, x) => Math.tan(toRad(x)));
    s = s.replace(/ln\(([^()]+)\)/g, (_, x) => Math.log(Number(x)));
    s = s.replace(/log\(([^()]+)\)/g, (_, x) => Math.log10(Number(x)));

    if (!/^[0-9+\-*/().%\s*eE]+$/.test(s)) return "Error";
    const res = Function(`"use strict"; return (${s});`)();
    return Number.isFinite(res) ? Number(res.toPrecision(12)).toString() : "Error";
  } catch {
    return "Error";
  }
}

document.getElementById("sci-keypad").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const k = btn.dataset.s;

  if (k === "shift") {
    sciShift = !sciShift;
    btn.classList.toggle("is-active", sciShift);
    calcExprEl.textContent = sciShift ? "SHIFT aktif (asin/acos/atan)" : sciExpr;
  } else if (k === "deg") {
    sciDeg = !sciDeg;
    angleBadgeEl.textContent = sciDeg ? "DEG" : "RAD";
  } else if (k === "clr") {
    sciExpr = ""; sciLastVal = "0";
    calcExprEl.textContent = ""; calcValEl.textContent = "0";
  } else if (k === "del") {
    sciExpr = sciExpr.slice(0, -1);
    calcExprEl.textContent = sciExpr;
  } else if (["sin", "cos", "tan"].includes(k)) {
    sciExpr += `${sciShift ? "a" + k : k}(`;
    sciShift = false;
    document.querySelector('[data-s="shift"]')?.classList.remove("is-active");
    calcExprEl.textContent = sciExpr;
  } else if (["ln", "log"].includes(k)) {
    sciExpr += `${k}(`; calcExprEl.textContent = sciExpr;
  } else if (k === "pi") {
    sciExpr += "π"; calcExprEl.textContent = sciExpr;
  } else if (k === "sq") {
    sciExpr = `(${sciExpr || sciLastVal || "0"})^2`; calcExprEl.textContent = sciExpr;
  } else if (k === "pow") {
    sciExpr += (sciExpr ? "" : sciLastVal) + "^"; calcExprEl.textContent = sciExpr;
  } else if (k === "inv") {
    sciExpr = `1/(${sciExpr || sciLastVal || "1"})`; calcExprEl.textContent = sciExpr;
  } else if (k === "mod") {
    sciExpr += " mod "; calcExprEl.textContent = sciExpr;
  } else if (k === "rand") {
    sciExpr += Math.random().toFixed(4); calcExprEl.textContent = sciExpr;
  } else if (k === "neg") {
    sciExpr = sciExpr.startsWith("-") ? sciExpr.slice(1) : `-${sciExpr}`;
    calcExprEl.textContent = sciExpr;
  } else if (k === "=") {
    if (!sciExpr) return;
    const out = evalSci(sciExpr);
    const label = `${sciExpr} =`;
    calcExprEl.textContent = label;
    calcValEl.textContent = out;
    sciLastVal = out;
    saveHistory({ expr: label, val: out });
    sciExpr = out === "Error" ? "" : out;
  } else {
    sciExpr += k; calcExprEl.textContent = sciExpr;
  }
});

// --- Mode 3: HEX (64-bit) ---
const toU64 = (n) => BigInt.asUintN(64, n);
let hexVal = 0n;
let hexInput = "";
let hexOp = null;

function formatHex(n) {
  return toU64(n).toString(16).toUpperCase().padStart(16, "0").replace(/(.{4})/g, "$1 ").trim();
}
function renderHexBits(n) {
  const u = toU64(n);
  calcValEl.textContent = formatHex(u);
  bitGridEl.innerHTML = u.toString(2).padStart(64, "0").slice(-16).split("").map((b) => `<span>${b}</span>`).join("");
}
function applyHexOp(op, a, b) {
  if (op === "+") return toU64(a + b);
  if (op === "-") return toU64(a - b);
  if (op === "*") return toU64(a * b);
  if (op === "and") return toU64(a & b);
  if (op === "or") return toU64(a | b);
  if (op === "xor") return toU64(a ^ b);
  return b;
}

document.getElementById("hex-keypad").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const k = btn.dataset.h;

  if (/^[0-9A-F]$/.test(k)) {
    hexInput = (hexInput + k).slice(-16);
    calcExprEl.textContent = hexOp ? `${toU64(hexVal).toString(16).toUpperCase()} ${hexOp.toUpperCase()} ${hexInput}` : `HEX ${hexInput}`;
    renderHexBits(BigInt("0x" + hexInput));
  } else if (["+", "-", "*", "and", "or", "xor"].includes(k)) {
    const cur = hexInput ? BigInt("0x" + hexInput) : hexVal;
    hexVal = hexOp ? applyHexOp(hexOp, hexVal, cur) : cur;
    hexOp = k; hexInput = "";
    calcExprEl.textContent = `${toU64(hexVal).toString(16).toUpperCase()} ${k.toUpperCase()}`;
    renderHexBits(hexVal);
  } else if (k === "=") {
    const cur = hexInput ? BigInt("0x" + hexInput) : hexVal;
    const prev = toU64(hexVal).toString(16).toUpperCase();
    hexVal = hexOp ? applyHexOp(hexOp, hexVal, cur) : cur;
    const out = formatHex(hexVal);
    calcExprEl.textContent = hexOp ? `${prev} ${hexOp.toUpperCase()} ${toU64(cur).toString(16).toUpperCase()} =` : `${prev} =`;
    renderHexBits(hexVal);
    saveHistory({ expr: calcExprEl.textContent, val: out });
    hexOp = null; hexInput = "";
  } else if (k === "clr") {
    hexVal = 0n; hexInput = ""; hexOp = null; calcExprEl.textContent = "0"; renderHexBits(0n);
  } else if (k === "del") {
    hexInput = hexInput.slice(0, -1);
    renderHexBits(hexInput ? BigInt("0x" + hexInput) : hexVal);
  } else if (k === "not") {
    hexVal = toU64(~(hexInput ? BigInt("0x" + hexInput) : hexVal)); hexInput = ""; renderHexBits(hexVal);
  } else if (k === "shl") {
    hexVal = toU64((hexInput ? BigInt("0x" + hexInput) : hexVal) << 1n); hexInput = ""; renderHexBits(hexVal);
  } else if (k === "shr") {
    hexVal = toU64((hexInput ? BigInt("0x" + hexInput) : hexVal) >> 1n); hexInput = ""; renderHexBits(hexVal);
  } else if (k === "rol") {
    const u = toU64(hexInput ? BigInt("0x" + hexInput) : hexVal);
    hexVal = toU64((u << 1n) | (u >> 63n)); hexInput = ""; renderHexBits(hexVal);
  } else if (k === "ror") {
    const u = toU64(hexInput ? BigInt("0x" + hexInput) : hexVal);
    hexVal = toU64((u >> 1n) | (u << 63n)); hexInput = ""; renderHexBits(hexVal);
  }
});

// --- Emas, Diskon, Cicilan ---
const rp = (n) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

document.getElementById("emas-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const g = +document.getElementById("emas-gram").value || 0;
  const b = +document.getElementById("emas-beli").value || 0;
  const j = +document.getElementById("emas-jual").value || 0;
  const selisih = g * (j - b);
  document.getElementById("emas-detail").textContent = `Hasil: ${rp(selisih)} • Total beli: ${rp(g * b)} • Total jual: ${rp(g * j)}`;
  saveHistory({ expr: `Emas ${g}g`, val: rp(selisih) });
});

document.getElementById("diskon-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const h = +document.getElementById("diskon-harga").value || 0;
  const p = +document.getElementById("diskon-persen").value || 0;
  const hemat = h * (p / 100);
  document.getElementById("diskon-detail").textContent = `Hemat: ${rp(hemat)} • Harga akhir: ${rp(h - hemat)}`;
  saveHistory({ expr: `Diskon ${p}%`, val: rp(h - hemat) });
});

document.getElementById("cicilan-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const pokok = +document.getElementById("cicilan-pokok").value || 0;
  const bunga = +document.getElementById("cicilan-bunga").value || 0;
  const bln = Math.max(1, parseInt(document.getElementById("cicilan-bulan").value, 10) || 1);
  const total = pokok + pokok * (bunga / 100) * (bln / 12);
  document.getElementById("cicilan-detail").textContent = `Cicilan: ${rp(total / bln)}/bln • Total: ${rp(total)}`;
  saveHistory({ expr: `Cicilan ${bln} bln`, val: rp(total / bln) });
});

// --- Sarang Lebah Warna ---
const hexCanvas = document.getElementById("honeycomb-canvas");
const hexCtx = hexCanvas.getContext("2d");
const lightnessRange = document.getElementById("lightness-range");
let hexCells = [];
let selectedCell = 0;

const hslToHex = (h, s, l) => {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const hx = (x) => Math.round(x * 255).toString(16).padStart(2, "0").toUpperCase();
  return `#${hx(f(0))}${hx(f(8))}${hx(f(4))}`;
};

function drawHoneycomb() {
  const dpr = window.devicePixelRatio || 1;
  const rect = hexCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  hexCanvas.width = rect.width * dpr;
  hexCanvas.height = rect.height * dpr;
  hexCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  hexCtx.clearRect(0, 0, rect.width, rect.height);

  const lBase = +lightnessRange.value;
  const cols = 11, rows = 6;
  const r = Math.min(rect.width / (cols * 1.7), rect.height / (rows * 1.55));
  const sx = r * 1.72, sy = r * 1.48;
  hexCells = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cx = (rect.width - (cols - 1) * sx) / 2 + col * sx + (row % 2 ? sx / 2 : 0);
      const cy = (rect.height - (rows - 1) * sy) / 2 + row * sy;
      const hue = Math.round((col / (cols - 1)) * 360);
      const l = Math.max(14, Math.min(90, lBase + (2.5 - row) * 8));
      const hex = row === 0 && col === 0 ? "#FFFFFF" : row === rows - 1 && col === cols - 1 ? "#000000" : hslToHex(hue, 85, l);
      const idx = hexCells.length;
      hexCells.push({ cx, cy, r, hex });

      hexCtx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i - Math.PI / 6;
        const x = cx + r * 0.9 * Math.cos(ang), y = cy + r * 0.9 * Math.sin(ang);
        i ? hexCtx.lineTo(x, y) : hexCtx.moveTo(x, y);
      }
      hexCtx.closePath();
      hexCtx.fillStyle = hex;
      hexCtx.fill();
      hexCtx.lineWidth = idx === selectedCell ? 3 : 1;
      hexCtx.strokeStyle = idx === selectedCell ? "#FFFFFF" : "rgba(0,0,0,0.45)";
      hexCtx.stroke();
    }
  }
}

hexCanvas.addEventListener("pointerdown", (e) => {
  const rect = hexCanvas.getBoundingClientRect();
  const x = e.clientX - rect.left, y = e.clientY - rect.top;
  let best = -1, minD = Infinity;
  hexCells.forEach((c, i) => {
    const d = Math.hypot(x - c.cx, y - c.cy);
    if (d < c.r * 1.1 && d < minD) { minD = d; best = i; }
  });
  if (best === -1) return;
  selectedCell = best;
  const { hex } = hexCells[best];
  document.getElementById("selected-swatch").style.background = hex;
  document.getElementById("selected-color-name").textContent = "Warna Pilihan";
  document.getElementById("selected-color-hex").textContent = hex;
  navigator.clipboard?.writeText(hex).catch(() => {});
  drawHoneycomb();
});

lightnessRange.addEventListener("input", drawHoneycomb);
document.getElementById("copy-hex-btn").addEventListener("click", () => {
  const hex = document.getElementById("selected-color-hex").textContent;
  navigator.clipboard?.writeText(hex).catch(() => {});
});

renderHistory();
try { applyTheme(localStorage.getItem(THEME_KEY) || "dark"); } catch { applyTheme("dark"); }
try { applyMode(localStorage.getItem(MODE_KEY) || "desimal"); } catch { applyMode("desimal"); }
