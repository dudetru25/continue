import { readFile } from "node:fs/promises";
import path from "node:path";

import { parse } from "yaml";

import {
  cleanupTestContext,
  createTestContext,
  runCLI,
} from "../test-helpers/cli-helpers.js";

it("creates an Anthropic config from the environment and reports a rejected key", async () => {
  const context = await createTestContext();
  const configDir = path.join(context.testDir, ".continue");
  const fixture = new URL("./anthropic-rejection.mjs", import.meta.url);
  try {
    const result = await runCLI(context, {
      args: ["-p", "test prompt"],
      env: {
        ANTHROPIC_API_KEY: "TEST-test-invalid-key-format",
        CONTINUE_GLOBAL_DIR: configDir,
        NODE_OPTIONS: `--import=${fixture.href}`,
      },
      expectError: true,
    });

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("invalid x-api-key");
    const config = parse(
      await readFile(path.join(configDir, "config.yaml"), "utf8"),
    );
    expect(config.models).toContainEqual(
      expect.objectContaining({ provider: "anthropic" }),
    );
  } finally {
    await cleanupTestContext(context);
  }
});
