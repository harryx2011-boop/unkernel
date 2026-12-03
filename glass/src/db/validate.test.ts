import { describe, expect, it } from "vitest";
import { validateDump } from "./validate";

const empty = { chats: [], messages: [] };

describe("validateDump", () => {
  it("accepts a real export, and an old one with extra tables", () => {
    const dump = { ...empty, chats: [{ id: 1, title: "hi", created_at: 1 }] };
    expect(validateDump(dump)).toEqual(dump);
    expect(validateDump({ ...dump, bandit: [], hosts: [] })).toEqual(dump);
  });

  it("rejects SQL hidden in a column name", () => {
    const evil = { ...empty, chats: [{ "title, created_at) VALUES (?, 1); DROP TABLE messages; --": "x" }] };
    expect(() => validateDump(evil)).toThrow(/no column/);
  });

  it("rejects files that are not exports instead of wiping data", () => {
    expect(() => validateDump({})).toThrow(/Missing/);
    expect(() => validateDump([])).toThrow(/Not a Glass/);
    expect(() => validateDump(null)).toThrow(/Not a Glass/);
  });

  it("rejects nested values", () => {
    expect(() => validateDump({ ...empty, chats: [{ title: { x: 1 } }] })).toThrow(/bad value/);
  });
});
