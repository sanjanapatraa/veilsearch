/**
 * The site's public origin. A configured URL wins; otherwise it comes from the request,
 * so one Docker image works at localhost, a LAN address or a domain.
 */
function originOf(req: Request): { base: string; configured: boolean } {
  const configured = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return { base: configured.replace(/\/+$/, ""), configured: true };
  const url = new URL(req.url);
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? url.host;
  const scheme = proto === "https" || proto === "http" ? proto : url.protocol.replace(":", "");
  // Host header values are restricted to hostname[:port] characters.
  const safeHost = /^[a-z0-9.-]+(:\d{1,5})?$|^\[[0-9a-f:]+\](:\d{1,5})?$/i.test(host) ? host : url.host;
  return { base: `${scheme}://${safeHost}`, configured: false };
}

/** OpenSearch description: lets browsers offer "Add VeilSearch" as a search engine. */
export function GET(req: Request) {
  const { base, configured } = originOf(req);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/" xmlns:moz="http://www.mozilla.org/2006/browser/search/">
  <ShortName>VeilSearch</ShortName>
  <Description>Private metasearch: no tracking, no ads.</Description>
  <InputEncoding>UTF-8</InputEncoding>
  <Image width="32" height="32" type="image/svg+xml">${base}/icon.svg</Image>
  <Url type="text/html" method="get" template="${base}/search?q={searchTerms}"/>
  <Url type="application/x-suggestions+json" method="get" template="${base}/api/suggest?format=opensearch&amp;q={searchTerms}"/>
  <moz:SearchForm>${base}/</moz:SearchForm>
</OpenSearchDescription>`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/opensearchdescription+xml; charset=utf-8",
      // Derived from the Host header: never let a shared cache keep it.
      "Cache-Control": configured ? "public, max-age=86400" : "private, max-age=3600",
      Vary: "Host",
    },
  });
}
