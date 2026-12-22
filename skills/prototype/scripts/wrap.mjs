#!/usr/bin/env node
// Wrap a folder of HTML mockups into an installable home-screen prototype.
// The source folder is never modified: everything is written to a copy under --out.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHELL_DIR = path.join(__dirname, "shell");
const MARKER = ".prototype-wrap";
export const SHELL_PAGE = "proto.html";
export const TARGETS = ["tailscale", "pages", "cloudflare"];

const HELP = `Usage: node wrap.mjs --src <mockup dir> --out <output dir> [options]

  --name <text>            App name shown on the home screen and in the top bar (default: folder name)
  --target <t>             tailscale | pages | cloudflare (default: tailscale)
  --logo <path>            Logo image, relative to --src, shown in the top bar
  --icon <png>             Square PNG, relative to --src, used as the home-screen icon
  --bg <color>             Page/top-bar background (default: #ffffff)
  --ink <color>            Top-bar text color (default: #111111)
  --frame <selector>       Element that draws the phone frame; it is scaled to the device
  --design-width <px>      Width the mockup was drawn at (needed with --frame)
  --design-height <px>     Height of the mockup content, excluding any fake status bar
  --hide <selectors>       Comma-separated selectors to remove from layout (fake status bar)
  --css <css>              Extra CSS for the wrapped pages, e.g. to make a fake home indicator invisible
                           while keeping the space it reserves: ".homebar:after{visibility:hidden}"
  --screens-file <json>    [{ "href": "home.html?screen=1", "label": "Home", "group": "Day" }, ...]
  --exclude <names>        Comma-separated file or folder names not to copy
  --screens-dir <rel>      Folder inside --src that holds the HTML screens (default: .). Use it when the
                           screens load files from a sibling folder, e.g. --src design --screens-dir app
  --only <names>           Comma-separated top-level names of --src to copy (default: everything)
  --back-label <text>      Label of the "back to list" link (default: ‹ 목록)
`;

export function parseArgs(argv) {
  const o = { target: "tailscale", bg: "#ffffff", ink: "#111111", hide: [], exclude: [] };
  const map = {
    "--src": "src", "--out": "out", "--name": "name", "--target": "target", "--logo": "logo", "--icon": "icon",
    "--bg": "bg", "--ink": "ink", "--frame": "frame", "--design-width": "designW", "--design-height": "designH",
    "--screens-file": "screensFile", "--back-label": "backLabel", "--css": "css", "--screens-dir": "screensDir",
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--hide" && argv[i + 1]) o.hide = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--exclude" && argv[i + 1]) o.exclude = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--only" && argv[i + 1]) o.only = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (map[a] && argv[i + 1] !== undefined) o[map[a]] = argv[++i];
    else throw new Error(`Unknown or incomplete option: ${a}`);
  }
  for (const k of ["designW", "designH"]) if (o[k] !== undefined) o[k] = Number(o[k]);
  return o;
}

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function titleOf(html, fallback) {
  const m = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return (m && m[1].trim()) || fallback;
}

/** HTML files directly under the source folder, sorted. */
export function listScreens(srcDir, exclude = []) {
  return readdirSync(srcDir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.toLowerCase().endsWith(".html") && !exclude.includes(e.name) && e.name !== SHELL_PAGE)
    .map((e) => e.name)
    .sort();
}

function headTags(o, version) {
  const tags = [
    `<link rel="manifest" href="manifest.webmanifest">`,
    `<meta name="apple-mobile-web-app-capable" content="yes">`,
    `<meta name="mobile-web-app-capable" content="yes">`,
    // "default", never "black-translucent": with black-translucent iOS draws its blur over the page header.
    `<meta name="apple-mobile-web-app-status-bar-style" content="default">`,
    `<meta name="apple-mobile-web-app-title" content="${escapeHtml(o.name)}">`,
    `<meta name="theme-color" content="${escapeHtml(o.bg)}">`,
  ];
  if (o.icon) tags.push(`<link rel="apple-touch-icon" href="proto-icon.png">`);
  tags.push(`<link rel="stylesheet" href="proto-shell.css?v=${version}">`);
  return tags.join("");
}

function configScript(o, single) {
  const cfg = {
    bar: 44, name: o.name, bg: o.bg, ink: o.ink, logo: o.logo || null, shell: SHELL_PAGE, single,
    frame: o.frame || null, designW: o.designW || null, designH: o.designH || null, hide: o.hide,
    backLabel: o.backLabel || null, css: o.css || null,
  };
  return `<script>window.__PROTO=${JSON.stringify(cfg).replace(/</g, "\\u003c")}</script>`;
}

/** Inject the shell into one HTML document. Removes any black-translucent status bar tag it finds. */
export function injectShell(html, o, version, single) {
  let out = html.replace(/<meta[^>]+apple-mobile-web-app-status-bar-style[^>]*>/gi, "");
  const head = headTags(o, version);
  const tail = `${configScript(o, single)}<script src="proto-shell.js?v=${version}"></script>`;
  out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${head}</head>`) : `<head>${head}</head>${out}`;
  out = /<\/body>/i.test(out) ? out.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${tail}</body>`) : `${out}${tail}`;
  return out;
}

