export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const COLORS = ["#8b5cf6", "#d946ef", "#6366f1", "#06b6d4", "#10b981", "#f59e0b", "#ef4444", "#64748b"];
export const SYS = "You are Jaltron, a concise, structured study and business planning assistant. Use clear headings and bullet points. Use standard Unicode emojis (✅ 📌 🚀 💡) sparingly in headings and lists. Write all math with plain Unicode symbols (π √ ² ≤ ≥ ≠ ∑ ∞ → ×) and write fractions as a/b. Never use LaTeX, $...$, tables or :shortcode: emoji names.";
const P = {
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10", note: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6",
  chat: "M4 5h16v11H9l-5 4z", team: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 11a3 3 0 100-6M21 20c0-2-1.5-3.6-4-4.4",
  task: "M9 6h11M9 12h11M9 18h11M3.5 6l1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17", doc: "M4 6h16M4 10h16M4 14h10M4 18h7",
  set: "M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4", plus: "M12 5v14M5 12h14", pin: "M9 4h6l-1 6 3 3H7l3-3zM12 13v7",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13", edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4", send: "M4 12l16-8-6 16-3-7z",
  spark: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z", search: "M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4",
  out: "M10 4H5v16h5M15 8l4 4-4 4M19 12H9", check: "M5 12l5 5 9-10", x: "M6 6l12 12M18 6L6 18",
  clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2", redo: "M20 11a8 8 0 10-2 6M20 4v7h-7", board: "M4 5h5v14H4zM10 5h4v9h-4zM15 5h5v12h-5z", mic: "M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM6 11a6 6 0 0012 0M12 17v4", eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z", play: "M7 4l13 8-13 8z", pause: "M8 5v14M16 5v14",
  file: "M6 3h9l4 4v14H6zM14 3v5h5", crown: "M3 8l4 4 5-7 5 7 4-4-2 11H5z"
};
export const svg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${P[n] || ""}"/></svg>`;
export const icons = (r = document) => r.querySelectorAll("i[data-i]").forEach((e) => (e.innerHTML = svg(e.dataset.i)));

// Small markdown renderer: headings, bold, italic, code, lists, checkboxes, quotes, rules
export function md(text) {
  let s = esc(text);
  s = s.replace(/```([\s\S]*?)```/g, (_, c) => `<pre>${c.replace(/^\w*\n/, "")}</pre>`);
  s = s.replace(/^#{1,4} (.+)$/gm, "<h4>$1</h4>").replace(/^---+$/gm, "<hr>").replace(/^&gt; (.+)$/gm, "<blockquote>$1</blockquote>");
  s = s.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(?<![*\w])\*(?=\S)([^*\n]+?)(?<=\S)\*(?![*\w])/g, "<em>$1</em>").replace(/`([^`\n]+)`/g, "<code>$1</code>");
  s = s.replace(/^\s*[-*] \[([ xX])\] (.+)$/gm, (_, c, t) => `<li>${c === " " ? "☐" : "☑"} ${t}</li>`).replace(/^\s*(?:[-*•]|\d+[.)]) (.+)$/gm, "<li>$1</li>");
  s = s.replace(/(?:<li>.*<\/li>\n?)+/g, (m) => `<ul>${m.trim()}</ul>`);
  return s.replace(/(<\/(?:ul|h4|pre|blockquote)>|<hr>)\n/g, "$1");
}

// Print-ready PDF: renders into a hidden iframe and opens the browser's "Save as PDF" dialog
export function pdf(title, body, col = "#8b5cf6", brand = true) {
  const f = document.createElement("iframe"); f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; document.body.append(f);
  const d = f.contentDocument; d.open();
  d.write(`<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><style>
