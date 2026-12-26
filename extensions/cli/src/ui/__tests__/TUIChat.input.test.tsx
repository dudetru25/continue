import {
  renderInMode,
  testBothModes,
  waitForText,
} from "./TUIChat.dualModeHelper.js";

testBothModes("accepts text after Enter on an empty prompt", async (mode) => {
  const { lastFrame, stdin } = renderInMode(mode);

  stdin.write("\r");
  stdin.write("Testing 123");
  await waitForText(lastFrame, "Testing 123");
  expect(lastFrame()).not.toContain("Ask anything");
});

testBothModes("preserves special characters", async (mode) => {
  const { lastFrame, stdin } = renderInMode(mode);
  stdin.write("!@#$%^&*()");
  await waitForText(lastFrame, "!@#$%^&*()");
});
