import { readFile } from "node:fs/promises";
import path from "node:path";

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

describe("Headless file writes", () => {
  let context: CLITestContext;
  let mockServer: MockLLMServer;

  beforeEach(async () => {
    context = await createTestContext();
    mockServer = await setupMockLLMTest(context, {
      toolCall: {
        name: "Write",
        arguments: { filepath: "test.txt", content: "hello" },
      },
      response: "",
    });
  });

  afterEach(async () => {
    await cleanupMockLLMServer(mockServer);
    await cleanupTestContext(context);
  });

  it.each([{ flags: ["--auto"] }, { flags: ["--allow", "Write"] }])(
    "executes one allowed write with $flags",
    async ({ flags }) => {
      const result = await runCLI(context, {
        args: [
          "-p",
          ...flags,
          "--config",
          context.configPath!,
          "Create test.txt",
        ],
      });

      expect(result.exitCode).toBe(0);
      expect(result.stderr).not.toContain("requires permission");
      expect(result.stdout).toBe("");
      expect(
        await readFile(path.join(context.testDir, "test.txt"), "utf8"),
      ).toBe("hello");
      expect(mockServer.requests).toHaveLength(2);
      expect(mockServer.requests[1].body.messages).toContainEqual(
        expect.objectContaining({ role: "tool", tool_call_id: "call_1" }),
      );
    },
  );

  it("does not write without permission", async () => {
    await runCLI(context, {
      args: ["-p", "--config", context.configPath!, "Create test.txt"],
    });

    expect(mockServer.requests).toHaveLength(1);
    await expect(
      readFile(path.join(context.testDir, "test.txt")),
    ).rejects.toMatchObject({ code: "ENOENT" });
  });
});
