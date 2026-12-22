#!/usr/bin/env node
// Upload a wrapped prototype to Cloudflare Pages with wrangler (direct upload).
// Publishing makes the prototype public. Without --yes this only prints what it would do.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const HELP = `Usage: node deploy-cloudflare.mjs --dir <wrapped dir> --project <name> [--npx] [--yes]

  --project <name>  Cloudflare Pages project name (lowercase letters, digits, dashes)
  --npx             Run wrangler through npx when it is not installed
  --yes             Actually upload. Without it this is a dry run.
`;

/** What is in the folder that would become public. */
export function contents(dir) {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile());
  return { files: files.length, topLevel: readdirSync(dir).sort() };
}

export function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--yes") o.yes = true;
    else if (a === "--npx") o.npx = true;
    else if (a === "--dir" && argv[i + 1]) o.dir = argv[++i];
    else if (a === "--project" && argv[i + 1]) o.project = argv[++i];
    else throw new Error(`Unknown or incomplete option: ${a}`);
  }
  return o;
}

export function validate(o) {
  if (!o.dir || !existsSync(o.dir)) throw new Error("--dir must be an existing wrapped folder");
  if (!o.project || !/^[a-z0-9][a-z0-9-]{0,57}$/.test(o.project)) throw new Error("--project must be lowercase letters, digits and dashes");
  if (!existsSync(path.join(o.dir, "_headers"))) throw new Error("No _headers file: wrap with --target cloudflare first");
}

/** The command that will be run, as [program, ...args]. */
export function command(o) {
  const args = ["pages", "deploy", path.resolve(o.dir), `--project-name=${o.project}`];
  return o.npx ? ["npx", "--yes", "wrangler", ...args] : ["wrangler", ...args];
}

export function deploy(o) {
  validate(o);
  const cmd = command(o);
  // expectedUrl is the usual address for a project of this name; read the real one from wrangler's output.
  const plan = { project: o.project, command: cmd.join(" "), expectedUrl: `https://${o.project}.pages.dev/`, public: true, publishes: contents(o.dir) };
  if (!o.yes) return { ...plan, dryRun: true };
  // shell:true on Windows so the wrangler.cmd / npx.cmd shims resolve.
  const r = spawnSync(cmd[0], cmd.slice(1), { stdio: "inherit", shell: process.platform === "win32" });
  if (r.error && r.error.code === "ENOENT") throw new Error("wrangler was not found. Install it, or pass --npx.");
  if (r.status !== 0) throw new Error(`wrangler exited with status ${r.status}`);
  return plan;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const o = parseArgs(process.argv.slice(2));
    if (o.help) { process.stdout.write(HELP); process.exit(0); }
    console.log(JSON.stringify(deploy(o), null, 2));
  } catch (err) {
    console.error(`deploy-cloudflare: ${err.message}`);
    process.exit(1);
  }
}
