import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { discoverSkills } from "../scripts/install-skills.mjs";
import { loadLabels } from "../scripts/sync-github-labels.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

test("all skills have valid SKILL.md frontmatter and existing relative links", () => {
  const skills = discoverSkills(path.join(REPO_ROOT, "skills"));
  assert.deepEqual(skills, ["pr-review", "pr-triage", "pr-workflow-bootstrap", "prototype"]);

  for (const skillName of skills) {
    const skillDir = path.join(REPO_ROOT, "skills", skillName);
    const skillMdPath = path.join(skillDir, "SKILL.md");
    const content = readFileSync(skillMdPath, "utf8");

    const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    assert.ok(frontmatterMatch, `${skillName}/SKILL.md must begin with YAML frontmatter`);
    const fm = frontmatterMatch[1];
    assert.match(fm, new RegExp(`^name:\\s*${skillName}\\s*$`, "m"));
    assert.match(fm, /^description:/m);

    // Check relative markdown links like [text](./references/foo.md)
    const linkMatches = content.matchAll(/\[[^\]]+\]\((\.\/[^)#]+)\)/g);
    for (const match of linkMatches) {
      const targetPath = path.resolve(skillDir, match[1]);
      assert.ok(existsSync(targetPath), `Broken relative link in ${skillName}/SKILL.md: ${match[1]}`);
    }
  }
});

test("labels.json defines all 5 standard Ship/Show/Ask labels with valid hex colors", () => {
  const labels = loadLabels(path.join(REPO_ROOT, "templates", "github", "labels.json"));
  const names = labels.map((l) => l.name);
  assert.deepEqual(names, [
    "review:ship",
    "review:show",
    "review:ask",
    "size:xl",
    "ai-reviewed",
  ]);
});

test("GitHub templates and AGENTS.md template contain required triage and review rules", () => {
  const labeler = readFileSync(path.join(REPO_ROOT, "templates", "github", "labeler.yml"), "utf8");
  assert.match(labeler, /"review:ask":/);
  assert.match(labeler, /any-glob-to-any-file:/);
  assert.match(labeler, /"review:ship":/);
  assert.match(labeler, /all-globs-to-all-files:/);

  const workflow = readFileSync(
    path.join(REPO_ROOT, "templates", "github", "workflows", "pr-triage.yml"),
    "utf8"
  );
  assert.match(workflow, /actions\/labeler@v5/);
  assert.match(workflow, /actions\/github-script@v7/);
  assert.match(workflow, /MAX_LINES = 400/);
  assert.match(workflow, /size:xl/);
  assert.match(workflow, /<!-- pr-triage-summary -->/);

  const prTemplate = readFileSync(
    path.join(REPO_ROOT, "templates", "github", "pull_request_template.md"),
    "utf8"
  );
  assert.match(prTemplate, /review:ship/);
  assert.match(prTemplate, /review:show/);
  assert.match(prTemplate, /review:ask/);
  assert.match(prTemplate, /ai-reviewed/);
  assert.match(prTemplate, /size:xl/);

  const agentsTemplate = readFileSync(
    path.join(REPO_ROOT, "templates", "agents", "AGENTS.pr-review.md"),
    "utf8"
  );
  assert.match(agentsTemplate, /PROJECT_STAGE/);
  assert.match(agentsTemplate, /\[BLOCK\]/);
  assert.match(agentsTemplate, /\[DEFER\]/);
  assert.match(agentsTemplate, /\[NIT\]/);
});

test("sync-github-labels.mjs --dry-run prints gh label commands for all 5 labels", () => {
  const scriptPath = path.join(REPO_ROOT, "scripts", "sync-github-labels.mjs");
  const stdout = execFileSync(
    process.execPath,
    [scriptPath, "--repo", "example/demo", "--dry-run"],
    { encoding: "utf8" }
  );

  assert.match(stdout, /\[DRY-RUN\]/);
  for (const label of ["review:ship", "review:show", "review:ask", "size:xl", "ai-reviewed"]) {
    assert.ok(stdout.includes(label), `Dry-run output missing label ${label}`);
  }
  assert.ok(stdout.includes("--repo example/demo"));
});

test("install-skills.mjs dry-run and real copy to a temp project work cleanly", () => {
  const scriptPath = path.join(REPO_ROOT, "scripts", "install-skills.mjs");
  const tmpProject = mkdtempSync(path.join(os.tmpdir(), "skill-book-install-"));

  try {
    const dryStdout = execFileSync(
      process.execPath,
      [scriptPath, "--target", tmpProject, "--dry-run"],
      { encoding: "utf8" }
    );
    assert.match(dryStdout, /\[DRY-RUN\]/);
    assert.equal(existsSync(path.join(tmpProject, ".agents", "skills")), false);

    const realStdout = execFileSync(
      process.execPath,
      [scriptPath, "--target", tmpProject],
      { encoding: "utf8" }
    );
    assert.match(realStdout, /\[OK\]\s+pr-review/);
    assert.match(realStdout, /\[OK\]\s+pr-triage/);
    assert.match(realStdout, /\[OK\]\s+pr-workflow-bootstrap/);
    assert.ok(existsSync(path.join(tmpProject, ".agents", "skills", "pr-triage", "scripts", "classify-diff.mjs")));
    assert.ok(existsSync(path.join(tmpProject, ".agents", "skills", "pr-review", "references", "track-rubrics.md")));
  } finally {
    rmSync(tmpProject, { recursive: true, force: true });
  }
});
