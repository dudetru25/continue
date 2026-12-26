import {
  cleanupTestContext,
  createTestContext,
  runCLI,
} from "../test-helpers/cli-helpers.js";
import {
  cleanupMockLLMServer,
  setupMockLLMTest,
} from "../test-helpers/mock-llm-server.js";

it("preserves a quoted prompt and assembles streamed text exactly", async () => {
  const context = await createTestContext();
  const prompt = "Please respond with exactly '72°F today!' and nothing else";
  const server = await setupMockLLMTest(context, { response: "72°F today!" });
  try {
    const result = await runCLI(context, {
      args: ["-p", "--config", context.configPath!, prompt],
    });
    expect(result.stdout).toBe("72°F today!");
    expect(server.requests).toHaveLength(1);
    expect(server.requests[0].body.messages).toContainEqual(
      expect.objectContaining({ role: "user", content: prompt }),
    );
  } finally {
    await cleanupMockLLMServer(server);
    await cleanupTestContext(context);
  }
});
