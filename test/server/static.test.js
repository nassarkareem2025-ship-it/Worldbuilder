"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startTestServer } = require("./helpers");

let app;
before(async () => { app = await startTestServer(); });
after(() => app.close());

test("serves the pages and theme script", async () => {
  for (const [url, type] of [["/", "text/html"], ["/worlds.html", "text/html"], ["/world.html", "text/html"], ["/theme.js", "text/javascript"]]) {
    const res = await app.request("GET", url);
    assert.equal(res.status, 200, url);
    assert.match(res.headers["content-type"], new RegExp(type));
  }
});

test("the front page is the new design and its files are served", async () => {
  const { text } = await app.request("GET", "/");
  assert.match(text, /src="\/new\/store\.js"/);
  for (const file of ["app.js", "convert.js", "style.css"]) {
    assert.equal((await app.request("GET", `/new/${file}`)).status, 200, file);
  }
  assert.equal((await app.request("GET", "/new/index.html")).status, 404);
});

test("the old pages stay available", async () => {
  const { text } = await app.request("GET", "/old");
  assert.match(text, /<a class="cta" href="\/worlds\.html">Create your own world<\/a>/);
});

test("world picker page holds the world list", async () => {
  const { text } = await app.request("GET", "/worlds.html");
  assert.match(text, /id="grid"/);
});

test("serves built-in icons and backgrounds", async () => {
  assert.equal((await app.request("GET", "/icons/tabler.json")).status, 200);
  assert.equal((await app.request("GET", "/backgrounds/city.jpg")).status, 200);
});

test("does not serve source or data files", async () => {
  for (const url of ["/server.js", "/package.json", "/data/worlds/x.json", "/src/server/app.js", "/CLAUDE.md"]) {
    assert.equal((await app.request("GET", url)).status, 404, url);
  }
});

test("only serves .js and .css from the script and style folders", async () => {
  assert.equal((await app.request("GET", "/js/readme.md")).status, 404);
  assert.equal((await app.request("GET", "/css/missing.css")).status, 404);
});
