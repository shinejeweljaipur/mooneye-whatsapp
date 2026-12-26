import { ServerValue } from "firebase-admin/database";
import { getDb } from "../../lib/firebase.mjs";

const EVENTS = ["page_viewed", "collection_viewed", "product_viewed", "search_submitted", "product_added_to_cart", "cart_viewed", "checkout_started", "checkout_completed"];
const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type" };
const text = (v, max) => String(v ?? "").slice(0, max);

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return new Response("POST only", { status: 405, headers });
  try {
    const raw = await req.text();
    if (raw.length > 2000) return new Response("Too large", { status: 413, headers });
    const b = JSON.parse(raw);
    const visitor = text(b?.visitor, 64);
    if (!EVENTS.includes(b?.name) || !/^[\w-]{8,64}$/.test(visitor)) return new Response("Bad event", { status: 400, headers });
    const db = getDb();
    if (!db) return new Response("Firebase is off", { status: 503, headers });

    const now = Date.now();
    const day = new Date(now + 19800000).toISOString().slice(0, 10); // India date
    const amount = Number(b.amount);
    const first = await db.ref(`daily_visitors/${day}/${visitor}`).transaction((cur) => (cur === null ? now : undefined));
    const counts = { [b.name]: ServerValue.increment(1) };
    if (first.committed) counts.visitors = ServerValue.increment(1);
    await Promise.all([
      db.ref("shop_events").push({
        name: b.name, visitor, at: now,
        page: text(b.page, 200), item: text(b.item, 150),
        amount: Number.isFinite(amount) ? amount : 0, currency: text(b.currency, 3),
      }),
      db.ref(`daily_stats/${day}`).update(counts),
    ]);
    return new Response("ok", { headers });
  } catch (err) {
    console.error("shop-track failed:", err.message);
    return new Response("Error", { status: 500, headers });
  }
};

export const config = { path: "/api/shop-track", rateLimit: { windowLimit: 100, windowSize: 60, aggregateBy: ["ip", "domain"] } };
