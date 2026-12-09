const DOK = new Set([
  "P",
  "BR",
  "H1",
  "H2",
  "H3",
  "UL",
  "OL",
  "LI",
  "B",
  "STRONG",
  "I",
  "EM",
  "U",
  "S",
  "STRIKE",
  "A",
  "BLOCKQUOTE",
  "HR",
  "DIV",
  "SPAN",
]);
const DDROP = new Set([
  "SCRIPT",
  "STYLE",
  "IFRAME",
  "OBJECT",
  "EMBED",
  "NOSCRIPT",
  "TEMPLATE",
  "SVG",
  "MATH",
  "LINK",
  "META",
  "IMG",
  "FORM",
  "INPUT",
  "BUTTON",
  "TEXTAREA",
  "SELECT",
  "VIDEO",
  "AUDIO",
  "CANVAS",
  "TITLE",
  "HEAD",
]);
export function clean(html) {
  const d = new DOMParser().parseFromString("<body>" + String(html || "") + "</body>", "text/html");
  (function walk(n) {
    for (const ch of [...n.childNodes]) {
      if (ch.nodeType === 3) continue;
      if (ch.nodeType !== 1) {
        ch.remove();
        continue;
      }
      const T = ch.tagName.toUpperCase();
      if (DDROP.has(T)) {
        ch.remove();
        continue;
      }
      if (!DOK.has(T)) {
        walk(ch);
        while (ch.firstChild) ch.before(ch.firstChild);
        ch.remove();
        continue;
      }
      for (const a of [...ch.attributes])
        if (!(T === "A" && a.name === "href")) ch.removeAttribute(a.name);
      if (T === "A") {
        const h = ch.getAttribute("href") || "";
        if (/^https?:\/\//i.test(h)) {
          ch.setAttribute("target", "_blank");
          ch.setAttribute("rel", "noopener noreferrer");
        } else ch.removeAttribute("href");
      }
      walk(ch);
    }
  })(d.body);
  return d.body.innerHTML;
}
