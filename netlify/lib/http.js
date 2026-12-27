import { randomInt } from "node:crypto";

export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

// Wraps a handler so expected errors become clean JSON and unexpected ones stay private.
export const handle = (fn) => async (req, context) => {
  try {
    return json(await fn(req, context));
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message, ...e.extra }, e.status);
    console.error(e);
    return json({ error: "Something went wrong on our side. Nothing was saved. Try again in a minute." }, 500);
  }
};

export async function body(req) {
  const text = await req.text();
  if (text.length > 20_000) throw new HttpError(413, "That request is too large.");
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new HttpError(400, "The request could not be read.");
  return data;
}

export const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const normEmail = (v) => str(v, 200).toLowerCase();

export function contact(d) {
  // Hidden field that people never see; bots fill it in.
  if (d.website) throw new HttpError(400, "The request could not be read.");
  const name = str(d.name, 100), email = normEmail(d.email), phone = str(d.phone, 40);
  if (name.length < 2) throw new HttpError(400, "Enter your full name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Enter a valid email address.");
  if (phone.replace(/\D/g, "").length < 10) throw new HttpError(400, "Enter a phone number with area code.");
  return { name, email, phone };
}

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
export const newCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
export const cleanCode = (v) => str(v, 20).toUpperCase().replace(/[^A-Z0-9]/g, "");
