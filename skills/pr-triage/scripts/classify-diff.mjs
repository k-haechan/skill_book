#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const DEFAULT_MAX_LINES = 400;
export const VALID_STAGES = new Set(["explore", "build", "harden"]);

export const ASK_PATTERNS = [
  "**/migrations/**",
  "**/migration/**",
  "**/prisma/schema.prisma",
  "**/drizzle/**",
  "**/schema.sql",
  "**/auth/**",
  "**/authentication/**",
  "**/authorization/**",
  "**/security/**",
  "**/permissions/**",
  "**/payment/**",
  "**/payments/**",
  "**/billing/**",
  "**/checkout/**",
  "**/ledger/**",
  "infra/**",
  "**/infra/**",
  "terraform/**",
  "**/*.tf",
  ".github/workflows/**",
  "**/contracts/**",
  "**/openapi*.{yml,yaml,json}",
  "**/swagger*.{yml,yaml,json}",
];

export const SHIP_PATTERNS = [
  "docs/**",
  "**/*.md",
  "**/*.mdx",
  "**/*.test.*",
  "**/*.spec.*",
  "**/__tests__/**",
  "**/__mocks__/**",
  "**/*.stories.*",
  "**/*.css",
  "**/*.scss",
  "**/locales/**",
  "**/i18n/**",
  ".vscode/**",
  ".editorconfig",
  ".gitignore",
];

export const IGNORED_SIZE_PATTERNS = [
  "**/package-lock.json",
  "package-lock.json",
  "**/pnpm-lock.yaml",
  "pnpm-lock.yaml",
  "**/yarn.lock",
  "yarn.lock",
  "**/bun.lock",
  "**/bun.lockb",
  "bun.lock",
  "bun.lockb",
  "**/Cargo.lock",
  "Cargo.lock",
  "**/go.sum",
  "go.sum",
  "**/poetry.lock",
  "poetry.lock",
  "**/Gemfile.lock",
  "Gemfile.lock",
  "**/*.snap",
  "**/*.generated.*",
  "**/*.gen.*",
  "**/generated/**",
  "dist/**",
  "build/**",
  ".next/**",
  "coverage/**",
  "**/*.min.js",
  "**/*.min.css",
];

/**
 * Normalize file path to POSIX forward slashes without leading "./".
 */
export function normalizePath(filePath) {
  return String(filePath ?? "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.\//, "");
}

/**
 * Convert a glob pattern (supporting **, *, ?, and {a,b} braces) to a RegExp.
 */
export function globToRegExp(glob) {
  const pattern = normalizePath(glob);
  let regex = "^";
  let i = 0;

  while (i < pattern.length) {
    const ch = pattern[i];

    if (ch === "*") {
      if (pattern[i + 1] === "*") {
        if (pattern[i + 2] === "/") {
          regex += "(?:.+/)?";
          i += 3;
        } else {
          regex += ".*";
          i += 2;
        }
      } else {
        regex += "[^/]*";
        i += 1;
      }
    } else if (ch === "?") {
      regex += "[^/]";
      i += 1;
    } else if (ch === "{") {
      const closeIdx = pattern.indexOf("}", i);
      if (closeIdx !== -1) {
        const options = pattern
          .slice(i + 1, closeIdx)
          .split(",")
          .map((opt) => opt.replace(/[.+^$|()[\]\\]/g, "\\$&"));
        regex += `(?:${options.join("|")})`;
        i = closeIdx + 1;
      } else {
        regex += "\\{";
        i += 1;
      }
    } else if (/[.+^$|()[\]\\]/.test(ch)) {
      regex += `\\${ch}`;
      i += 1;
    } else {
      regex += ch;
      i += 1;
    }
  }

  regex += "$";
  return new RegExp(regex, "i");
}

export function matchesAnyPattern(filePath, patterns) {
  const normalized = normalizePath(filePath);
  return patterns.some((pattern) => globToRegExp(pattern).test(normalized));
}

export function isIgnoredForSize(filePath, extraIgnored = []) {
  return matchesAnyPattern(filePath, [...IGNORED_SIZE_PATTERNS, ...extraIgnored]);
}

/**
 * Resolve git rename syntax in --numstat paths:
 *  - "old.ts => new.ts" -> "new.ts"
 *  - "src/{old => new}/index.ts" -> "src/new/index.ts"
 */
export function resolveNumstatPath(rawPath) {
  const trimmed = rawPath.trim();
  const braceMatch = trimmed.match(/^(.*)\{[^}]*=>\s*([^}]*)\}(.*)$/);
  if (braceMatch) {
    const joined = `${braceMatch[1]}${braceMatch[2]}${braceMatch[3]}`.replace(/\/+/g, "/");
    return normalizePath(joined);
  }
  const arrowParts = trimmed.split(" => ");
  if (arrowParts.length === 2) {
    return normalizePath(arrowParts[1]);
  }
  return normalizePath(trimmed);
}

