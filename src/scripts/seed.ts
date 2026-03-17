import { ingestCreators } from "../services/ingest.js";
import { pool } from "../db/client.js";

async function main() {
  try {
    await ingestCreators("./data/creators.json");
    console.log("Seeding complete");
  } catch (error) {
    console.error("SEED ERROR:", error);
  } finally {
    await pool.end();
  }
}

main();