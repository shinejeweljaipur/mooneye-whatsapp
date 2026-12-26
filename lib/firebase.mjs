// Firebase Realtime Database (server side, via firebase-admin).
// Needs: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, FIREBASE_DATABASE_URL
// If any are not set, nothing is saved and the function log names the missing ones.
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";

const REQUIRED = ["FIREBASE_PROJECT_ID", "FIREBASE_CLIENT_EMAIL", "FIREBASE_PRIVATE_KEY", "FIREBASE_DATABASE_URL"];

let db = null;
export function getDb() {
  if (db) return db;
  const e = process.env;
  const missing = REQUIRED.filter((k) => !e[k]);
  if (missing.length) {
    console.warn("Firebase is off. Missing:", missing.join(", "));
    return null;
  }
  if (!getApps().length) {
    initializeApp({
      credential: cert({
        projectId: e.FIREBASE_PROJECT_ID.trim(),
        clientEmail: e.FIREBASE_CLIENT_EMAIL.trim(),
        // removes outer quotes if they were pasted, and restores line breaks
        privateKey: e.FIREBASE_PRIVATE_KEY.trim().replace(/^"|"$/g, "").replace(/\\n/g, "\n"),
      }),
      databaseURL: e.FIREBASE_DATABASE_URL.trim(),
    });
  }
  db = getDatabase();
  return db;
}

const clean = (obj) => JSON.parse(JSON.stringify(obj ?? null)); // drops undefined values

// Create/overwrite the main fields of an order (keeps history and other children)
export async function fbSaveOrder(orderId, data) {
  try {
    const d = getDb(); if (!d) return;
    await d.ref(`orders/${orderId}`).update(clean({ ...data, updatedAt: Date.now() }));
  } catch (err) { console.error("Firebase saveOrder failed:", err.message); }
}

// Set the order's current status and add an entry to its history
export async function fbSetStatus(orderId, status, extra = {}) {
  try {
    const d = getDb(); if (!d) return;
    const now = Date.now();
    await d.ref(`orders/${orderId}`).update(clean({ status, updatedAt: now, ...extra }));
    await d.ref(`orders/${orderId}/history`).push(clean({ status, at: now, ...extra }));
  } catch (err) { console.error("Firebase setStatus failed:", err.message); }
}

// One row per WhatsApp message sent (or failed)
export async function fbLogMessage(entry) {
  try {
    const d = getDb(); if (!d) return;
    await d.ref("whatsapp_logs").push(clean({ ...entry, at: Date.now() }));
  } catch (err) { console.error("Firebase logMessage failed:", err.message); }
}