/**
 * Parse output from `git diff --numstat`.
 * Returns array of { path, added, deleted, binary }.
 */
export function parseNumstat(output) {
  if (!output || !output.trim()) return [];
  const files = [];

  for (const line of output.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const parts = line.split("\t");
    if (parts.length < 3) continue;

    const [addedRaw, deletedRaw, ...rest] = parts;
    const rawPath = rest.join("\t");
    const binary = addedRaw === "-" || deletedRaw === "-";
    const added = binary ? 0 : Number.parseInt(addedRaw, 10) || 0;
    const deleted = binary ? 0 : Number.parseInt(deletedRaw, 10) || 0;

    files.push({
      path: resolveNumstatPath(rawPath),
      added,
      deleted,
      binary,
    });
  }

  return files;
}

/**
 * Classify a list of changed file entries into Ship / Show / Ask and size:xl.
 * Priority: review:ask > review:show > review:ship.
 */
export function classifyFiles(files, options = {}) {
  const stage = (options.stage ?? "build").toLowerCase();
  if (!VALID_STAGES.has(stage)) {
    throw new Error(`Invalid stage "${stage}". Expected one of: explore, build, harden.`);
  }

  const maxLines = Number.isFinite(options.maxLines) ? options.maxLines : DEFAULT_MAX_LINES;
  const askPatterns = [...ASK_PATTERNS, ...(options.extraAskPatterns ?? [])];
  const shipPatterns = [...SHIP_PATTERNS, ...(options.extraShipPatterns ?? [])];
  const ignoredPatterns = options.extraIgnoredPatterns ?? [];

  const askMatches = [];
  const shipMatches = [];
  const defaultMatches = [];
  const ignoredSizeFiles = [];

  let countedLines = 0;
  let ignoredLines = 0;

  for (const file of files) {
    const normalizedPath = normalizePath(file.path);
    const lineDelta = (file.added ?? 0) + (file.deleted ?? 0);

    if (isIgnoredForSize(normalizedPath, ignoredPatterns)) {
      ignoredLines += lineDelta;
      ignoredSizeFiles.push(normalizedPath);
    } else {
      countedLines += lineDelta;
    }

    if (matchesAnyPattern(normalizedPath, askPatterns)) {
      askMatches.push(normalizedPath);
    } else if (matchesAnyPattern(normalizedPath, shipPatterns)) {
      shipMatches.push(normalizedPath);
    } else {
      defaultMatches.push(normalizedPath);
    }
  }

  let track = "review:show";
  let reason = "Standard feature or code change.";

  if (files.length === 0) {
    track = "review:ship";
    reason = "No changed files detected.";
  } else if (askMatches.length > 0) {
    track = "review:ask";
    reason = `High-risk sensitive paths matched (${askMatches.length} file(s)).`;
  } else if (defaultMatches.length === 0 && shipMatches.length > 0) {
    track = "review:ship";
    reason = "Only low-risk paths (docs, tests, styles, or config) changed.";
  } else if (stage === "explore") {
    track = "review:ship";
    reason = "Explore/MVP stage with no sensitive paths matched; fast-tracked to review:ship.";
  } else if (stage === "harden") {
    track = "review:ask";
    reason = "Harden/production-stabilization stage; non-trivial code changes escalated to review:ask.";
  } else {
    track = "review:show";
    reason = "Build stage standard change; self-review in Draft ([BLOCK]/[DEFER]) then merge.";
  }

  const isOversized = countedLines > maxLines;
  const labels = isOversized ? [track, "size:xl"] : [track];

  return {
    stage,
    track,
    labels,
    reason,
    fileCount: files.length,
    countedLines,
    ignoredLines,
    maxLines,
    splitRecommended: isOversized,
    askMatches,
    shipMatches,
    defaultMatches,
    ignoredSizeFiles,
  };
}

