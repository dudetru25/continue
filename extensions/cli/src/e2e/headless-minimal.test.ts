import path from "node:path";

import {
  cleanupTestContext,
  createTestContext,
  createTestConfig,
  runCLI,
  type CLITestContext,
} from "../test-helpers/cli-helpers.js";

describe("Headless config errors", () => {
  let context: CLITestContext;

  beforeEach(async () => {
    context = await createTestContext();
  });

  afterEach(async () => {
    await cleanupTestContext(context);
  });

  it.each([
    { name: "missing", reason: "ENOENT" },
    { name: "malformed", reason: "Failed to parse config" },
  ])("reports a $name configuration", async ({ name, reason }) => {
    const file =
      name === "malformed"
        ? await createTestConfig(context, "invalid: yaml\nno: models: here")
        : path.join(context.testDir, "missing.yaml");
    const result = await runCLI(context, {
      args: ["-p", "--config", file, "Hello"],
      expectError: true,
    });

    expect(result.exitCode).toBe(1);
    expect(JSON.parse(result.stderr)).toMatchObject({
      status: "error",
      message: expect.stringContaining(reason),
    });
  });
});
