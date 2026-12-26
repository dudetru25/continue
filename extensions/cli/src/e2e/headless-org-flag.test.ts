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

describe("Headless selection with --org", () => {
  let context: CLITestContext;
  let server: MockLLMServer;

  beforeEach(async () => {
    context = await createTestContext();
    server = await setupMockLLMTest(context, { response: "ok" });
  });

  afterEach(async () => {
    await cleanupMockLLMServer(server);
    await cleanupTestContext(context);
  });

  it("does not select headless mode without -p", async () => {
    const result = await runCLI(context, {
      args: ["--config", context.configPath!, "--org", "my-org", "Test prompt"],
      expectError: true,
    });

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("Cannot start TUI in TTY-less environment");
    expect(server.requests).toHaveLength(0);
  });

  it("sends the prompt without a TTY when -p is set", async () => {
    const result = await runCLI(context, {
      args: [
        "-p",
        "--config",
        context.configPath!,
        "--org",
        "my-org",
        "Test prompt",
      ],
    });

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe("ok");
    expect(server.requests).toHaveLength(1);
  });
});
