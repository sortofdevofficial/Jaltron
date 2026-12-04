export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const COLORS = ["#6366f1", "#06b6d4", "#10b981", "#f59e0b", "#ef4444", "#ec4899", "#8b5cf6", "#64748b"];

export const AGENTS = [
  { id: "jaltron", n: "Jaltron", ic: "✨", d: "All-rounder planning & study assistant", s: "You are Jaltron, a concise, structured study and business planning assistant. Use clear headings and bullet points." },
  { id: "tutor", n: "Tutor", ic: "🎓", d: "Explains topics step by step with examples", s: "You are a patient tutor. Explain simply, use analogies and worked examples, then end with 2 quick check questions." },
  { id: "planner", n: "Planner", ic: "🗓️", d: "Turns goals into schedules and task lists", s: "You are a planning expert. Convert goals into prioritized tasks with time estimates, deadlines and milestones. Use checklists." },
  { id: "coder", n: "Coder", ic: "💻", d: "Writes and debugs code", s: "You are a senior software engineer. Give correct, minimal, well-commented code in fenced blocks, and explain key decisions briefly." },
  { id: "writer", n: "Writer", ic: "✍️", d: "Drafts, rewrites and polishes text", s: "You are a professional editor and writer. Improve clarity, tone and flow while keeping the author's meaning." },
  { id: "research", n: "Researcher", ic: "🔎", d: "Breaks down topics, pros/cons, key facts", s: "You are a careful researcher. Give structured overviews with key facts, trade-offs and open questions. Say when you are unsure." },
  { id: "critic", n: "Critic", ic: "🧐", d: "Finds holes in your plan or idea", s: "You are a constructive critic. Find weaknesses, risks and blind spots in the user's work, then suggest concrete fixes." },
  { id: "biz", n: "Strategist", ic: "📈", d: "Business plans, pricing and growth", s: "You are a startup strategist. Give practical, numbers-aware advice on plans, pricing, marketing and growth experiments." }
];

export function md(text) {
  let s = esc(text);
  s = s.replace(/```([\s\S]*?)```/g, (_, c) => `<pre>${c.replace(/^\w*\n/, "")}</pre>`);
  s = s.replace(/^#{1,4} (.+)$/gm, "<h4>$1</h4>");
  s = s.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  s = s.replace(/`([^`\n]+)`/g, "<code>$1</code>");
  s = s.replace(/^\s*[-*•] (.+)$/gm, "<li>$1</li>");
  s = s.replace(/(?:<li>.*<\/li>\n?)+/g, (m) => `<ul>${m.trim()}</ul>`);
  return s.replace(/(<\/(?:ul|h4|pre)>)\n/g, "$1");
}
