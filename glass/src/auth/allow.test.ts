import { describe, expect, it } from "vitest";
import { isAllowed, type GateUser } from "./allow";

const user = (email: string, status = "verified"): GateUser => ({
  primaryEmailAddress: { emailAddress: email, verification: { status } },
});

describe("isAllowed", () => {
  it("lets the owner in", async () => {
    expect(await isAllowed(user("harryx2011@gmail.com"))).toBe(true);
  });
  it("ignores case and spaces", async () => {
    expect(await isAllowed(user(" HarryX2011@Gmail.com "))).toBe(true);
  });
  it("refuses any other email", async () => {
    expect(await isAllowed(user("someone@gmail.com"))).toBe(false);
  });
  it("refuses an unverified owner email", async () => {
    expect(await isAllowed(user("harryx2011@gmail.com", "unverified"))).toBe(false);
  });
  it("refuses no user", async () => {
    expect(await isAllowed(null)).toBe(false);
    expect(await isAllowed({ primaryEmailAddress: null })).toBe(false);
  });
});
