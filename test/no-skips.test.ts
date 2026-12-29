// The `test:ci` script from package.json fails when a suite is skipped. Runs
// that exact script in a temp directory named with process id plus a random
// suffix, so a reporter flag Node ignores is caught too.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { scripts: { "test:ci": string } };

/** Run `test:ci` against one test file holding `source`. */
function runCi(source: string): { status: number | null; output: string } {
  const root = join(tmpdir(), `keiko-no-skips-${process.pid}-${randomBytes(4).toString("hex")}`);
  try {
    mkdirSync(join(root, "test"), { recursive: true });
    mkdirSync(join(root, "scripts", "ci"), { recursive: true });
    copyFileSync(new URL("../scripts/ci/no-skips.ts", import.meta.url), join(root, "scripts", "ci", "no-skips.ts"));
    writeFileSync(join(root, "test", "fixture.test.ts"), source);
    // While this is set, Node skips a test run started inside another one.
    const { NODE_TEST_CONTEXT: _, ...env } = process.env;
    const { status, stdout, stderr } = spawnSync("sh", ["-c", manifest.scripts["test:ci"]], { cwd: root, env, encoding: "utf8" });
    return { status, output: stdout + stderr };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const suite = (options: string): string => `import { describe, test } from "node:test";
describe("fixture suite", ${options}, () => { test("fixture test", () => {}); });
`;

test("test:ci fails and names a skipped suite", () => {
  const { status, output } = runCi(suite("{ skip: true }"));
  assert.equal(status, 1, output);
  assert.match(output, /skipped, but every suite must run: fixture suite/);
});

test("test:ci passes when every suite runs", () => {
  const { status, output } = runCi(suite("{}"));
  assert.equal(status, 0, output);
  assert.match(output, /fixture test/);
});
