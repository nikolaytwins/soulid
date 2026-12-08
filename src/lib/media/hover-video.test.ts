import { describe, expect, it } from "vitest";
import { fileNameFromHoverVideoUrl, hoverVideoPublicPath, isAllowedHoverVideoName } from "./hover-video";

describe("hover video paths", () => {
  it("accepts stored filenames only", () => {
    expect(isAllowedHoverVideoName("ab12cd.mp4")).toBe(true);
    expect(isAllowedHoverVideoName("clip.webm")).toBe(true);
    expect(isAllowedHoverVideoName("../secret.mp4")).toBe(false);
    expect(isAllowedHoverVideoName("clip.exe")).toBe(false);
  });

  it("round-trips the public url", () => {
    const url = hoverVideoPublicPath("ab12cd.mp4");
    expect(url).toBe("/api/media/hover-video/ab12cd.mp4");
    expect(fileNameFromHoverVideoUrl(url)).toBe("ab12cd.mp4");
  });
});
