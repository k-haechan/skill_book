#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SKILLS_ROOT = path.resolve(__dirname, "..", "skills");

export function discoverSkills(skillsRoot = SKILLS_ROOT) {
  if (!existsSync(skillsRoot)) return [];
  return readdirSync(skillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(path.join(skillsRoot, entry.name, "SKILL.md")))
    .map((entry) => entry.name)
    .sort();
}

export function resolveTargetDir(target) {
  if (!target || target === "global-agents") {
    return path.join(os.homedir(), ".agents", "skills");
  }
  if (target === "global-gemini") {
    return path.join(os.homedir(), ".gemini", "config", "skills");
  }
  const resolved = path.resolve(target);
  if (path.basename(resolved).toLowerCase() === "skills") {
    return resolved;
  }
  return path.join(resolved, ".agents", "skills");
}

function parseCliArgs(argv) {
  const opts = {
    target: "global-agents",
    dryRun: false,
    force: false,
    skills: null,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--force") {
      opts.force = true;
    } else if (arg === "--target" && argv[i + 1]) {
      opts.target = argv[++i];
    } else if (arg === "--skills" && argv[i + 1]) {
      opts.skills = argv[++i]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg === "--help" || arg === "-h") {
      opts.help = true;
    }
  }

  return opts;
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(
      [
        "Usage: node scripts/install-skills.mjs [options]",
        "",
        "Options:",
        "  --target <dest>       global-agents (~/.agents/skills), global-gemini (~/.gemini/config/skills),",
        "                        or a target project directory (installs into <dir>/.agents/skills)",
        "  --skills <a,b>        Comma-separated subset of skills to install (default: all)",
        "  --force               Overwrite existing installed skill folders",
        "  --dry-run             Show planned copy operations without writing files",
      ].join("\n")
    );
    return;
  }

  const available = discoverSkills(SKILLS_ROOT);
  const selected = opts.skills ?? available;
  for (const name of selected) {
    if (!available.includes(name)) {
      console.error(`Error: Unknown skill "${name}". Available skills: ${available.join(", ")}`);
      process.exit(1);
    }
  }

  const targetDir = resolveTargetDir(opts.target);
  console.log(
    `${opts.dryRun ? "[DRY-RUN] " : ""}Installing ${selected.length} skill(s) into ${targetDir}`
  );

  if (!opts.dryRun) {
    mkdirSync(targetDir, { recursive: true });
  }

  for (const name of selected) {
    const src = path.join(SKILLS_ROOT, name);
    const dest = path.join(targetDir, name);
    const alreadyExists = existsSync(dest);

    if (alreadyExists && !opts.force) {
      console.log(`  [SKIP] ${name} already exists at ${dest} (pass --force to overwrite)`);
      continue;
    }

    if (opts.dryRun) {
      console.log(`  [COPY] ${src} -> ${dest}${alreadyExists ? " (overwrite)" : ""}`);
    } else {
      cpSync(src, dest, { recursive: true, force: true });
      console.log(`  [OK]   ${name} -> ${dest}`);
    }
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main();
}
