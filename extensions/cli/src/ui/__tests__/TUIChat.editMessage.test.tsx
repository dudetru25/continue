import { vi } from "vitest";

import {
  pressKey,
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

    await pressKey(stdin, "\u001b");
    await pressKey(stdin, "\u001b");
    await waitForText(lastFrame, emptySelector);

    // With an empty history, navigation and Enter cannot select a message.
    for (const key of ["j", "k", "\u001b[A", "\u001b[B", "\r"]) {
      await pressKey(stdin, key);
    }
    expect(lastFrame()).toContain(emptySelector);
    await pressKey(stdin, "\u001b");
    await waitForText(lastFrame, "Ask anything");
    expect(lastFrame()).not.toContain(emptySelector);

    await pressKey(stdin, "back in chat");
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
      await pressKey(stdin, "\u001b");
      clock.mockReturnValue(now + 500);
      await pressKey(stdin, "\u001b");
    } finally {
      clock.mockRestore();
    }

    await pressKey(stdin, "still editing");
    await waitForText(lastFrame, "still editing");
    expect(lastFrame()).not.toContain(emptySelector);
  },
);
