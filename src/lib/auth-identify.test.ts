import { describe, expect, it } from "vitest";
import { decideIdentify } from "./auth-identify";

describe("decideIdentify", () => {
  it("issues ticket only for new email + guest-owned profile", () => {
    expect(decideIdentify({ userExists: false, guestOwnsProfile: true })).toBe("create_and_ticket");
  });

  it("never soft-logs an existing account (takeover via victim email)", () => {
    expect(decideIdentify({ userExists: true, guestOwnsProfile: true })).toBe("needs_password");
    expect(decideIdentify({ userExists: true, guestOwnsProfile: false })).toBe("needs_password");
  });

  it("forbids creating an account without owning the guest star", () => {
    expect(decideIdentify({ userExists: false, guestOwnsProfile: false })).toBe("forbidden");
  });
});
