import { it } from "vitest";

import { renderInMode, waitForText } from "./TUIChat.dualModeHelper.js";

it("opens file navigation and shows the typed filter", async () => {
  const { lastFrame, stdin } = renderInMode("local");

  stdin.write("@");
  await waitForText(lastFrame, "↑/↓");
  stdin.write("READ");
  await waitForText(lastFrame, "@READ");
  expect(lastFrame()).toContain("↑/↓");
});

it("keeps consecutive @ characters in the input", async () => {
  const { lastFrame, stdin } = renderInMode("local");

  stdin.write("@@test");
  await waitForText(lastFrame, "@@test");
});