function launcherHtml(o, entries, version) {
  let body = "";
  let group;
  for (const e of entries) {
    if (e.group && e.group !== group) { group = e.group; body += `<h2>${escapeHtml(group)}</h2>`; }
    body += `<a data-screen href="${escapeHtml(e.href)}">${escapeHtml(e.label)}</a>`;
  }
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(o.name)}</title>` +
    `<style>body{background:${escapeHtml(o.bg)};color:${escapeHtml(o.ink)}}</style></head><body><main class="proto-list">${body}</main></body></html>`;
}

/** Wrap the mockups. Returns a summary used by the CLI and the tests. */
export function wrap(opts) {
  const o = { target: "tailscale", bg: "#ffffff", ink: "#111111", hide: [], exclude: [], ...opts };
  if (!o.src || !o.out) throw new Error("--src and --out are required");
  if (!TARGETS.includes(o.target)) throw new Error(`--target must be one of: ${TARGETS.join(", ")}`);
  const src = path.resolve(o.src);
  const out = path.resolve(o.out);
  if (!existsSync(src) || !statSync(src).isDirectory()) throw new Error(`Source folder not found: ${src}`);
  if (out === src || out.startsWith(src + path.sep)) throw new Error("--out must not be inside --src (the source is never modified)");
  const sub = (o.screensDir || ".").replace(/\\/g, "/").replace(/^\.\/+|\/+$/g, "") || ".";
  if (sub.split("/").includes("..") || path.isAbsolute(sub)) throw new Error("--screens-dir must be a folder inside --src");
  const srcPages = path.join(src, sub);
  if (!existsSync(srcPages) || !statSync(srcPages).isDirectory()) throw new Error(`--screens-dir not found in source: ${sub}`);
  o.name = o.name || path.basename(srcPages);
  for (const k of ["logo", "icon"]) if (o[k] && !existsSync(path.join(srcPages, o[k]))) throw new Error(`--${k} not found in the screens folder: ${o[k]}`);
  if (o.frame && !o.designW) throw new Error("--frame needs --design-width");

  // Only replace an output folder this script created earlier.
  if (existsSync(out)) {
    const empty = readdirSync(out).length === 0;
    if (!empty && !existsSync(path.join(out, MARKER))) throw new Error(`Refusing to overwrite ${out}: it was not created by wrap.mjs`);
    rmSync(out, { recursive: true, force: true });
  }
  mkdirSync(out, { recursive: true });
  const topLevel = (p) => path.relative(src, p).split(path.sep)[0];
  cpSync(src, out, {
    recursive: true,
    filter: (p) => p === src || (!o.exclude.includes(path.basename(p)) && path.basename(p) !== ".git" && (!o.only || o.only.includes(topLevel(p)))),
  });
  const pages = path.join(out, sub);
  if (!existsSync(pages)) throw new Error(`--only left out the screens folder: ${sub}`);
  writeFileSync(path.join(out, MARKER), "created by prototype/scripts/wrap.mjs\n");

  const version = Date.now().toString(36);
  const screens = listScreens(pages, o.exclude);
  if (screens.length === 0) throw new Error(`No .html files directly under ${srcPages}`);
  const single = screens.length === 1 && !o.screensFile;

  for (const name of screens) {
    const p = path.join(pages, name);
    writeFileSync(p, injectShell(readFileSync(p, "utf8"), o, version, single));
  }

  let entries = screens.map((name) => ({ href: name, label: titleOf(readFileSync(path.join(srcPages, name), "utf8"), name) }));
  if (o.screensFile) entries = JSON.parse(readFileSync(path.resolve(o.screensFile), "utf8"));
  const startPage = single ? screens[0] : SHELL_PAGE;
  if (!single) writeFileSync(path.join(pages, SHELL_PAGE), injectShell(launcherHtml(o, entries, version), o, version, false));
  const startUrl = sub === "." ? startPage : `${sub}/${startPage}`;
  if (!existsSync(path.join(out, "index.html"))) {
    writeFileSync(path.join(out, "index.html"), `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${startUrl}"><a href="${startUrl}">${escapeHtml(o.name)}</a>`);
  }

  cpSync(path.join(SHELL_DIR, "pwa.js"), path.join(pages, "proto-shell.js"));
  cpSync(path.join(SHELL_DIR, "pwa.css"), path.join(pages, "proto-shell.css"));
  if (o.icon) cpSync(path.join(srcPages, o.icon), path.join(pages, "proto-icon.png"));
  // Relative start_url and scope so the same output works at a domain root and under /<repo>/ on GitHub Pages.
  const manifest = {
    name: o.name, short_name: o.name, start_url: `./${startPage}`, scope: "./", display: "standalone",
    background_color: o.bg, theme_color: o.bg,
    icons: o.icon ? [{ src: "proto-icon.png", sizes: "512x512", type: "image/png", purpose: "any" }] : [],
  };
  writeFileSync(path.join(pages, "manifest.webmanifest"), `${JSON.stringify(manifest, null, 2)}\n`);

  if (o.target === "cloudflare") writeFileSync(path.join(out, "_headers"), "/*\n  Cache-Control: no-store\n");
  if (o.target === "pages") writeFileSync(path.join(out, ".nojekyll"), "");

  // What a public deploy would publish: everything under `out`.
  const published = readdirSync(out, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;
  return { out, target: o.target, version, single, startPage: startUrl, screens, entries: entries.length, publishedFiles: published, topLevel: readdirSync(out).sort() };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const o = parseArgs(process.argv.slice(2));
    if (o.help) { process.stdout.write(HELP); process.exit(0); }
    console.log(JSON.stringify(wrap(o), null, 2));
  } catch (err) {
    console.error(`wrap: ${err.message}`);
    process.exit(1);
  }
}
