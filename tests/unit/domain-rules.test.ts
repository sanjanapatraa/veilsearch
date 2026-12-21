import { describe, expect, it } from "vitest";
import { createRuleMatcher, normalizeDomainInput, registrableDomain } from "@/lib/ranking/domain-rules";

describe("normalizeDomainInput", () => {
  it.each([
    ["https://www.Example.com/path?q=1", "example.com"],
    ["*.example.co.uk", "example.co.uk"],
    ["sub.example.com.", "sub.example.com"],
    ["example.com:8080", "example.com"],
  ])("%s -> %s", (input, out) => expect(normalizeDomainInput(input)).toBe(out));

  it.each(["", "localhost", "127.0.0.1", "exa mple.com", "-bad.com", "a..b.com"])("rejects %s", (input) =>
    expect(normalizeDomainInput(input)).toBeNull(),
  );
});

describe("createRuleMatcher", () => {
  const match = createRuleMatcher(
    [
      { domain: "spam.com", action: "block" },
      { domain: "pinterest.com", action: "lower" },
    ],
    [
      { domain: "good.spam.com", action: "raise" },
      { domain: "pinterest.com", action: "pin" },
      { domain: "example.org", action: "block" },
    ],
  );

  it("matches subdomains", () => expect(match("www.spam.com")).toBe("block"));
  it("most specific rule wins", () => expect(match("good.spam.com")).toBe("raise"));
  it("personal rules override global at equal specificity", () => expect(match("pinterest.com")).toBe("pin"));
  it("does not match lookalike domains", () => expect(match("notspam.com")).toBeUndefined());
  it("applies personal blocks", () => expect(match("docs.example.org")).toBe("block"));
});

describe("registrableDomain", () => {
  it("handles multi-part suffixes", () => expect(registrableDomain("news.bbc.co.uk")).toBe("bbc.co.uk"));
});
