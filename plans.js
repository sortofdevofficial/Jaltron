// Plans, strict upload rules and Appwrite storage (REST, no SDK needed)
export const AW = { url: "https://sgp.cloud.appwrite.io/v1", project: "6b12b970000e554e1c14", bucket: "6b13b3af000db68ebb70" };
export const PAY = { lite: "", plus: "", pro: "" }; // paste Razorpay payment-link URLs here

export const PLANS = {
  free: { n: "Freemium", pr: 0, files: 5, mb: 2, tot: 10, ai: 15, ws: 1, c: "#8e9a92" },
  lite: { n: "Jaltron Lite", pr: 19, files: 25, mb: 3, tot: 75, ai: 50, ws: 3, c: "#5f93a6" },
  plus: { n: "Jaltron Plus", pr: 49, files: 100, mb: 4, tot: 250, ai: 150, ws: 10, c: "#5f8f6b" },
  pro: { n: "Jaltron Pro", pr: 99, files: 300, mb: 5, tot: 600, ai: 500, ws: 50, c: "#8a74b0" }
};

const MB = 1048576;
const TYPES = { pdf: ["application/pdf"], png: ["image/png"], jpg: ["image/jpeg"], jpeg: ["image/jpeg"], webp: ["image/webp"], txt: ["text/plain"], docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"] };
export const EXTS = Object.keys(TYPES).join(", ").toUpperCase();
export const kb = (b) => (b < 1 ? "0 KB" : b < MB ? Math.max(1, Math.round(b / 1024)) + " KB" : (b / MB).toFixed(1) + " MB");

// returns an error message, or "" when the file is allowed. u = current usage {c: files, b: bytes}
export function checkFile(f, p, u) {
  const t = TYPES[f.name.split(".").pop().toLowerCase()];
  if (!t) return `${f.name}: only ${EXTS} files are allowed`;
  if (f.type && !t.includes(f.type)) return `${f.name}: file type doesn't match its extension`;
  if (!f.size) return `${f.name}: file is empty`;
  if (f.size > p.mb * MB) return `${f.name}: over the ${p.mb} MB per-file limit`;
  if (u.c + 1 > p.files) return `Attachment limit reached (${p.files} on your plan)`;
  if (u.b + f.size > p.tot * MB) return `Storage limit reached (${p.tot} MB on your plan)`;
  return "";
}

const H = { "X-Appwrite-Project": AW.project }, B = `${AW.url}/storage/buckets/${AW.bucket}/files`;
export const fileUrl = (id) => `${B}/${id}/view?project=${AW.project}`;
export async function awUpload(file) {
  const id = crypto.randomUUID().replace(/-/g, ""), fd = new FormData();
  fd.append("fileId", id); fd.append("file", file); fd.append("permissions[]", 'read("any")'); fd.append("permissions[]", 'delete("any")');
  const r = await fetch(B, { method: "POST", headers: H, body: fd }), d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.message || "Upload failed"); return d.$id;
}
export const awDelete = (id) => fetch(`${B}/${id}`, { method: "DELETE", headers: H }).catch(() => {});
