export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const COLORS = ["#6366f1", "#06b6d4", "#10b981", "#f59e0b", "#ef4444", "#ec4899", "#8b5cf6", "#64748b"];
export const SYS = "You are Jaltron, a concise, structured study and business planning assistant. Use clear headings and bullet points.";
const P = {
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10", note: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6",
  chat: "M4 5h16v11H9l-5 4z", team: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 11a3 3 0 100-6M21 20c0-2-1.5-3.6-4-4.4",
  task: "M9 6h11M9 12h11M9 18h11M3.5 6l1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17", doc: "M4 6h16M4 10h16M4 14h10M4 18h7",
  set: "M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4", plus: "M12 5v14M5 12h14", pin: "M9 4h6l-1 6 3 3H7l3-3zM12 13v7",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13", edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4", send: "M4 12l16-8-6 16-3-7z",
  spark: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z", search: "M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4",
  out: "M10 4H5v16h5M15 8l4 4-4 4M19 12H9", check: "M5 12l5 5 9-10", x: "M6 6l12 12M18 6L6 18",
  clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2", redo: "M20 11a8 8 0 10-2 6M20 4v7h-7", board: "M4 5h5v14H4zM10 5h4v9h-4zM15 5h5v12h-5z", mic: "M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM6 11a6 6 0 0012 0M12 17v4", eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z", play: "M7 4l13 8-13 8z", pause: "M8 5v14M16 5v14"
};
export const svg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${P[n] || ""}"/></svg>`;
export const icons = (r = document) => r.querySelectorAll("i[data-i]").forEach((e) => (e.innerHTML = svg(e.dataset.i)));
export function md(text) {
  let s = esc(text);
  s = s.replace(/```([\s\S]*?)```/g, (_, c) => `<pre>${c.replace(/^\w*\n/, "")}</pre>`);
  s = s.replace(/^#{1,4} (.+)$/gm, "<h4>$1</h4>").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`\n]+)`/g, "<code>$1</code>");
  s = s.replace(/^\s*[-*•] (.+)$/gm, "<li>$1</li>").replace(/(?:<li>.*<\/li>\n?)+/g, (m) => `<ul>${m.trim()}</ul>`);
  return s.replace(/(<\/(?:ul|h4|pre)>)\n/g, "$1");
}
