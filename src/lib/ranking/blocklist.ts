import type { DomainRule } from "@/types/search";

/**
 * Global domain rules applied for everyone, before personal rules.
 *
 * - "block": content farms and sites that scrape and republish Stack Overflow,
 *   GitHub issues or documentation with ads. Users can override any entry with
 *   their own rule (e.g. "raise").
 * - "lower": large sites that tend to crowd out more useful results in web search.
 *
 * Add a domain on its own line; subdomains are covered automatically.
 */

const BLOCKED = [
  // Stack Overflow / GitHub scrapers
  "githubhelp.com",
  "gitmemory.com",
  "issueexplorer.com",
  "newbedev.com",
  "exchangetuts.com",
  "stackoom.com",
  "stackovernet.com",
  "itecnote.com",
  "coder.social",
  "codeleading.com",
  "programmerah.com",
  "javaer101.com",
  "kknews.cc",
  "qa.wujigu.com",
  "developpaper.com",
  "titanwolf.org",
  "pythonissues.com",
  "dev.to.lc",
  "solveforum.com",
  "fixeme.com",
  "codegrepr.com",
  "techtalk7.com",
  "tutorialmore.com",
  "anycodings.com",
  "errorsandanswers.com",
  "w3coded.com",
  "ostack.cn",
  "stackanswers.net",
  // Content farms / low-quality Q&A
  "answerbag.com",
  "answers.com",
  "ask.com",
  "ehow.com",
  "wikihow.com.tr",
  "reference.com",
  "thegeekpage.com",
];

const LOWERED = ["pinterest.com", "pinterest.co.uk", "pinterest.ca", "pinterest.de", "pinterest.fr", "quora.com"];

export const GLOBAL_RULES: readonly DomainRule[] = Object.freeze([
  ...BLOCKED.map((domain) => ({ domain, action: "block" as const })),
  ...LOWERED.map((domain) => ({ domain, action: "lower" as const })),
]);
