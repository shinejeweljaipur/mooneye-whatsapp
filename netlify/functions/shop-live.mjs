import { getDb } from "../../lib/firebase.mjs";

const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mooneye live</title>
<style>body{font:16px system-ui;margin:0;padding:24px;background:#f5f6f8;color:#17202c}main{max-width:900px;margin:auto}#cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:20px 0}.card{background:#fff;border-radius:12px;padding:16px}.card b{display:block;font-size:30px}table{width:100%;border-collapse:collapse;background:#fff;border-radius:12px}td,th{padding:10px;text-align:left;border-bottom:1px solid #e8ebef;overflow-wrap:anywhere}</style>
<main><h1>Mooneye live</h1><div id="note">Loading...</div><div id="cards"></div><table><thead><tr><th>Time</th><th>Event</th><th>Item or page</th><th>Visitor</th></tr></thead><tbody id="rows"></tbody></table></main>
<script>
let key = sessionStorage.getItem("k") || prompt("Dashboard password") || "";
const el = (t, s) => { const e = document.createElement(t); e.textContent = s; return e; };
const names = [["live","Live now (5 min)"],["visitors","Visitors today"],["page_viewed","Page views"],["product_viewed","Product views"],["product_added_to_cart","Add to cart"],["checkout_started","Checkouts started"],["checkout_completed","Orders"]];
async function load() {
  try {
    const r = await fetch(location.pathname, { method: "POST", headers: { "x-key": key } });
    if (r.status === 401) { sessionStorage.removeItem("k"); note.textContent = "Wrong password. Refresh the page to try again."; clearInterval(timer); return; }
    if (!r.ok) throw new Error(await r.text());
    sessionStorage.setItem("k", key);
    const d = await r.json();
    note.textContent = "Updated " + new Date().toLocaleTimeString();
    cards.replaceChildren(...names.map(([k, label]) => { const c = el("div", label); c.className = "card"; c.prepend(el("b", d.stats[k] || 0)); return c; }));
    rows.replaceChildren(...d.events.map((e) => { const tr = document.createElement("tr"); tr.append(el("td", new Date(e.at).toLocaleTimeString()), el("td", e.name.replaceAll("_", " ")), el("td", e.item || e.page || ""), el("td", e.visitor.slice(0, 6))); return tr; }));
  } catch (e) { note.textContent = "Could not load: " + e.message; }
}
const note = document.getElementById("note"), cards = document.getElementById("cards"), rows = document.getElementById("rows");
const timer = setInterval(() => { if (!document.hidden) load(); }, 20000);
load();
</script></html>`;

export default async (req) => {
  if (req.method === "GET") return new Response(page, { headers: { "content-type": "text/html; charset=utf-8" } });
  const pass = process.env.DASHBOARD_PASSWORD;
  if (!pass || req.headers.get("x-key") !== pass) return new Response("Unauthorized", { status: 401 });
  const db = getDb();
  if (!db) return new Response("Firebase is off", { status: 503 });
  const now = Date.now();
  const day = new Date(now + 19800000).toISOString().slice(0, 10); // India date
  const [s, e] = await Promise.all([db.ref(`daily_stats/${day}`).get(), db.ref("shop_events").limitToLast(300).get()]);
  const events = Object.values(e.val() || {}).sort((a, b) => b.at - a.at);
  const live = new Set(events.filter((x) => now - x.at < 300000).map((x) => x.visitor)).size;
  return Response.json({ stats: { ...(s.val() || {}), live }, events: events.slice(0, 50) }, { headers: { "cache-control": "no-store" } });
};

export const config = { path: "/live", rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] } };
