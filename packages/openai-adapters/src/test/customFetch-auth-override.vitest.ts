import { fetchwithRequestOptions } from "@continuedev/fetch";
import { expect, it, vi } from "vitest";
import { customFetch } from "../util.js";

vi.mock("@continuedev/fetch", () => ({ fetchwithRequestOptions: vi.fn() }));

const url = "https://model.example.invalid/chat";
const defaults = {
  Authorization: "default",
  "x-api-key": "original",
  "x-trace": "trace",
};

const cases: {
  format: string;
  headers: HeadersInit;
  overrides?: Record<string, string>;
  remaining: Record<string, string>;
}[] = [
  {
    format: "object",
    headers: { ...defaults },
    overrides: { authorization: "override" },
    remaining: { "x-api-key": "original", "x-trace": "trace" },
  },
  {
    format: "tuples",
    headers: Object.entries(defaults),
    overrides: { "X-Api-Key": "override" },
    remaining: { authorization: "default", "x-trace": "trace" },
  },
  {
    format: "Headers",
    headers: new Headers(defaults),
    overrides: { Authorization: "override", "x-api-key": "replacement" },
    remaining: { "x-trace": "trace" },
  },
  {
    format: "object without overrides",
    headers: { ...defaults },
    remaining: {
      authorization: "default",
      "x-api-key": "original",
      "x-trace": "trace",
    },
  },
];

it.each(cases)(
  "removes only overridden credentials from $format",
  async ({ headers, overrides, remaining }) => {
    const transport = vi.mocked(fetchwithRequestOptions).mockClear();
    const options = overrides && { headers: { ...overrides } };
    await customFetch(options)(url, { headers });

    expect(transport).toHaveBeenCalledTimes(1);
    const [target, init, passedOptions] = transport.mock.calls[0];
    expect(target).toBe(url);
    expect(passedOptions).toEqual(overrides && { headers: overrides });
    const forwarded: Record<string, string> = {};
    new Headers(init?.headers as HeadersInit).forEach((value, key) => {
      forwarded[key] = value;
    });
    expect(forwarded).toEqual(remaining);
  },
);
