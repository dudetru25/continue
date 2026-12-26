import nock from "nock";

nock.disableNetConnect();
nock("https://api.anthropic.com")
  .matchHeader("x-api-key", process.env.ANTHROPIC_API_KEY)
  .post("/v1/messages")
  .reply(401, {
    type: "error",
    error: { type: "authentication_error", message: "invalid x-api-key" },
  });
