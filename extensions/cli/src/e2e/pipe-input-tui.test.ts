import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  cleanupTestContext,
  createTestContext,
  runCLI,
  type CLITestContext,
} from "../test-helpers/cli-helpers.js";
import {
  cleanupMockLLMServer,
  setupMockLLMTest,
  type MockLLMServer,
} from "../test-helpers/mock-llm-server.js";

describe("Headless input", () => {
  let context: CLITestContext;
  let server: MockLLMServer;

  beforeEach(async () => {
    context = await createTestContext();
    server = await setupMockLLMTest(context, { response: "Received" });
  });

  afterEach(async () => {
    await cleanupMockLLMServer(server);
    await cleanupTestContext(context);
  });

  it.each([
    { args: [], expected: "Piped input" },
    { args: ["Prompt argument"], expected: "Prompt argument" },
  ])("sends $expected to the model", async ({ args, expected }) => {
    const result = await runCLI(context, {
      args: ["-p", "--config", context.configPath!, ...args],
      input: "Piped input\n",
      // Let readStdinSync read this child's real pipe.
      env: {
        NODE_ENV: "production",
        VITEST: "false",
        CONTINUE_CLI_TEST: "false",
        FORCE_NO_TTY: "false",
      },
    });

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe("Received");
    expect(result.stderr).not.toMatch(/Cannot start TUI|raw mode|You:/);
    expect(server.requests).toHaveLength(1);
    expect(server.requests[0].body.messages).toContainEqual(
      expect.objectContaining({ role: "user", content: expected }),
    );
  });
});
