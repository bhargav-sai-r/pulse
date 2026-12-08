// Pulse feed proxy - a free Cloudflare Worker that fetches the feeds for the page and adds CORS headers.
// Only the feed hosts listed below are allowed, so it can't be abused as an open proxy.
// Deploy: dash.cloudflare.com -> Workers & Pages -> Create -> "Hello World" worker -> Edit code -> paste this -> Deploy.
// Then set PROXY in index.html to "https://<your-worker>.workers.dev/?url=".
// If you add a source in index.html, add its host here too.
const ALLOWED = new Set([
  "9to5mac.com",
  "agmetalminer.com",
  "andrewchen.substack.com",
  "aswathdamodaran.blogspot.com",
  "awealthofcommonsense.com",
  "cutlefish.substack.com",
  "departmentofproduct.substack.com",
  "economictimes.indiatimes.com",
  "feeds.arstechnica.com",
  "feeds.bbci.co.uk",
  "feeds.feedburner.com",
  "feeds.npr.org",
  "feeds.transistor.fm",
  "finshots.in",
  "foreignpolicy.com",
  "fortune.com",
  "freefincal.com",
  "hnrss.org",
  "huggingface.co",
  "im-mining.com",
  "importai.substack.com",
  "indianexpress.com",
  "knowledge.wharton.upenn.edu",
  "magazine.sebastianraschka.com",
  "news.google.com",
  "news.un.org",
  "ofdollarsanddata.com",
  "responsiblestatecraft.org",
  "restofworld.org",
  "rss.dw.com",
  "simonwillison.net",
  "sloanreview.mit.edu",
  "sports.yahoo.com",
  "sportstar.thehindu.com",
  "thedailybrief.zerodha.com",
  "thediplomat.com",
  "theprint.in",
  "tldr.tech",
  "warontherocks.com",
  "www.aljazeera.com",
  "www.cbssports.com",
  "www.economist.com",
  "www.elenaverna.com",
  "www.engadget.com",
  "www.espn.com",
  "www.espncricinfo.com",
  "www.firstpost.com",
  "www.formula1.com",
  "www.france24.com",
  "www.generalist.com",
  "www.hindustantimes.com",
  "www.indiatoday.in",
  "www.interconnects.ai",
  "www.jagoinvestor.com",
  "www.latent.space",
  "www.lennysnewsletter.com",
  "www.livemint.com",
  "www.mckinsey.com",
  "www.mining-technology.com",
  "www.news.aakashg.com",
  "www.news18.com",
  "www.northernminer.com",
  "www.notboring.co",
  "www.oneusefulthing.org",
  "www.productcompass.pm",
  "www.producttalk.org",
  "www.romanpichler.com",
  "www.safalniveshak.com",
  "www.skysports.com",
  "www.svpg.com",
  "www.technologyreview.com",
  "www.thehindu.com",
  "www.thehindubusinessline.com",
  "www.theregister.com",
  "www.theverge.com",
  "www.tomshardware.com",
  "www.valueresearchonline.com",
  "www.visualcapitalist.com",
  "www.wired.com",
  "www.youtube.com",
  "zerodha.com",
]);

export default {
  async fetch(request) {
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const target = new URL(request.url).searchParams.get("url");
    let u;
    try { u = new URL(target); } catch { return new Response("Pass ?url=<feed url>", { status: 400, headers: cors }); }
    if (u.protocol !== "https:" || !ALLOWED.has(u.hostname)) return new Response("Host not allowed", { status: 403, headers: cors });
    const upstream = await fetch(u.href, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; PulseFeed/1.0)", "Accept": "application/rss+xml, application/atom+xml, application/xml, */*" },
      cf: { cacheTtl: 300, cacheEverything: true },   // edge-cache each feed for 5 minutes
    });
    const body = await upstream.arrayBuffer();
    return new Response(body, {
      status: upstream.status,
      headers: { ...cors, "Content-Type": upstream.headers.get("Content-Type") || "application/xml", "Cache-Control": "public, max-age=300" },
    });
  },
};
