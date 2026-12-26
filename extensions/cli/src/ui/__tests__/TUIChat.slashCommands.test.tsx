import { vi } from "vitest";

import {
  renderInMode,
  testBothModes,
  waitForText,
} from "./TUIChat.dualModeHelper.js";

testBothModes("Tab completes the typed slash command", async (mode) => {
  const { lastFrame, stdin } = renderInMode(mode);

  stdin.write("/");
  await waitForText(lastFrame, mode === "remote" ? "◉ /" : "● /");
  stdin.write("exi");
  await waitForText(lastFrame, "/exi");
  stdin.write("\t");
  await waitForText(lastFrame, "/exit ");
  expect(lastFrame()).not.toContain("Ask anything");
});

testBothModes("Enter submits a command with arguments", async (mode) => {
  const { lastFrame, stdin } = renderInMode(mode);

  const prompt = mode === "remote" ? "◉ /title" : "● /title";
  stdin.write("/title");
  await waitForText(lastFrame, prompt);
  stdin.write(" Test Session");
  await waitForText(lastFrame, prompt + " Test Session");
  expect(lastFrame()).not.toContain("Ask anything");

  stdin.write("\r");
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
