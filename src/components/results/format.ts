/** Relative date like "3 days ago"; falls back to a short absolute date. */
export function relativeDate(iso: string, now = Date.now()): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const diff = (now - t) / 1000;
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (diff < 0) return new Date(t).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
  if (diff < 3600) return rtf.format(-Math.max(1, Math.round(diff / 60)), "minute");
  if (diff < 86400) return rtf.format(-Math.round(diff / 3600), "hour");
  if (diff < 86400 * 30) return rtf.format(-Math.round(diff / 86400), "day");
  return new Date(t).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
}
