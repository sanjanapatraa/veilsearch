#!/usr/bin/env node
/**
 * Mock SearXNG backend for offline development, CI and end-to-end tests.
 * Mimics the JSON shape of SearXNG's /search, /autocompleter, /healthz and
 * /image_proxy endpoints with deterministic, query-dependent fixtures.
 *
 *   node scripts/mock-searxng.mjs            # http://localhost:8080
 *   PORT=9090 node scripts/mock-searxng.mjs
 *   MOCK_SHARED_SECRET=abc node scripts/mock-searxng.mjs   # require X-VeilSearch-Key
 */
import http from "node:http";
import zlib from "node:zlib";

/** A small violet-to-cyan gradient PNG (real SearXNG proxies only raster images). */
function gradientPng(w = 160, h = 120) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const t = (x / w + y / h) / 2;
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = Math.round(0x7c + (0x06 - 0x7c) * t);
      raw[o + 1] = Math.round(0x3a + (0xb6 - 0x3a) * t);
      raw[o + 2] = Math.round(0xed + (0xd4 - 0xed) * t);
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
const PNG = gradientPng();

const PORT = Number(process.env.PORT ?? 8080);
const SECRET = process.env.MOCK_SHARED_SECRET ?? "";

const SITES = [
  { host: "en.wikipedia.org", path: "/wiki/", engines: ["wikipedia", "duckduckgo"], base: 9 },
  { host: "developer.mozilla.org", path: "/en-US/docs/", engines: ["duckduckgo", "startpage", "mdn"], base: 7 },
  { host: "github.com", path: "/topics/", engines: ["startpage", "github"], base: 6 },
  { host: "stackoverflow.com", path: "/questions/tagged/", engines: ["duckduckgo", "stackoverflow"], base: 5.5 },
  { host: "www.reddit.com", path: "/r/", engines: ["startpage"], base: 4 },
  { host: "news.ycombinator.com", path: "/item?q=", engines: ["mojeek"], base: 3.5 },
  { host: "www.pinterest.com", path: "/search/pins/?q=", engines: ["startpage", "duckduckgo"], base: 3.2 },
  { host: "arxiv.org", path: "/a/", engines: ["arxiv"], base: 3 },
  { host: "medium.com", path: "/tag/", engines: ["mojeek", "duckduckgo"], base: 2.8 },
  { host: "www.w3schools.com", path: "/", engines: ["duckduckgo"], base: 2.6 },
  { host: "docs.python.org", path: "/3/search.html?q=", engines: ["startpage"], base: 2.4 },
  { host: "www.bbc.com", path: "/news/", engines: ["duckduckgo news", "startpage"], base: 2.2 },
];

function slug(q) {
  return encodeURIComponent(q.trim().toLowerCase().replace(/\s+/g, "_")).slice(0, 80);
}

function webResults(q, page) {
  const s = slug(q);
  const results = SITES.map((site, i) => ({
    url: `https://${site.host}${site.path}${s}${page > 1 ? `_p${page}` : ""}`,
    title: `${q} – ${site.host.replace(/^www\./, "")}${page > 1 ? ` (page ${page})` : ""}`,
    content: `A <b>sample</b> result about “${q}” from ${site.host}. This fixture exists so VeilSearch can be developed offline &amp; tested deterministically.`,
    engine: site.engines[0],
    engines: site.engines,
    score: site.base / page,
    category: "general",
    template: "default.html",
    positions: [i + 1],
    parsed_url: ["https", site.host, `${site.path}${s}`, "", "", ""],
    thumbnail: "",
    img_src: "",
    priority: "",
    pubdate: "",
    publishedDate: i % 3 === 0 ? "2026-11-02T09:30:00" : null,
  }));
  // Duplicate with tracking params (VeilSearch should merge it with the first result).
  results.push({
    ...results[0],
    url: `${results[0].url}?utm_source=newsletter&utm_medium=email`,
    engine: "mojeek",
    engines: ["mojeek"],
    score: 1,
    positions: [5],
  });
  // Spam domain (VeilSearch's global blocklist should drop it).
  results.push({
    ...results[1],
    url: `https://www.answerbag.com/q_${s}`,
    title: `${q}: TOP 10 BEST answers 2026!!!`,
    content: "Click here for the best answers. Sponsored.",
    engine: "duckduckgo",
    engines: ["duckduckgo"],
    score: 6.5,
  });
  // Unsafe scheme (must be dropped by the app).
  results.push({ ...results[2], url: "javascript:alert(1)", title: "<script>alert(1)</script>", score: 0.5 });
  return results;
}

function imageResults(q) {
  const colors = ["7c3aed", "06b6d4", "f472b6", "22c55e", "f59e0b", "3b82f6", "ef4444", "14b8a6"];
  return Array.from({ length: 16 }, (_, i) => ({
    url: `https://images.example.org/${slug(q)}/${i}`,
    title: `${q} image ${i + 1}`,
    content: "",
    engine: i % 2 ? "duckduckgo images" : "bing images",
    engines: [i % 2 ? "duckduckgo images" : "bing images"],
    template: "images.html",
    img_src: `https://img.example.org/${colors[i % colors.length]}/${400 + (i % 4) * 80}x${300 + (i % 3) * 90}.png`,
    thumbnail_src: `https://img.example.org/${colors[i % colors.length]}/200x150.png`,
    resolution: `${400 + (i % 4) * 80} x ${300 + (i % 3) * 90}`,
    source: "images.example.org",
    score: 16 - i,
    category: "images",
    positions: [i + 1],
  }));
}

