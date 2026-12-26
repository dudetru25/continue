import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    cliTestRoot: string;
  }
}

export function setup(project: TestProject) {
  const root = mkdtempSync(join(tmpdir(), "continue-cli-test-"));
  project.provide("cliTestRoot", root);

  // Skipped files still run setup, but their afterAll hooks never run.
  return () => rmSync(root, { recursive: true, force: true, maxRetries: 3 });
}
