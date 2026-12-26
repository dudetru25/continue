import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getResponsiveRepoText } from "../ui/hooks/useTUIChatHooks.js";
import { getGitBranch, isGitRepo } from "../util/git.js";

describe("Git status bar", () => {
  const originalCwd = process.cwd();
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), "cn-branch-"));
    process.chdir(directory);
  });

  afterEach(async () => {
    process.chdir(originalCwd);
    await rm(directory, { recursive: true, force: true });
  });

  it("distinguishes a non-repository from a detached HEAD", () => {
    expect(isGitRepo()).toBe(false);
    expect(getGitBranch()).toBeNull();
    execFileSync("git", ["init", "--quiet"]);
    execFileSync("git", [
      "-c",
      "user.email=test@example.com",
      "-c",
      "user.name=Test User",
      "commit",
      "--quiet",
      "--no-gpg-sign",
      "--allow-empty",
      "-m",
      "Fixture",
    ]);
    execFileSync("git", ["checkout", "--quiet", "--detach"]);

    expect(isGitRepo()).toBe(true);
    expect(getGitBranch()).toBeNull();
  });

  it("shows the actual branch name with punctuation next to the repository", () => {
    const branch = "feature/fix-123_with-dashes.and.dots";
    execFileSync("git", ["init", "--quiet", "-b", branch]);
    execFileSync("git", [
      "remote",
      "add",
      "origin",
      "https://github.com/testuser/testrepo.git",
    ]);

    expect(getGitBranch()).toBe(branch);
    expect(getResponsiveRepoText(undefined, 100)).toBe(
      `testuser/testrepo ⊦${branch}`,
    );
  });
});
