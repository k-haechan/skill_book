#!/usr/bin/env node
// Publish a wrapped prototype to the gh-pages branch of a GitHub repository.
// Publishing makes the prototype public. Without --yes this only prints what it would do.
// It never force-pushes: an existing gh-pages branch is cloned, one sub-folder is replaced, and a commit is added.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const HELP = `Usage: node deploy-pages.mjs --dir <wrapped dir> --repo <owner/name> [--dest prototype] [--branch gh-pages] [--yes]

  --dest <folder>   Folder inside the branch that is replaced (default: prototype). Other content is kept.
  --yes             Actually publish. Without it this is a dry run.
`;

/** What is in the folder that would become public. */
export function contents(dir) {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile());
  return { files: files.length, topLevel: readdirSync(dir).sort() };
}

export function parseArgs(argv) {
  const o = { dest: "prototype", branch: "gh-pages" };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--yes") o.yes = true;
    else if (a === "--dir" && argv[i + 1]) o.dir = argv[++i];
    else if (a === "--repo" && argv[i + 1]) o.repo = argv[++i];
    else if (a === "--dest" && argv[i + 1]) o.dest = argv[++i];
    else if (a === "--branch" && argv[i + 1]) o.branch = argv[++i];
    else throw new Error(`Unknown or incomplete option: ${a}`);
  }
  return o;
}

/** Public address of a project site. */
export function pagesUrl(repo, dest) {
  const [owner, name] = repo.split("/");
  const root = name.toLowerCase() === `${owner.toLowerCase()}.github.io` ? `https://${owner}.github.io/` : `https://${owner}.github.io/${name}/`;
  return dest && dest !== "." ? `${root}${dest.replace(/^\/+|\/+$/g, "")}/` : root;
}

export function validate(o) {
  if (!o.dir || !existsSync(o.dir)) throw new Error("--dir must be an existing wrapped folder");
  if (!o.repo || !/^[\w.-]+\/[\w.-]+$/.test(o.repo)) throw new Error("--repo must look like owner/name");
  if (!/^[\w./-]+$/.test(o.dest) || o.dest.includes("..") || path.isAbsolute(o.dest)) throw new Error("--dest must be a plain relative folder name");
}

const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

export function deploy(o) {
  validate(o);
  const url = pagesUrl(o.repo, o.dest);
  const plan = { repo: o.repo, branch: o.branch, dest: o.dest, url, public: true, publishes: contents(o.dir) };
  if (!o.yes) return { ...plan, dryRun: true };

  const remote = `https://github.com/${o.repo}.git`;
  const tmp = mkdtempSync(path.join(os.tmpdir(), "prototype-pages-"));
  try {
    const hasBranch = run("git", ["ls-remote", "--heads", remote, o.branch]).length > 0;
    if (hasBranch) run("git", ["clone", "--depth", "1", "--branch", o.branch, remote, tmp]);
    else {
      run("git", ["init", "-q"], tmp);
      run("git", ["checkout", "-q", "--orphan", o.branch], tmp);
      run("git", ["remote", "add", "origin", remote], tmp);
    }
    const target = path.join(tmp, o.dest);
    rmSync(target, { recursive: true, force: true });
    cpSync(path.resolve(o.dir), target, { recursive: true });
    // GitHub Pages skips files that start with "_" unless .nojekyll is at the branch root.
    writeFileSync(path.join(tmp, ".nojekyll"), "");
    run("git", ["add", "-A"], tmp);
    if (run("git", ["status", "--porcelain"], tmp) === "") return { ...plan, changed: false };
    run("git", ["commit", "-q", "-m", `prototype: publish ${o.dest}`], tmp);
    run("git", ["push", "origin", `HEAD:${o.branch}`], tmp);
    // Turn Pages on for the branch. Fails harmlessly when it is already on.
    try { run("gh", ["api", `repos/${o.repo}/pages`, "-X", "POST", "-f", `source[branch]=${o.branch}`, "-f", "source[path]=/"]); } catch { /* already enabled, or not permitted */ }
    return { ...plan, changed: true };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const o = parseArgs(process.argv.slice(2));
    if (o.help) { process.stdout.write(HELP); process.exit(0); }
    console.log(JSON.stringify(deploy(o), null, 2));
  } catch (err) {
    console.error(`deploy-pages: ${err.stderr || err.message}`);
    process.exit(1);
  }
}
