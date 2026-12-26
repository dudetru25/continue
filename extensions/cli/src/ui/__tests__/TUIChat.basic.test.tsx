import { renderInMode, testBothModes } from "./TUIChat.dualModeHelper.js";

testBothModes("renders the empty chat prompt and mode hints", (mode) => {
  const { lastFrame } = renderInMode(mode);
  const frame = lastFrame();

  expect(frame).toContain("Ask anything");
  expect(frame).toContain("│");
  expect(frame).toContain("/ for slash commands");
  if (mode === "remote") {
    expect(frame).toContain("Remote Mode");
  } else {
    expect(frame).toContain("Continue CLI");
    expect(frame).toContain("@ for context");
    expect(frame).not.toContain("Remote Mode");
  }
});
