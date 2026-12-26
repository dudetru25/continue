# Terminal UI tests

Vitest discovers each test file directly. Run the suite with `npm test` or select a file with `npm test -- TUIChat.input.test.tsx`.

Use `testBothModes` and `renderInMode` for shared local and remote behavior. The remote fixture stubs fetch and sends no requests to a running server. Wait for the expected input or result with `waitForText` before checking the rest of the frame.