function parseCliArgs(argv) {
  const opts = {
    base: null,
    staged: false,
    stage: "build",
    maxLines: DEFAULT_MAX_LINES,
    json: false,
    cwd: process.cwd(),
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--staged") {
      opts.staged = true;
    } else if (arg === "--json") {
      opts.json = true;
    } else if (arg === "--base" && argv[i + 1]) {
      opts.base = argv[++i];
    } else if (arg === "--stage" && argv[i + 1]) {
      opts.stage = argv[++i];
    } else if (arg === "--max-lines" && argv[i + 1]) {
      opts.maxLines = Number.parseInt(argv[++i], 10);
    } else if (arg === "--cwd" && argv[i + 1]) {
      opts.cwd = argv[++i];
    } else if (arg === "--help" || arg === "-h") {
      opts.help = true;
    }
  }

  return opts;
}

function getGitDiffNumstat(opts) {
  const gitArgs = ["diff", "--numstat"];
  if (opts.staged) {
    gitArgs.push("--cached");
  } else if (opts.base) {
    gitArgs.push(`${opts.base}...HEAD`);
  } else {
    // Try origin/main, fallback to HEAD~1, fallback to working tree diff
    try {
      execFileSync("git", ["rev-parse", "--verify", "origin/main"], {
        cwd: opts.cwd,
        stdio: "ignore",
      });
      gitArgs.push("origin/main...HEAD");
    } catch {
      try {
        execFileSync("git", ["rev-parse", "--verify", "HEAD~1"], {
          cwd: opts.cwd,
          stdio: "ignore",
        });
        gitArgs.push("HEAD~1...HEAD");
      } catch {
        // Working tree diff against HEAD (or empty index)
      }
    }
  }

  return execFileSync("git", gitArgs, {
    cwd: opts.cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function formatHumanSummary(result) {
  const lines = [
    `Track:   ${result.track}`,
    `Stage:   ${result.stage}`,
    `Labels:  ${result.labels.join(", ")}`,
    `Reason:  ${result.reason}`,
    `Lines:   ${result.countedLines} counted (limit ${result.maxLines}), ${result.ignoredLines} ignored (lockfiles/generated)`,
    `Files:   ${result.fileCount} total (ask=${result.askMatches.length}, default=${result.defaultMatches.length}, ship=${result.shipMatches.length})`,
  ];

  if (result.askMatches.length > 0) {
    lines.push("", "Sensitive paths triggering review:ask:");
    for (const file of result.askMatches) {
      lines.push(`  - ${file}`);
    }
  }

  if (result.splitRecommended) {
    lines.push(
      "",
      `WARNING: Diff exceeds ${result.maxLines} lines (size:xl). Consider splitting into stacked PRs (schema -> core logic -> integration) or document why this PR cannot be split.`
    );
  }

  return lines.join("\n");
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(
      [
        "Usage: node classify-diff.mjs [options]",
        "",
        "Options:",
        "  --base <ref>          Compare <ref>...HEAD (default: origin/main or HEAD~1)",
        "  --staged              Classify staged changes (git diff --cached)",
        "  --stage <mode>        Project stage: explore | build | harden (default: build)",
        "  --max-lines <n>       Line threshold for size:xl (default: 400)",
        "  --cwd <dir>           Target git repository directory",
        "  --json                Output machine-readable JSON",
      ].join("\n")
    );
    return;
  }

  const rawNumstat = getGitDiffNumstat(opts);
  const files = parseNumstat(rawNumstat);
  const result = classifyFiles(files, {
    stage: opts.stage,
    maxLines: opts.maxLines,
  });

  if (opts.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(formatHumanSummary(result));
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main();
}
