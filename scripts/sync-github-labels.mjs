#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_LABELS_FILE = path.resolve(__dirname, "..", "templates", "github", "labels.json");

export function loadLabels(labelsFile = DEFAULT_LABELS_FILE) {
  const raw = readFileSync(labelsFile, "utf8");
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error(`Labels file must contain a non-empty JSON array: ${labelsFile}`);
  }
  for (const label of parsed) {
    if (!label.name || !label.color || !label.description) {
      throw new Error(`Invalid label entry in ${labelsFile}: ${JSON.stringify(label)}`);
    }
    if (!/^[0-9a-fA-F]{6}$/.test(label.color)) {
      throw new Error(`Invalid hex color "${label.color}" for label "${label.name}". Expected 6 hex digits.`);
    }
  }
  return parsed;
}

export function buildGhArgs(label, repo) {
  const args = [
    "label",
    "create",
    label.name,
    "--color",
    label.color,
    "--description",
    label.description,
    "--force",
  ];
  if (repo) {
    args.push("--repo", repo);
  }
  return args;
}

function parseCliArgs(argv) {
  const opts = {
    repo: null,
    dryRun: false,
    labelsFile: DEFAULT_LABELS_FILE,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--repo" && argv[i + 1]) {
      opts.repo = argv[++i];
    } else if (arg === "--labels-file" && argv[i + 1]) {
      opts.labelsFile = path.resolve(argv[++i]);
    } else if (arg === "--help" || arg === "-h") {
      opts.help = true;
    }
  }

  return opts;
}

function formatCommand(args) {
  return ["gh", ...args.map((a) => (/\s/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a))].join(" ");
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(
      [
        "Usage: node scripts/sync-github-labels.mjs [options]",
        "",
        "Options:",
        "  --repo <owner/repo>   Target GitHub repository (defaults to current git repo)",
        "  --labels-file <path>  Path to labels JSON (default: templates/github/labels.json)",
        "  --dry-run             Print gh commands without modifying GitHub",
      ].join("\n")
    );
    return;
  }

  const labels = loadLabels(opts.labelsFile);

  if (!opts.dryRun) {
    try {
      execFileSync("gh", ["--version"], { stdio: "ignore" });
    } catch {
      console.error("Error: GitHub CLI (`gh`) is not installed or not on PATH.");
      process.exit(1);
    }
  }

  const targetDesc = opts.repo ?? "(current git repository)";
  console.log(
    `${opts.dryRun ? "[DRY-RUN] " : ""}Syncing ${labels.length} Ship/Show/Ask labels to ${targetDesc}...`
  );

  for (const label of labels) {
    const args = buildGhArgs(label, opts.repo);
    if (opts.dryRun) {
      console.log(`  ${formatCommand(args)}`);
    } else {
      console.log(`  -> ${label.name} (#${label.color})`);
      execFileSync("gh", args, { stdio: "inherit" });
    }
  }

  console.log(opts.dryRun ? "Dry-run complete. Re-run without --dry-run to apply." : "Label sync complete.");
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main();
}
