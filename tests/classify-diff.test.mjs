import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  classifyFiles,
  parseNumstat,
  resolveNumstatPath,
} from "../skills/pr-triage/scripts/classify-diff.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CLASSIFY_SCRIPT = path.resolve(
  __dirname,
  "..",
  "skills",
  "pr-triage",
  "scripts",
  "classify-diff.mjs"
);

test("docs and test-only changes classify as review:ship", () => {
  const result = classifyFiles(
    [
      { path: "docs/architecture.md", added: 30, deleted: 5, binary: false },
      { path: "src/utils/format.test.ts", added: 40, deleted: 10, binary: false },
    ],
    { stage: "build" }
  );

  assert.equal(result.track, "review:ship");
  assert.deepEqual(result.labels, ["review:ship"]);
  assert.equal(result.splitRecommended, false);
  assert.equal(result.countedLines, 85);
});

test("standard feature changes classify as review:show in build stage", () => {
  const result = classifyFiles(
    [
      { path: "src/features/orders/list.ts", added: 120, deleted: 20, binary: false },
      { path: "docs/orders.md", added: 15, deleted: 0, binary: false },
    ],
    { stage: "build" }
  );

  assert.equal(result.track, "review:show");
  assert.deepEqual(result.labels, ["review:show"]);
  assert.equal(result.countedLines, 155);
});

test("sensitive paths escalate to review:ask even when mixed with docs", () => {
  const sensitiveCases = [
    "db/migrations/20261207_add_orders.sql",
    "src/modules/auth/session.ts",
    "services/payment/stripe.ts",
    "infra/vpc/main.tf",
    ".github/workflows/deploy.yml",
    "api/contracts/openapi.yaml",
  ];

  for (const sensitivePath of sensitiveCases) {
    const result = classifyFiles(
      [
        { path: "README.md", added: 10, deleted: 2, binary: false },
        { path: sensitivePath, added: 25, deleted: 5, binary: false },
      ],
      { stage: "build" }
    );

    assert.equal(result.track, "review:ask", `Expected review:ask for ${sensitivePath}`);
    assert.deepEqual(result.askMatches, [sensitivePath]);
  }
});

test("explore stage fast-tracks standard code to review:ship but keeps sensitive paths on review:ask", () => {
  const normal = classifyFiles(
    [{ path: "src/features/prototype.ts", added: 150, deleted: 10, binary: false }],
    { stage: "explore" }
  );
  assert.equal(normal.track, "review:ship");

  const sensitive = classifyFiles(
    [{ path: "src/auth/jwt.ts", added: 20, deleted: 5, binary: false }],
    { stage: "explore" }
  );
  assert.equal(sensitive.track, "review:ask");
});

test("harden stage escalates standard code to review:ask while keeping docs/tests on review:ship", () => {
  const code = classifyFiles(
    [{ path: "src/features/checkout-ui.ts", added: 40, deleted: 10, binary: false }],
    { stage: "harden" }
  );
  assert.equal(code.track, "review:ask");

  const docs = classifyFiles(
    [{ path: "docs/runbook.md", added: 40, deleted: 10, binary: false }],
    { stage: "harden" }
  );
  assert.equal(docs.track, "review:ship");
});

test("diffs exceeding 400 non-generated lines attach size:xl and recommend split", () => {
  const result = classifyFiles(
    [{ path: "src/features/big-feature.ts", added: 350, deleted: 51, binary: false }],
    { stage: "build" }
  );

  assert.equal(result.countedLines, 401);
  assert.equal(result.splitRecommended, true);
  assert.deepEqual(result.labels, ["review:show", "size:xl"]);
});

test("lockfiles and generated artifacts are excluded from the 400-line size:xl check", () => {
  const result = classifyFiles(
    [
      { path: "package-lock.json", added: 2500, deleted: 500, binary: false },
      { path: "apps/web/pnpm-lock.yaml", added: 1200, deleted: 300, binary: false },
      { path: "src/graphql/types.generated.ts", added: 800, deleted: 100, binary: false },
      { path: "src/features/user-card.ts", added: 45, deleted: 5, binary: false },
    ],
    { stage: "build" }
  );

  assert.equal(result.countedLines, 50);
  assert.equal(result.ignoredLines, 5400);
  assert.equal(result.splitRecommended, false);
  assert.deepEqual(result.labels, ["review:show"]);
});

test("parseNumstat handles standard, binary, and renamed paths", () => {
  const raw = [
    "12\t4\tsrc/app.ts",
    "-\t-\tassets/logo.png",
    "18\t2\tsrc/{old => new}/auth/login.ts",
    "5\t1\told-readme.md => README.md",
  ].join("\n");

  const files = parseNumstat(raw);
  assert.equal(files.length, 4);
  assert.deepEqual(files[0], { path: "src/app.ts", added: 12, deleted: 4, binary: false });
  assert.deepEqual(files[1], { path: "assets/logo.png", added: 0, deleted: 0, binary: true });
  assert.equal(files[2].path, "src/new/auth/login.ts");
  assert.equal(files[3].path, "README.md");
  assert.equal(resolveNumstatPath("a\\b\\c.ts"), "a/b/c.ts");
});

test("classify-diff.mjs CLI works end-to-end in a real git repo with --staged --json", () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), "skill-book-git-"));
  try {
    execFileSync("git", ["init"], { cwd: tmpDir, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: tmpDir, stdio: "ignore" });
    execFileSync("git", ["config", "user.name", "Test User"], { cwd: tmpDir, stdio: "ignore" });

    mkdirSync(path.join(tmpDir, "src", "auth"), { recursive: true });
    writeFileSync(path.join(tmpDir, "README.md"), "# Init\n");
    execFileSync("git", ["add", "."], { cwd: tmpDir, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "init"], { cwd: tmpDir, stdio: "ignore" });

    writeFileSync(
      path.join(tmpDir, "src", "auth", "guard.ts"),
      "export function requireAuth(user: unknown) {\n  if (!user) throw new Error('unauthorized');\n}\n"
    );
    execFileSync("git", ["add", "src/auth/guard.ts"], { cwd: tmpDir, stdio: "ignore" });

    const stdout = execFileSync(
      process.execPath,
      [CLASSIFY_SCRIPT, "--staged", "--stage", "build", "--cwd", tmpDir, "--json"],
      { encoding: "utf8" }
    );
    const parsed = JSON.parse(stdout);
    assert.equal(parsed.track, "review:ask");
    assert.deepEqual(parsed.labels, ["review:ask"]);
    assert.deepEqual(parsed.askMatches, ["src/auth/guard.ts"]);
    assert.equal(parsed.countedLines, 3);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});
