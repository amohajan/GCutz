import { getDatabase } from "@netlify/database";

// Runs fn with one connection. A fresh pool per request avoids reusing a socket
// that went stale while the function was asleep.
export async function withDb(fn) {
  const { pool } = getDatabase();
  pool.on("error", (e) => console.error("Idle database connection error", e));
  try {
    const client = await pool.connect();
    try {
      return await fn(client);
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

export async function transaction(client, fn) {
  await client.query("BEGIN");
  try {
    const out = await fn();
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  }
}
