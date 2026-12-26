import * as fs from "fs/promises";
import * as path from "path";

import {
  cleanupTestContext,
  createTestContext,
  runCLI,
  type CLITestContext,
} from "../test-helpers/cli-helpers.js";
import {
  cleanupMockLLMServer,
  createMockLLMServer,
  type MockLLMServer,
} from "../test-helpers/mock-llm-server.js";

describe("Headless model selection", () => {
  let context: CLITestContext;
  let servers: MockLLMServer[];

  beforeEach(async () => {
    servers = [];
    context = await createTestContext();
  });

  afterEach(async () => {
    await Promise.all(servers.map(cleanupMockLLMServer));
    await cleanupTestContext(context);
  });

  it("only contacts the configured chat model", async () => {
    const gpt4Server = await createMockLLMServer({
      response: "Response from GPT-4",
    });
    servers.push(gpt4Server);

    const claudeServer = await createMockLLMServer({
      response: "Response from Claude",
    });
    servers.push(claudeServer);

    // Create a config with multiple models
    const configContent = `name: Multi-Model Assistant
version: 1.0.0
schema: v1
models:
  - name: test-gpt-4
    model: gpt-4
    provider: openai
    apiKey: test-key-1
    apiBase: ${gpt4Server.url}
    roles:
      - chat
  - name: test-claude
    model: claude-2
    provider: anthropic
    apiKey: test-key-2
    apiBase: ${claudeServer.url}
`;

    const configPath = path.join(context.testDir, "multi-model-config.yaml");
    await fs.writeFile(configPath, configContent);
    context.configPath = configPath;

    // Create onboarding flag
    const onboardingFlagPath = path.join(
      context.testDir,
      ".continue",
      ".onboarding_complete",
    );
    await fs.mkdir(path.dirname(onboardingFlagPath), { recursive: true });
    await fs.writeFile(onboardingFlagPath, new Date().toISOString());

    // Test with the first model (GPT-4 should be default)
    const result = await runCLI(context, {
      args: ["-p", "--config", context.configPath, "Hello"],
      timeout: 15000,
    });

    expect(result.stdout).toContain("Response from GPT-4");
    expect(gpt4Server.requests).toHaveLength(1);
    expect(claudeServer.requests).toHaveLength(0);
  });
});
