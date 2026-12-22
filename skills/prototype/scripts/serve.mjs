#!/usr/bin/env node
// Static server for a wrapped prototype. Every response is sent with "Cache-Control: no-store"
// so a phone never keeps an old screen. Use --detach to keep it running after the command returns.
import { execFileSync, spawn } from "node:child_process";
import { createReadStream, existsSync, openSync, statSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".webp": "image/webp", ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf",
  ".pdf": "application/pdf", ".mp4": "video/mp4", ".txt": "text/plain; charset=utf-8",
};

const HELP = `Usage: node serve.mjs --root <wrapped dir> [--port 8788] [--host <ip> | --tailscale] [--detach] [--log <file>]

  --tailscale   Bind to this machine's Tailscale IPv4 address (private to your tailnet)
  --detach      Start in the background and print the process id
`;

export function parseArgs(argv) {
  const o = { port: 8788, host: "127.0.0.1" };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--tailscale") o.tailscale = true;
    else if (a === "--detach") o.detach = true;
    else if (a === "--root" && argv[i + 1]) o.root = argv[++i];
    else if (a === "--port" && argv[i + 1]) o.port = Number(argv[++i]);
    else if (a === "--host" && argv[i + 1]) o.host = argv[++i];
    else if (a === "--log" && argv[i + 1]) o.log = argv[++i];
    else throw new Error(`Unknown or incomplete option: ${a}`);
  }
  return o;
}

/** This machine's Tailscale IPv4 address, from the tailscale CLI. */
export function tailscaleIp() {
  const candidates = ["tailscale", "/Applications/Tailscale.app/Contents/MacOS/Tailscale"];
  for (const bin of candidates) {
    try {
      const ip = execFileSync(bin, ["ip", "-4"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim().split(/\r?\n/)[0];
      if (ip) return ip;
    } catch { /* try the next candidate */ }
  }
  throw new Error("Could not read the Tailscale address. Is Tailscale installed and connected? (tried: tailscale ip -4)");
}

export function createServer(root) {
  const base = path.resolve(root);
  return http.createServer((req, res) => {
    const headers = { "Cache-Control": "no-store, max-age=0" };
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { rel = "/"; }
    let file = path.join(base, rel);
    if (file !== base && !file.startsWith(base + path.sep)) { res.writeHead(403, headers).end("Forbidden"); return; }
    if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404, headers).end("Not found"); return; }
    headers["Content-Type"] = MIME[path.extname(file).toLowerCase()] || "application/octet-stream";
    headers["Content-Length"] = statSync(file).size;
    res.writeHead(200, headers);
    if (req.method === "HEAD") { res.end(); return; }
    createReadStream(file).pipe(res);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const o = parseArgs(process.argv.slice(2));
    if (o.help) { process.stdout.write(HELP); process.exit(0); }
    if (!o.root || !existsSync(o.root)) throw new Error("--root must be an existing folder");
    const host = o.tailscale ? tailscaleIp() : o.host;
    if (o.detach) {
      const log = o.log || path.join(os.tmpdir(), `prototype-serve-${o.port}.log`);
      const fd = openSync(log, "a");
      const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "--root", path.resolve(o.root), "--port", String(o.port), "--host", host],
        { detached: true, stdio: ["ignore", fd, fd] });
      child.unref();
      console.log(JSON.stringify({ pid: child.pid, url: `http://${host}:${o.port}/`, log }, null, 2));
      process.exit(0);
    }
    createServer(o.root).listen(o.port, host, () => console.log(`serving ${path.resolve(o.root)} at http://${host}:${o.port}/`));
  } catch (err) {
    console.error(`serve: ${err.message}`);
    process.exit(1);
  }
}
