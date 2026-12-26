import { act } from "@testing-library/react";
import { cleanup, render } from "ink-testing-library";
import React from "react";
import { afterEach, expect, it, vi } from "vitest";

import { AppRoot } from "../AppRoot.js";

type TestMode = "local" | "remote";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

export function testBothModes(
  name: string,
  testFn: (mode: TestMode) => void | Promise<void>,
) {
  it.each(["local", "remote"] as const)(name + " (%s)", testFn);
}

// Ink replaces its input listener in a React effect, after the frame is visible.
export async function pressKey(
  stdin: ReturnType<typeof render>["stdin"],
  key: string,
) {
  await act(async () => {
    stdin.write(key);
  });
}

export async function waitForText(
  lastFrame: () => string | undefined,
  text: string,
) {
  await vi.waitFor(() => expect(lastFrame()).toContain(text), {
    timeout: 5000,
    interval: 20,
  });
}

export function renderInMode(mode: TestMode): ReturnType<typeof render> {
  if (mode === "remote") {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ isProcessing: false })),
    );
    return render(<AppRoot remoteUrl="http://localhost:3000" />);
  }
  return render(<AppRoot />);
}
