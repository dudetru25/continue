import * as fs from "fs";
import * as os from "os";
import * as path from "path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FileWatcher } from "./fileWatcher.js";

// Keep the native watcher. Capture its handle so filter tests can dispatch
// known events without depending on when the OS coalesces notifications.
vi.mock("fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("fs")>();
  return { ...actual, watch: vi.fn(actual.watch) };
});

describe("FileWatcher", () => {
  let tempDir: string;
  let watcher: FileWatcher;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "filewatcher-test-"));
    fs.mkdirSync(path.join(tempDir, "node_modules"));
    watcher = new FileWatcher({ debounceMs: 100, maxDepth: 2 });
    vi.mocked(fs.watch).mockClear();
    vi.useFakeTimers();
    watcher.startWatching(tempDir);
    expect(watcher.getLastErrorCode()).toBeNull();
    expect(watcher.isActive()).toBe(true);
    vi.advanceTimersByTime(50);
  });

  afterEach(() => {
    watcher.destroy();
    vi.useRealTimers();
    fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 3 });
  });

  it("reports creating and deleting a source file to active subscribers", async () => {
    vi.useRealTimers();
    // Fast-forwarding the initialization timer does not start macOS event delivery.
    // Wait on an ignored probe before creating the source file exactly once.
    const handle: fs.FSWatcher = vi.mocked(fs.watch).mock.results[0].value;
    const probe = vi.fn();
    handle.on("change", probe);
    await vi.waitFor(
      () => {
        if (!probe.mock.calls.some(([, name]) => name === "ready.tmp")) {
          fs.appendFileSync(path.join(tempDir, "ready.tmp"), ".");
        }
        expect(probe).toHaveBeenCalledWith(expect.any(String), "ready.tmp");
      },
      { timeout: 5000 },
    );
    handle.off("change", probe);

    const active = vi.fn();
    const removed = vi.fn();
    watcher.onChange(active);
    const unsubscribe = watcher.onChange(removed);
    unsubscribe();

    const file = path.join(tempDir, "test.js");
    fs.writeFileSync(file, "const a = 1;");
    await vi.waitFor(() => expect(active).toHaveBeenCalled(), {
      timeout: 5000,
    });

    active.mockClear();
    fs.unlinkSync(file);
    await vi.waitFor(() => expect(active).toHaveBeenCalled(), {
      timeout: 5000,
    });
    expect(removed).not.toHaveBeenCalled();
  });

  it("skips ignored paths and batches changes to source files", () => {
    // The ignored subdirectory must not get a watcher of its own.
    expect(fs.watch).toHaveBeenCalledTimes(1);
    const handle: fs.FSWatcher = vi.mocked(fs.watch).mock.results[0].value;
    const changed = vi.fn();
    watcher.onChange(changed);

    for (const file of [
      "file.tmp",
      "file.log",
      "bundle.min.js",
      "styles.min.css",
      ".DS_Store",
      "Thumbs.db",
      "node_modules",
      "node_modules/package",
      "dist",
      ".git",
    ]) {
      handle.emit("change", "rename", file);
    }
    vi.advanceTimersByTime(100);
    expect(changed).not.toHaveBeenCalled();

    for (const file of ["file.js", "file.ts", "README.md"]) {
      handle.emit("change", "change", file);
      vi.advanceTimersByTime(50);
      expect(changed).not.toHaveBeenCalled();
    }
    vi.advanceTimersByTime(50);
    expect(changed).toHaveBeenCalledTimes(1);
  });
});
