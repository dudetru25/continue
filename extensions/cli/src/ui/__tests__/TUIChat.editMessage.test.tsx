import { vi } from "vitest";

import {
  renderInMode,
  testBothModes,
  waitForText,
} from "./TUIChat.dualModeHelper.js";

const emptySelector = "No user messages to edit";

testBothModes(
  "double Escape opens the empty selector and Escape returns to input",
  async (mode) => {
    const { lastFrame, stdin } = renderInMode(mode);
    expect(lastFrame()).not.toContain(emptySelector);

    stdin.write("\u001b");
    stdin.write("\u001b");
    await waitForText(lastFrame, emptySelector);

    // With an empty history, navigation and Enter cannot select a message.
    for (const key of ["j", "k", "\u001b[A", "\u001b[B", "\r"]) {
      stdin.write(key);
    }
    stdin.write("\u001b");
    await waitForText(lastFrame, "Ask anything");
    expect(lastFrame()).not.toContain(emptySelector);

    stdin.write("back in chat");
    await waitForText(lastFrame, "back in chat");
  },
);

testBothModes(
  "Escape presses 500 ms apart leave the prompt editable",
  async (mode) => {
    const { lastFrame, stdin } = renderInMode(mode);
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    try {
      stdin.write("\u001b");
      clock.mockReturnValue(now + 500);
      stdin.write("\u001b");
    } finally {
      clock.mockRestore();
    }

    stdin.write("still editing");
    await waitForText(lastFrame, "still editing");
    expect(lastFrame()).not.toContain(emptySelector);
  },
);
