import fs from "fs/promises";
import os from "os";
import path from "path";

import { execaNode } from "execa";

export interface CLITestContext {
  cliPath: string;
  testDir: string;
  configPath?: string;
}

export interface CLIRunOptions {
  args?: string[];
  input?: string;
  env?: Record<string, string>;
  timeout?: number;
  expectError?: boolean;
}

export interface CLIRunResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

/**
 * Creates a test context with isolated test directory
 */
export async function createTestContext(): Promise<CLITestContext> {
  // Use the wrapper script that invokes runCli(), not the raw bundle entry
  const cliPath = path.resolve("dist/cn.js");
  const testDir = await fs.mkdtemp(path.join(os.tmpdir(), "cn-test-"));

  // Ensure the CLI file exists before returning the context
  try {
    await fs.access(cliPath);
  } catch {
    throw new Error(
      `CLI wrapper not found at ${cliPath}. Please run 'npm run build' first.`,
    );
  }

  return {
    cliPath,
    testDir,
  };
}

/**
 * Cleans up test context
 */
export async function cleanupTestContext(
  context: CLITestContext,
): Promise<void> {
  try {
    await fs.rm(context.testDir, { recursive: true, force: true });
  } catch {
    // Ignore cleanup errors
  }
}

/**
 * Runs the CLI with given options
 */
export async function runCLI(
  context: CLITestContext,
  options: CLIRunOptions = {},
): Promise<CLIRunResult> {
  const {
    args = [],
    input,
    env = {},
    timeout = 10000,
    expectError = false,
  } = options;

  // Detect if this is a headless mode test (has -p flag)
  const isHeadlessTest = args.includes("-p") || args.includes("--prompt");

  const execOptions = {
    cwd: context.testDir,
    env: {
      ...process.env,
      CONTINUE_CLI_TEST: "true",
      HOME: context.testDir,
      CONTINUE_GLOBAL_DIR: path.join(context.testDir, ".continue"),
      // Windows-specific home directory variables
      USERPROFILE: context.testDir,
      HOMEDRIVE: path.parse(context.testDir).root,
      HOMEPATH: path.relative(
        path.parse(context.testDir).root,
        context.testDir,
      ),
      // Mark as TTY-less for headless tests to prevent stdin reading
      ...(isHeadlessTest ? { FORCE_NO_TTY: "true" } : {}),
      ...env,
    },
    timeout,
    reject: !expectError,
    input,
  };

  const result = await execaNode(context.cliPath, args, execOptions);
  if (result.timedOut || result.signal || result.exitCode === undefined) {
    throw result;
  }
  return {
    stdout: result.stdout,
    stderr: result.stderr,
    exitCode: result.exitCode,
  };
}

/**
 * Creates a test configuration file
 */
export async function createTestConfig(
  context: CLITestContext,
  config: any,
): Promise<string> {
  const configPath = path.join(context.testDir, "test-config.yaml");
  const configContent =
    typeof config === "string" ? config : JSON.stringify(config, null, 2);

  await fs.writeFile(configPath, configContent);
  context.configPath = configPath;

  return configPath;
}
