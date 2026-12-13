# Worldbuilder: engineering rules

A local, dependency-free worldbuilding app: a Node server plus a browser editor.
These rules apply to every change, including small ones. If a request conflicts with a rule, say so and ask.

## Working agreement
- Make the smallest change that solves the request. Do not add features nobody asked for.
- Before a large edit, copy the file to `<name>.bak-before-<topic>` (these are git-ignored).
- After every edit: `node --check` the changed JS, run `npm test`, then load the page and check the console is clean.
- Fix the cause, not the symptom. Every bug fix gets a regression test when the logic can be tested.
- Leave code cleaner than you found it (boy-scout rule), but keep refactors separate from behaviour changes.

## Clean code
- One function does one thing at one level of abstraction. Target 20 lines or fewer, hard cap 40. No "god" functions, files or objects.
- At most 3 parameters. More than that means an options object or a missing concept.
- Name things for intent (`removeCoverIfUnused`, not `doStuff`). No abbreviations, no single letters outside tiny loops.
- No magic numbers or strings: use named constants in one place.
- Early returns instead of deep nesting (max 3 levels). No flag arguments, no dead code, no commented-out code.
- Comments explain WHY, never WHAT. Public functions get a one-line JSDoc.
- DRY: the third copy of any logic must become a function. Prefer pure functions; isolate side effects (I/O, DOM, time) at the edges.

## SOLID, applied here
- **Single responsibility:** one module = one reason to change (storage, HTTP, validation, rendering, state are separate).
- **Open/closed:** add behaviour by registering new things (a route, an exporter, a card kind) in a table, not by editing a long `if/else` chain.
- **Liskov:** things registered in the same table must be interchangeable (same inputs, outputs, errors).
- **Interface segregation:** modules export small, focused APIs. Do not import a whole module to use one helper.
- **Dependency inversion:** high-level code depends on small interfaces (`worldRepository`, `images`) passed in, not on `fs`, `fetch` or `document` directly. This is what makes tests easy.

## Patterns to prefer (use only when they remove real complexity)
- Repository for persistence, Router table for HTTP, Strategy for interchangeable algorithms (export formats), Factory for creating validated objects, Observer/event bus for cross-module UI updates, Module pattern via ES modules with explicit imports/exports.
- No singletons hiding mutable state: shared state lives in one `state` module with named mutators.
- Avoid inheritance; compose small functions.

## Code smells to remove on sight
God function/class, long parameter list, duplicated code, deep nesting, global mutable variables, magic values, primitive obsession, feature envy, shotgun surgery, dead code, speculative generality, long chains of `if/else`, boolean traps, inconsistent naming.

## Security standards (OWASP ASVS / Top 10 aligned)
- **Never trust input.** Validate at every boundary with allow-lists (type, length, pattern, range): HTTP bodies, URL params, imported files, uploaded files, localStorage.
- **Output encoding:** all user text goes through `escapeHtml` before `innerHTML`; prefer `textContent`. User HTML (documents) only through the allow-list sanitizer. Never `eval`, `new Function`, `document.write`, or inline event handlers.
- **No inline scripts.** Ship a strict Content-Security-Policy and keep scripts in files.
- **Headers on every response:** CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-origin`, `Cache-Control` appropriate to the data.
- **CSRF and DNS rebinding:** check the `Host` header and require a same-origin `Origin` (or `Sec-Fetch-Site`) on every state-changing request. State-changing routes never use GET.
- **Files:** build paths only from validated IDs matching strict patterns, then confirm the resolved path stays inside its base folder. Verify image bytes by magic number, not just the declared type. Write files atomically (temp file then rename). Enforce size limits.
- **Errors:** return generic messages to clients, log details server-side. Never leak stack traces or file paths.
- **Secrets and privacy:** no keys or personal data in code, logs or git. User data (`data/`) is git-ignored.
- **Dependencies:** zero runtime dependencies by default. Adding one needs a stated reason, and it must be pinned and audited.
- **Least privilege:** the server binds to `127.0.0.1` only and never serves files outside `public/`, `data/images` and `data/backgrounds`.
- **Untrusted content never executes:** imported worlds, pasted HTML and uploaded files are data.

## Architecture
- `src/server/`: `config`, `http` (send, body reading, headers), `security` (guards), `validation`, `repositories/` (worlds, images, backgrounds), `routes/` (one file per resource), `app` (router and static files). `server.js` only starts it.
- `public/js/`: ES modules. `state` (the only shared mutable state), `api` (all `fetch`), `model` (constants and normalisation), `icons`, `links`, `sanitize`, `layout`, feature modules (`cards`, `tabs`, `folders`, `documents`, `assets`, `settings`, `welcome`), and `main` (wiring).
- `public/css/`: styles by area. No inline `<style>` or `<script>` in HTML.
- Pure logic (validation, text and link parsing, layout maths, sanitising rules) lives in modules that do not touch the DOM so it can be unit tested with `node --test`.
- Dependencies point inward: UI modules may import `state`, `api` and `model`; those never import UI modules.

## Testing
- `npm test` runs `node --test` with no dependencies. Unit-test pure functions, and test every server route (success, bad input, forbidden origin, too large).
- Add a test with each new route or rule. A change is not done while tests fail.

## UI conventions
- Small, subtle icons (stroke 1.6, reduced opacity, brighten on hover). Keyboard accessible controls with labels. Respect `prefers-reduced-motion`.
- UI wording says "tab" (not "workspace"). Buttons use plain, short labels.

## Project context
- Personal worldbuilding app modeled on vvd.world (card-based lore tool), for the owner's own use and for worldbuilding in general. Not a public product.
- Run locally: `node server.js` (default http://localhost:3000, set `PORT` to change). Editor is WebStorm. The owner works on a desktop PC and a laptop, each with its own copy in `WebstormProjects/Worldbuilder`.
- Data model: one JSON file per world in `data/worlds/<id>.json` (cards, tabs, documents). Images in `data/images/<worldId>/`, theme backgrounds in `data/backgrounds/`. Daily backups. Cards have a type, title, tags, aliases, sections (text or media), cover, refs, and links stored by card ID. Folders are cards of type `folder`.
- Linking: explicit `[[Title]]` mentions plus automatic linking of any card title or alias in the text. Linked words must always display as plain underlined text, never with `[[ ]]` visible. While editing, linked words stay underlined with spellcheck off.
- UI: home page lists worlds; each world opens in a workspace of up to 4 open cards (a fifth closes the first), with tabs, read/edit modes (read is the default), graph view, assets view, welcome view with simple stats, settings menu (backup, appearance, import/export), and picture-background themes with choosable fonts.
- Visual style: modern, rounded, island-style panels; subtle icons.
- Large `.bak-*` files in the repo root are old safety copies. Do not edit them; they can be deleted once the owner is happy.

## Working preferences
- Explain the approach conceptually before writing code. No Minecraft analogies.
- All code must meet the standards above (senior-level, SOLID, no god functions, security first), for existing code as well as new code.
- Known debt: a few functions still exceed 20 lines (`renderGraph`, `bindAssets`, `bindDocuments`, `runImport`, `bindSidebar`). Refactor these next.
- Do not commit or push to git without an explicit yes.
