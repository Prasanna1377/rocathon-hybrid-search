import pg from "pg";
import { env } from "../config/env.js";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10,                  // max connections in pool
  idleTimeoutMillis: 30000, // close idle connections after 30s
  connectionTimeoutMillis: 5000, // fail fast if DB unreachable after 5s
});

pool.on("error", (err) => {
  console.error("❌ Unexpected database pool error:", err);
  process.exit(1);
});