import { state } from "./state.js";
import { esc } from "./util.js";
import { $ } from "./dom.js";
import { toast } from "./ui.js";
import { clean } from "./sanitize.js";
import { paper } from "./documents.js";

const DOCCSS =
  "@page{margin:20mm}body{font:12pt/1.5 Georgia,'Times New Roman',serif;color:#111;background:#fff}h1{font-size:22pt;margin:0 0 .4em}h2{font-size:16pt}h3{font-size:13pt}p,div{margin:0 0 .6em}blockquote{margin:.6em 0 .6em 1em;padding-left:1em;border-left:3px solid #999;color:#444}a{color:#1a5fb4}ul,ol{margin:0 0 .6em;padding-left:1.5em}";
const docTitle = () => (state.curDoc && state.curDoc.title) || "Untitled document";
const docFragment = () => `<h1>${esc(docTitle())}</h1>${clean(paper.innerHTML)}`;
const docPage = (extraHead = "", htmlAttrs = "") =>
  `<!doctype html><html${htmlAttrs}><head><meta charset="utf-8"><title>${esc(docTitle())}</title>${extraHead}<style>${DOCCSS}</style></head><body>${docFragment()}</body></html>`;
const wordPage = () =>
  docPage(
    "",
    ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"',
  );
const fileSafe = (t) =>
  t
    .replace(/[^\p{L}\p{N} ._-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80) || "Document";
function exportPdf() {
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  f.srcdoc = docPage();
  f.onload = () => {
    f.contentWindow.focus();
    f.contentWindow.print();
    setTimeout(() => f.remove(), 60000);
  };
  document.body.append(f);
}
function exportWord() {
  const url = URL.createObjectURL(new Blob(["﻿" + wordPage()], { type: "application/msword" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileSafe(docTitle()) + ".doc";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast("Downloaded. Open it in Word.");
}
async function exportGoogle() {
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([docFragment()], { type: "text/html" }),
        "text/plain": new Blob([docTitle() + "\n\n" + paper.innerText], { type: "text/plain" }),
      }),
    ]);
    toast("Copied. Paste it into the new Google Doc with Ctrl+V.");
  } catch (e) {
    toast("Couldn’t copy automatically. Use the Word export and upload it to Google Drive.");
  }
  window.open("https://docs.new", "_blank", "noopener");
}

export function bindDocExport() {
  $("dExp").onclick = (e) => {
    e.stopPropagation();
    $("plusMenu").hidden = true;
    $("expMenu").hidden = !$("expMenu").hidden;
  };
  $("expMenu").addEventListener("click", (e) => {
    const b = e.target.closest("[data-exp]");
    if (!b || !state.curDoc) return;
    $("expMenu").hidden = true;
    ({ pdf: exportPdf, word: exportWord, google: exportGoogle })[b.dataset.exp]();
  });
}
