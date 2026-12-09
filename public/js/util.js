export const norm = (s) => s.trim().toLowerCase();
export const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
export const uid = () => crypto.randomUUID().slice(0, 8);
export const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
export const r4 = (v) => Math.round(v * 1e4) / 1e4;
export const toDataUrl = (b) =>
  new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result);
    fr.onerror = rej;
    fr.readAsDataURL(b);
  });
export const fmtSize = (n) =>
  !n
    ? ""
    : n < 1024 * 1024
      ? Math.max(1, Math.round(n / 1024)) + " KB"
      : (n / 1048576).toFixed(1) + " MB";
