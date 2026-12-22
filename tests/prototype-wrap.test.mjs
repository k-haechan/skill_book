import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { command as cloudflareCommand, deploy as deployCloudflare } from "../skills/prototype/scripts/deploy-cloudflare.mjs";
import { deploy as deployPages, pagesUrl } from "../skills/prototype/scripts/deploy-pages.mjs";
import { createServer } from "../skills/prototype/scripts/serve.mjs";
import { SHELL_PAGE, injectShell, wrap } from "../skills/prototype/scripts/wrap.mjs";

const page = (title) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>` +
  `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"></head><body><section class="phone">${title}</section></body></html>`;

function fixture(files) {
  const root = mkdtempSync(path.join(os.tmpdir(), "prototype-test-"));
  const src = path.join(root, "src");
  mkdirSync(src);
  for (const [name, body] of Object.entries(files)) writeFileSync(path.join(src, name), body);
  return { root, src, out: path.join(root, "out") };
}

test("wrap injects the shell, forces the default status bar, and leaves the source untouched", () => {
  const f = fixture({ "home.html": page("Home"), "plan.html": page("Plan") });
  try {
    const before = readFileSync(path.join(f.src, "home.html"), "utf8");
    const r = wrap({ src: f.src, out: f.out, name: "Demo", bg: "#F7F5EC", frame: ".phone", designW: 393, designH: 795, hide: [".status"] });

    assert.equal(readFileSync(path.join(f.src, "home.html"), "utf8"), before);
    assert.equal(r.single, false);
    assert.equal(r.startPage, SHELL_PAGE);
    assert.deepEqual(r.screens, ["home.html", "plan.html"]);

    const home = readFileSync(path.join(f.out, "home.html"), "utf8");
    assert.match(home, /apple-mobile-web-app-status-bar-style" content="default"/);
    assert.doesNotMatch(home, /black-translucent/);
    assert.doesNotMatch(home, /viewport-fit=cover/);
    assert.match(home, new RegExp(`proto-shell\\.js\\?v=${r.version}`));
    assert.match(home, /"frame":"\.phone"/);

    const launcher = readFileSync(path.join(f.out, SHELL_PAGE), "utf8");
    assert.match(launcher, /<a data-screen href="home\.html">Home<\/a>/);
    assert.match(launcher, /<a data-screen href="plan\.html">Plan<\/a>/);

    const manifest = JSON.parse(readFileSync(path.join(f.out, "manifest.webmanifest"), "utf8"));
    assert.equal(manifest.start_url, `./${SHELL_PAGE}`);
    assert.equal(manifest.scope, "./");
    assert.equal(manifest.display, "standalone");
    assert.ok(existsSync(path.join(f.out, "proto-shell.css")));
    assert.match(readFileSync(path.join(f.out, "index.html"), "utf8"), new RegExp(SHELL_PAGE));
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("a single-file mockup gets no launcher and starts at that file", () => {
  const f = fixture({ "app.html": page("App") });
  try {
    const r = wrap({ src: f.src, out: f.out, name: "Solo" });
    assert.equal(r.single, true);
    assert.equal(r.startPage, "app.html");
    assert.equal(existsSync(path.join(f.out, SHELL_PAGE)), false);
    assert.match(readFileSync(path.join(f.out, "app.html"), "utf8"), /"single":true/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("each target writes its own host files, and a re-wrap does not inject twice", () => {
  const f = fixture({ "a.html": page("A"), "b.html": page("B") });
  try {
    wrap({ src: f.src, out: f.out, target: "cloudflare" });
    assert.equal(readFileSync(path.join(f.out, "_headers"), "utf8"), "/*\n  Cache-Control: no-store\n");
    assert.equal(existsSync(path.join(f.out, ".nojekyll")), false);

    wrap({ src: f.src, out: f.out, target: "pages" });
    assert.ok(existsSync(path.join(f.out, ".nojekyll")));
    assert.equal(existsSync(path.join(f.out, "_headers")), false);
    assert.equal(readFileSync(path.join(f.out, "a.html"), "utf8").match(/proto-shell\.js/g).length, 1);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("wrap refuses unsafe output folders and bad options", () => {
  const f = fixture({ "a.html": page("A") });
  try {
    assert.throws(() => wrap({ src: f.src, out: path.join(f.src, "out") }), /must not be inside/);
    mkdirSync(f.out);
    writeFileSync(path.join(f.out, "keep.txt"), "mine");
    assert.throws(() => wrap({ src: f.src, out: f.out }), /Refusing to overwrite/);
    assert.equal(readFileSync(path.join(f.out, "keep.txt"), "utf8"), "mine");
    assert.throws(() => wrap({ src: f.src, out: path.join(f.root, "o2"), target: "ftp" }), /--target/);
    assert.throws(() => wrap({ src: f.src, out: path.join(f.root, "o3"), frame: ".phone" }), /--design-width/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("injectShell works on a document without head or body tags", () => {
  const html = injectShell("<p>hi</p>", { name: "X", bg: "#fff", ink: "#111", hide: [] }, "v1", true);
  assert.match(html, /^<head>.*status-bar-style" content="default"/);
  assert.match(html, /proto-shell\.js\?v=v1"><\/script>$/);
});

test("the server sends no-store, serves files, and blocks paths outside the root", async () => {
  const f = fixture({ "a.html": page("A") });
  const server = createServer(f.src);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const get = (p) => new Promise((resolve, reject) => {
    http.get({ host: "127.0.0.1", port, path: p }, (res) => {
      let body = "";
      res.on("data", (c) => { body += c; });
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body }));
    }).on("error", reject);
  });
  try {
    const ok = await get("/a.html?v=1");
    assert.equal(ok.status, 200);
    assert.equal(ok.headers["cache-control"], "no-store, max-age=0");
    assert.match(ok.headers["content-type"], /text\/html/);
    assert.match(ok.body, /class="phone"/);
    assert.equal((await get("/missing.html")).status, 404);
    assert.notEqual((await get("/..%2f..%2fetc/passwd")).status, 200);
  } finally {
    server.close();
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("deploy scripts are dry runs without --yes and build the expected plan", () => {
  const f = fixture({ "a.html": page("A"), "b.html": page("B") });
  try {
    wrap({ src: f.src, out: f.out, target: "cloudflare" });
    const cf = deployCloudflare({ dir: f.out, project: "demo-proto" });
    assert.equal(cf.dryRun, true);
    assert.equal(cf.expectedUrl, "https://demo-proto.pages.dev/");
    assert.equal(cf.publishes.files > 0, true);
    assert.deepEqual(cloudflareCommand({ dir: f.out, project: "demo-proto", npx: true }).slice(0, 5), ["npx", "--yes", "wrangler", "pages", "deploy"]);
    assert.throws(() => deployCloudflare({ dir: f.out, project: "Bad Name" }), /--project/);

    const gp = deployPages({ dir: f.out, repo: "octo/app", dest: "prototype", branch: "gh-pages" });
    assert.equal(gp.dryRun, true);
    assert.equal(gp.url, "https://octo.github.io/app/prototype/");
    assert.equal(pagesUrl("octo/octo.github.io", "."), "https://octo.github.io/");
    assert.throws(() => deployPages({ dir: f.out, repo: "octo/app", dest: "../x", branch: "gh-pages" }), /--dest/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("--screens-dir wraps screens in a sub-folder and keeps the sibling files they load", () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "prototype-test-"));
  const src = path.join(root, "design");
  const out = path.join(root, "out");
  try {
    for (const d of ["app", "assets", "old"]) mkdirSync(path.join(src, d), { recursive: true });
    writeFileSync(path.join(src, "app", "home.html"), page("Home"));
    writeFileSync(path.join(src, "app", "plan.html"), page("Plan"));
    writeFileSync(path.join(src, "assets", "photo.jpg"), "jpg");
    writeFileSync(path.join(src, "old", "draft.html"), page("Draft"));

    const r = wrap({ src, out, screensDir: "app", only: ["app", "assets"], target: "cloudflare" });
    assert.equal(r.startPage, `app/${SHELL_PAGE}`);
    assert.deepEqual(r.topLevel, [".prototype-wrap", "_headers", "app", "assets", "index.html"]);
    assert.ok(existsSync(path.join(out, "assets", "photo.jpg")));
    assert.ok(existsSync(path.join(out, "app", "manifest.webmanifest")));
    assert.match(readFileSync(path.join(out, "index.html"), "utf8"), new RegExp(`app/${SHELL_PAGE}`));
    assert.throws(() => wrap({ src, out: path.join(root, "o2"), screensDir: "../x" }), /--screens-dir/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
