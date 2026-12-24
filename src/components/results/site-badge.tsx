/** Letter avatar for a site (no third-party favicon requests, so no tracking). */
export function SiteBadge({ host }: { host: string }) {
  let h = 0;
  for (let i = 0; i < host.length; i++) h = (h * 31 + host.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  return (
    <span
      aria-hidden
      className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-border text-[11px] font-semibold uppercase"
      style={{
        background: `linear-gradient(135deg, hsl(${hue} 70% 55% / 0.22), hsl(${(hue + 50) % 360} 70% 55% / 0.08))`,
        color: `hsl(${hue} 70% 68%)`,
      }}
    >
      {host.replace(/^www\./, "").charAt(0)}
    </span>
  );
}
