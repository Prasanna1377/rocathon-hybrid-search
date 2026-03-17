import fs from "fs/promises";
import { searchCreators } from "./services/searchCreators.js";
import { pool } from "./db/client.js";
import { brandSmartHome } from "./config/brands/brandSmartHome.js";

async function main() {
  const searchQuery =
    "creator who reviews smart home gadgets, home upgrades, DIY home improvement tools, office setup gear, and practical household organization products";

  try {
    const results = await searchCreators(searchQuery, brandSmartHome);

    await fs.mkdir("output", { recursive: true });

    const outputPath = `./output/${brandSmartHome.name}_results.json`;

    await fs.writeFile(outputPath, JSON.stringify(results, null, 2), "utf-8");

    console.log("Search complete");
    console.log(`Saved results to ${outputPath}`);
    console.log(`Total ranked creators: ${results.length}`);
    console.log("Top 5 creators:");

    results.slice(0, 5).forEach((creator, index) => {
      console.log(
        `${index + 1}. ${creator.username} | final_score=${creator.final_score.toFixed(3)} | matched_tags=${creator.matched_brand_tags.join(", ") || "none"}`
      );
    });
  } catch (error) {
    console.error("SEARCH ERROR:", error);
  } finally {
    await pool.end();
  }
}

main();