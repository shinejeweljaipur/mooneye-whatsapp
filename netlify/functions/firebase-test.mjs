import { fbLogMessage } from "../../lib/firebase.mjs";

export default async () => {
  const names = ["FIREBASE_PROJECT_ID", "FIREBASE_CLIENT_EMAIL", "FIREBASE_PRIVATE_KEY", "FIREBASE_DATABASE_URL"];
  const missing = names.filter((k) => !process.env[k]);
  if (missing.length) return new Response("Missing in Netlify: " + missing.join(", "));

  const result = await Promise.race([
    fbLogMessage({ type: "test", status: "ok" }).then(() => "Finished. Check whatsapp_logs in Firebase."),
    new Promise((r) => setTimeout(() => r("Timed out. Check the private key, client email and database URL."), 8000)),
  ]);
  return new Response(result);
};
