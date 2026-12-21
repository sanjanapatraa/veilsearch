import { describe, expect, it } from "vitest";
import { cleanText, decodeEntities } from "@/lib/text";

describe("text helpers", () => {
  it("removes tags including script bodies", () => {
    expect(cleanText('Hello <b>world</b><script>alert("x")</script>!')).toBe("Hello world !");
  });

  it("decodes entities", () => {
    expect(decodeEntities("Tom &amp; Jerry &#8211; &#x1F600; &lt;3")).toBe("Tom & Jerry – 😀 <3");
  });

  it("does not turn entities into live markup", () => {
    // Output is plain text (React escapes it), but make sure nothing is double-decoded.
    expect(cleanText("&amp;lt;script&amp;gt;")).toBe("&lt;script&gt;");
  });

  it("truncates on word boundaries", () => {
    const out = cleanText("alpha beta gamma delta epsilon", 18);
    expect(out.endsWith("…")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(19);
  });

  it("handles non-strings", () => {
    expect(cleanText(undefined)).toBe("");
    expect(cleanText({})).toBe("");
  });
});
