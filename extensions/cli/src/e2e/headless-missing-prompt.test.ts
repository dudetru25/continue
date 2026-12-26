import { writeFile } from "node:fs/promises";
import path from "node:path";

import {
  cleanupTestContext,
  createTestContext,
  runCLI,
  type CLITestContext,
} from "../test-helpers/cli-helpers.js";
import {
  cleanupMockLLMServer,
  setupMockLLMTest,
} from "../test-helpers/mock-llm-server.js";

describe("Headless prompt selection", () => {
  let context: CLITestContext;

  beforeEach(async () => {
    context = await createTestContext();
  });

  afterEach(async () => {
    await cleanupTestContext(context);
  });

  it("shows usage when no prompt is provided", async () => {
    const result = await runCLI(context, { args: ["-p"], expectError: true });
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(
      "A prompt is required when using the -p/--print flag",
    );
    expect(result.stderr).toContain(
      'cn -p "please review my current git diff"',
    );
    expect(result.stderr).toContain('echo "hello" | cn -p');
    expect(result.stderr).toContain('cn -p "analyze the code in src/"');
  });

  it("uses a local agent file as the prompt", async () => {
    const server = await setupMockLLMTest(context, { response: "ok" });
    try {
      const agent = path.join(context.testDir, "agent.md");
      await writeFile(agent, "---\nname: Test Agent\n---\nExplain the change.");
      const result = await runCLI(context, {
        args: ["-p", "--config", context.configPath!, "--agent", agent],
      });

      expect(result.stdout).toBe("ok");
      expect(server.requests).toHaveLength(1);
      expect(server.requests[0].body.messages).toContainEqual(
        expect.objectContaining({
          role: "user",
          content: expect.stringContaining("Explain the change."),
        }),
      );
    } finally {
      await cleanupMockLLMServer(server);
    }
  });
});