function newsResults(q) {
  return webResults(q, 1).slice(0, 8).map((r, i) => ({
    ...r,
    category: "news",
    engine: "duckduckgo news",
    engines: ["duckduckgo news"],
    publishedDate: new Date(Date.UTC(2026, 11, 20 - i, 8)).toISOString(),
    thumbnail: `https://img.example.org/7c3aed/160x90.png`,
  }));
}

function videoResults(q) {
  return Array.from({ length: 8 }, (_, i) => ({
    url: `https://www.youtube.com/watch?v=mock${i}${slug(q).slice(0, 6)}`,
    title: `${q} explained – part ${i + 1}`,
    content: `Video about ${q}.`,
    engine: "youtube",
    engines: ["youtube"],
    template: "videos.html",
    thumbnail: `https://img.example.org/06b6d4/320x180.png`,
    length: `${3 + i}:${String(10 + i * 3).padStart(2, "0")}`,
    author: "VeilSearch Fixtures",
    score: 8 - i,
    category: "videos",
    positions: [i + 1],
  }));
}

function search(params) {
  const q = (params.get("q") ?? "").trim();
  const page = Math.max(1, Number(params.get("pageno") ?? 1) || 1);
  const category = (params.get("categories") ?? "general").split(",")[0];

  if (q.startsWith("!!")) return { redirect: `https://duckduckgo.com/?q=${encodeURIComponent(q.slice(2).replace(/^\w+\s*/, ""))}` };

  let results;
  if (category === "images") results = imageResults(q);
  else if (category === "news") results = newsResults(q);
  else if (category === "videos") results = videoResults(q);
  else results = webResults(q, page);

  const lower = q.toLowerCase();
  return {
    query: q,
    results,
    answers: /^\d+\s*[+\-*/]\s*\d+$/.test(q) ? [{ answer: String(Function(`"use strict";return (${q})`)()), engine: "calculator", template: "answer/legacy.html" }] : [],
    corrections: lower === "javasript" ? ["javascript"] : [],
    infoboxes:
      page === 1 && category === "general"
        ? [
            {
              infobox: q.replace(/\b\w/g, (c) => c.toUpperCase()),
              id: `https://en.wikipedia.org/wiki/${slug(q)}`,
              content: `${q} is the subject of this sample infobox, shown above the results when Wikipedia or Wikidata has an entry.`,
              img_src: "https://img.example.org/7c3aed/240x240.png",
              urls: [
                { title: "Wikipedia", url: `https://en.wikipedia.org/wiki/${slug(q)}` },
                { title: "Official website", url: "https://example.org/" },
              ],
              attributes: [
                { label: "Type", value: "Fixture" },
                { label: "Source", value: "Mock SearXNG" },
              ],
              engine: "wikipedia",
              engines: ["wikipedia", "wikidata"],
            },
          ]
        : [],
    suggestions: [`${q} tutorial`, `${q} vs alternatives`, `what is ${q}`, `${q} 2026`],
    unresponsive_engines: [["bing", "timeout"]],
  };
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const send = (status, body, type = "application/json") => {
    res.writeHead(status, { "content-type": type });
    res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };

  if (url.pathname === "/healthz") return send(200, "OK", "text/plain");

  if (url.pathname === "/image_proxy") {
    return send(200, PNG, "image/png");
  }

  if (SECRET && req.headers["x-veilsearch-key"] !== SECRET) return send(404, "", "text/plain");

  if (url.pathname === "/search") {
    if (url.searchParams.get("format") !== "json") return send(403, "", "text/plain");
    const data = search(url.searchParams);
    if (data.redirect) {
      res.writeHead(302, { location: data.redirect });
      return res.end();
    }
    return setTimeout(() => send(200, data), 120);
  }

  if (url.pathname === "/config") {
    const engine = (name, categories, shortcut) => ({ name, categories, shortcut, enabled: true });
    return send(200, {
      engines: [
        engine("google", ["general", "web"], "go"),
        engine("bing", ["general", "web"], "bi"),
        engine("brave", ["general", "web"], "br"),
        engine("duckduckgo", ["general", "web"], "ddg"),
        engine("qwant", ["general", "web"], "qw"),
        engine("wikipedia", ["general"], "wp"),
        engine("github", ["it"], "gh"),
        engine("bing images", ["images"], "bii"),
        engine("duckduckgo images", ["images"], "ddi"),
        engine("duckduckgo news", ["news"], "ddn"),
        engine("bing news", ["news"], "bin"),
        engine("youtube", ["videos"], "yt"),
        { name: "disabled engine", categories: ["general"], enabled: false },
      ],
    });
  }

  if (url.pathname === "/autocompleter") {
    const q = (url.searchParams.get("q") ?? "").trim();
    const list = q ? [`${q}`, `${q} tutorial`, `${q} meaning`, `${q} examples`, `${q} vs`, `best ${q}`].slice(1) : [];
    return send(200, req.headers["x-requested-with"] === "XMLHttpRequest" ? list : [q, list]);
  }

  return send(404, "", "text/plain");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Mock SearXNG listening on http://127.0.0.1:${PORT}${SECRET ? " (shared secret required)" : ""}`);
});