@page{margin:18mm}body{font:14px/1.65 Georgia,serif;color:#1a1a24;max-width:720px;margin:0 auto}
h1{font:700 26px/1.2 system-ui,sans-serif;margin:0 0 4px;padding-bottom:10px;border-bottom:4px solid ${col}}
h4{font:700 16px system-ui,sans-serif;margin:20px 0 6px;color:${col}}.b{white-space:pre-wrap}ul,blockquote,h4{white-space:normal}ul{margin:6px 0 6px 20px}li{margin:3px 0}
pre{background:#f4f2fb;padding:10px;border-radius:6px;white-space:pre-wrap;font-size:12px}code{background:#f4f2fb;padding:1px 4px;border-radius:4px;font-size:.9em}
blockquote{border-left:3px solid ${col};margin:8px 0;padding:2px 12px;color:#555}hr{border:0;border-top:1px solid #ddd;margin:14px 0}
.d,.f{font:12px system-ui,sans-serif;color:#888}.d{margin:6px 0 16px}.f{margin-top:30px;text-align:center}</style>
<h1>${esc(title)}</h1><div class="d">${new Date().toLocaleDateString([], { dateStyle: "long" })}</div><div class="b">${md(body)}</div>${brand ? '<div class="f">Made with Jaltron</div>' : ""}`);
  d.close(); setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 4000); }, 400);
}

// ---------- Unicode helpers ----------
export const EMOJI = [..."📝📚🎓💡🚀🎯✅📌⭐🔥💼📈🧠⚡⏰🔬🧮📖🏆💬🔑🌱🎨🧪"];
export const SYMS = [..."π√∑∞≈≠≤≥±×÷²³½¼→⇒↔∈∫∂Δθλμσ°✓★•☐☑"];
export const first = (s) => { s = String(s).trim(); return (Intl.Segmenter ? [...new Intl.Segmenter().segment(s)][0]?.segment : Array.from(s)[0]) || ""; };
export const cut = (s, n) => (s.length <= n ? s : Array.from(s).slice(0, n).join(""));

const TEX = { pi: "π", theta: "θ", alpha: "α", beta: "β", gamma: "γ", delta: "δ", Delta: "Δ", lambda: "λ", mu: "μ", sigma: "σ", Sigma: "Σ", omega: "ω", Omega: "Ω", phi: "φ", epsilon: "ε", rho: "ρ", tau: "τ", eta: "η", sum: "∑", prod: "∏", int: "∫", infty: "∞", leq: "≤", le: "≤", geq: "≥", ge: "≥", neq: "≠", ne: "≠", approx: "≈", equiv: "≡", times: "×", cdot: "·", div: "÷", pm: "±", mp: "∓", to: "→", rightarrow: "→", Rightarrow: "⇒", leftarrow: "←", leftrightarrow: "↔", Leftrightarrow: "⇔", sqrt: "√", partial: "∂", nabla: "∇", in: "∈", subset: "⊂", cup: "∪", cap: "∩", forall: "∀", exists: "∃", degree: "°", ldots: "…", dots: "…", cdots: "⋯", angle: "∠", propto: "∝", left: "", right: "", quad: " ", qquad: "  " };
const SC = { rocket: "🚀", bulb: "💡", white_check_mark: "✅", memo: "📝", books: "📚", star: "⭐", fire: "🔥", warning: "⚠️", pushpin: "📌", dart: "🎯", alarm_clock: "⏰", brain: "🧠", zap: "⚡", chart_with_upwards_trend: "📈", briefcase: "💼", trophy: "🏆", key: "🔑", mortar_board: "🎓", sparkles: "✨", check: "✅", x: "❌" };
const SUP = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹", "+": "⁺", "-": "⁻", "=": "⁼", "(": "⁽", ")": "⁾", n: "ⁿ", i: "ⁱ" };
const SUB = { 0: "₀", 1: "₁", 2: "₂", 3: "₃", 4: "₄", 5: "₅", 6: "₆", 7: "₇", 8: "₈", 9: "₉", "+": "₊", "-": "₋", "=": "₌", "(": "₍", ")": "₎", a: "ₐ", e: "ₑ", o: "ₒ", x: "ₓ", n: "ₙ", i: "ᵢ", j: "ⱼ" };
const map = (t, m, p) => (t.split("").every((c) => m[c]) ? t.split("").map((c) => m[c]).join("") : `${p}(${t})`);
const tex = (t) => t
  .replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^{}]*)\}/g, "$1")
  .replace(/\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, a, b) => { const w = (x) => (/^[\w.]+$/.test(x) ? x : `(${x})`); return `${w(a)}/${w(b)}`; })
  .replace(/\\sqrt\{([^{}]+)\}/g, (_, a) => (/^\w+$/.test(a) ? `√${a}` : `√(${a})`))
  .replace(/\\([a-zA-Z]+)/g, (m, k) => TEX[k] ?? m).replace(/\\[,;!]/g, " ")
  .replace(/\^\{([^{}]+)\}|\^(\d+)/g, (_, a, b) => map(a || b, SUP, "^")).replace(/_\{([^{}]+)\}/g, (_, a) => map(a, SUB, "_"));
const mathify = (t) => tex(t).replace(/([A-Za-z)])_(\d)/g, (_, a, d) => a + SUB[d]);
const fixMath = (t) => tex(t.replace(/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\((.+?)\\\)|\$([^$\n]+)\$/g, (m, a, b, c, d) => { const x = a ?? b ?? c ?? d; return a ?? b ?? c ?? /[\\^_]/.test(x) ? mathify(x.trim()) : m; })).replace(/:([a-z_]+):/g, (m, k) => SC[k] || m);
// Cleans AI text: odd invisible spaces/hyphens, LaTeX -> Unicode, :shortcodes: -> emoji (code blocks untouched)
export const tidy = (s) => String(s ?? "").replace(/[\u00A0\u2002\u2003\u2007\u2009\u200A\u202F]/g, " ").replace(/[\u2010\u2011\u2012]/g, "-").replace(/[\u200B\u2060\uFEFF]/g, "")
  .split(/(```[\s\S]*?```|`[^`\n]*`)/).map((p, i) => (i % 2 ? p : fixMath(p))).join("");
