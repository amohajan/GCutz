import { createHash, timingSafeEqual } from "node:crypto";
import { HttpError } from "./http.js";

const sha = (s) => createHash("sha256").update(s).digest();

export function requireOwner(req) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw new HttpError(503, "The owner page is off until ADMIN_PASSWORD is set in Netlify.");
  const given = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  let decoded = "";
  try {
    decoded = decodeURIComponent(given);
  } catch { /* treated as a wrong password */ }
  if (!timingSafeEqual(sha(decoded), sha(expected))) throw new HttpError(401, "That password is not right.");
}
