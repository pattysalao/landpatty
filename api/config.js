import { send } from "../lib/firebase.js";
import cheleHandler from "../lib/chele.js";

export default async function handler(req, res) {
  if (req.query?.chele === "1") return cheleHandler(req, res);
  if (req.method !== "GET") return send(res, 405, { error: "Método não permitido" });
  return send(res, 200, {
    firebase: {
      apiKey: process.env.FIREBASE_WEB_API_KEY || "",
      authDomain: process.env.FIREBASE_AUTH_DOMAIN || "",
      projectId: process.env.FIREBASE_PROJECT_ID || "",
      appId: process.env.FIREBASE_WEB_APP_ID || ""
    },
    captureEnabled: Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
  });
}
