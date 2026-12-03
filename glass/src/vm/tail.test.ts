import { describe, expect, it } from "vitest";
import { appendTail, createBootGate, stripAnsi } from "./tail";

describe("stripAnsi", () => {
  it("removes colour codes and title sequences", () => {
    expect(stripAnsi("\x1b[1;32muser@glass\x1b[0m:~$ \x1b]0;title\x07ls")).toBe("user@glass:~$ ls");
  });
});

describe("appendTail", () => {
  it("keeps only the last max characters", () => {
    expect(appendTail("abcdef", "ghij", 5)).toBe("fghij");
  });

  it("strips escape codes before counting", () => {
    expect(appendTail("", "\x1b[31mred\x1b[0m", 10)).toBe("red");
  });
});

describe("createBootGate", () => {
  it("hides the kernel log until the welcome line", () => {
    const out: string[] = [];
    const gate = createBootGate((s) => out.push(s));
    gate.feed("[ 0.01] kwblk: wda\n");
    gate.feed("Welcome to Alpine\n~ $ ");
    gate.feed("ls\n");
    expect(out.join("")).toBe("Welcome to Alpine\n~ $ ls\n");
  });

  it("keeps the held log bounded", () => {
    const out: string[] = [];
    const gate = createBootGate((s) => out.push(s), 8);
    gate.feed("0123456789");
    gate.feed("abcdef");
    gate.flush();
    expect(out.join("")).toBe("89abcdef");
  });

  it("shows everything held when flushed early", () => {
    const out: string[] = [];
    const gate = createBootGate((s) => out.push(s));
    gate.feed("panic\n");
    gate.flush();
    gate.feed("more");
    expect(out.join("")).toBe("panic\nmore");
  });
});
