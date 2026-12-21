import { getDomain } from "tldts";
import type { DomainAction, DomainRule } from "@/types/search";

/** Score multipliers per action. Tweak to make rules gentler or stronger. */
export const ACTION_MULTIPLIER: Record<DomainAction, number> = {
  block: 0,
  lower: 0.3,
  raise: 2,
  pin: 1,
};

const DOMAIN_RE = /^(?=.{1,253}$)(?:(?!-)[a-z0-9-]{1,63}(?<!-)\.)+[a-z][a-z0-9-]{0,62}$/;

/**
 * Turns user input ("https://www.Example.com/path", "*.example.com", "example.com.")
 * into a bare lowercase domain, or null if it is not a valid public hostname.
 */
export function normalizeDomainInput(input: string): string | null {
  let s = input.trim().toLowerCase();
  if (!s) return null;
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  s = s.split(/[/?#]/)[0] ?? "";
  s = s.replace(/^\*\./, "").replace(/^www\./, "").replace(/:\d+$/, "").replace(/\.$/, "");
  if (!DOMAIN_RE.test(s)) return null;
  return s;
}

/** Registrable domain ("news.bbc.co.uk" -> "bbc.co.uk"), falling back to the host. */
export function registrableDomain(hostname: string): string {
  return getDomain(hostname, { allowPrivateDomains: true }) ?? hostname;
}

/** True if host equals the rule domain or is a subdomain of it. */
export function hostMatches(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

/**
 * Builds a matcher from global and personal rules.
 * The most specific (longest) matching domain wins; for equal length, personal
 * rules beat global ones, so users can always override the global list.
 */
export function createRuleMatcher(globalRules: readonly DomainRule[], userRules: readonly DomainRule[]) {
  const entries = [
    ...globalRules.map((r) => ({ ...r, personal: false })),
    ...userRules.map((r) => ({ ...r, personal: true })),
  ].sort((a, b) => b.domain.length - a.domain.length || Number(b.personal) - Number(a.personal));

  return function match(hostname: string): DomainAction | undefined {
    const host = hostname.toLowerCase().replace(/^www\./, "");
    for (const rule of entries) {
      if (hostMatches(host, rule.domain)) return rule.action;
    }
    return undefined;
  };
}
