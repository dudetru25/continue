import { vi } from "vitest";

import {
  pressKey,
  renderInMode,
  testBothModes,
  waitForText,
} from "./TUIChat.dualModeHelper.js";

testBothModes("Tab completes the typed slash command", async (mode) => {
  const { lastFrame, stdin } = renderInMode(mode);

  const prompt = mode === "remote" ? "◉ /" : "● /";
  await pressKey(stdin, "/");
  await waitForText(lastFrame, prompt);
  await pressKey(stdin, "exi");
  await waitForText(lastFrame, prompt + "exi");
  await pressKey(stdin, "\t");
  await waitForText(lastFrame, prompt + "exit ");
  expect(lastFrame()).not.toContain("Ask anything");
});

testBothModes("Enter submits a command with arguments", async (mode) => {
  const { lastFrame, stdin } = renderInMode(mode);

  const prompt = mode === "remote" ? "◉ /title" : "● /title";
  await pressKey(stdin, "/title");
  await waitForText(lastFrame, prompt);
  await pressKey(stdin, " Test Session");
  await waitForText(lastFrame, prompt + " Test Session");
  expect(lastFrame()).not.toContain("Ask anything");

  await pressKey(stdin, "\r");
  await waitForText(lastFrame, "Ask anything");
  if (mode === "remote") {
    await vi.waitFor(
      () =>
        expect(fetch).toHaveBeenCalledWith(
          "http://localhost:3000/message",
          expect.objectContaining({
            method: "POST",
            body: JSON.stringify({ message: "/title Test Session" }),
          }),
        ),
      { timeout: 5000 },
    );
  }
});
