import { describe, expect, it } from "vitest";
import { claimsModeFromCookie } from "./claims";

describe("claims view mode", () => {
  it("keeps owners in owner view unless they explicitly opt in", () => {
    expect(claimsModeFromCookie(undefined, true)).toBe("owner");
    expect(claimsModeFromCookie("owner", true)).toBe("owner");
    expect(claimsModeFromCookie("guest", true)).toBe("owner");
    expect(claimsModeFromCookie("owner-guest", true)).toBe("guest");
  });

  it("follows the saved choice for guests", () => {
    expect(claimsModeFromCookie(undefined, false)).toBe("unknown");
    expect(claimsModeFromCookie("guest", false)).toBe("guest");
    expect(claimsModeFromCookie("owner", false)).toBe("owner");
    expect(claimsModeFromCookie("owner-guest", false)).toBe("guest");
  });
});
