import { mkdtempSync } from "node:fs";
import { join } from "node:path";

import { inject } from "vitest";

// Run before core/util/paths.ts captures the directory. Each file needs its
// own globalContext.json so parallel tests cannot overwrite model settings.
process.env.CONTINUE_GLOBAL_DIR = mkdtempSync(
  join(inject("cliTestRoot"), "file-"),
);
