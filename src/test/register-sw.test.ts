import { describe, expect, it } from "vitest";

import { isPreviewHost } from "@/lib/register-sw";

describe("offline worker host rule", () => {
  it("allows the published site and custom domains", () => {
    expect(isPreviewHost("piggy-cents-tracker.lovable.app")).toBe(false);
    expect(isPreviewHost("budget.example.com")).toBe(false);
    expect(isPreviewHost("preview-v2--shop.example.com")).toBe(false);
  });

  it("refuses Lovable preview and editor hosts", () => {
    expect(isPreviewHost("id-preview--ceee546f-096b-415b-86fd-1469befd08b4.lovable.app")).toBe(true);
    expect(isPreviewHost("id-preview-32a106c8--ceee546f-096b-415b-86fd-1469befd08b4.lovable.app")).toBe(true);
    expect(isPreviewHost("preview--piggy-cents-tracker.lovable.app")).toBe(true);
    expect(isPreviewHost("project--ceee546f-096b-415b-86fd-1469befd08b4-dev.lovable.app")).toBe(true);
    expect(isPreviewHost("abc.lovableproject.com")).toBe(true);
    expect(isPreviewHost("beta.lovable.dev")).toBe(true);
  });
});
