import { searchCreators } from "../services/searchCreators.js";
import { pool } from "../db/client.js";
import { brandSmartHome } from "../config/brands/brandSmartHome.js";

const BRAND_PROFILES: Record<string, typeof brandSmartHome> = {
  brand_smart_home: brandSmartHome,
};

// ─── Parse CLI args ───────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const queryArg = args.find((a) => a.startsWith("--query="));
const brandArg = args.find((a) => a.startsWith("--brand="));
const topNArg = args.find((a) => a.startsWith("--top="));

const query = queryArg
  ? queryArg.replace("--query=", "")
  : "creator who reviews smart home gadgets, home upgrades, DIY home improvement tools, office setup gear, and practical household organization products";

const brandKey = brandArg ? brandArg.replace("--brand=", "") : "brand_smart_home";
const topN = topNArg ? parseInt(topNArg.replace("--top=", ""), 10) : 10;

const brandProfile = BRAND_PROFILES[brandKey];
if (!brandProfile) {
  console.error(`❌ Unknown brand profile: "${brandKey}"`);
  console.error(`   Available: ${Object.keys(BRAND_PROFILES).join(", ")}`);
  process.exit(1);
}

// ─── Run search and print table ───────────────────────────────────────────────
async function main() {
  console.log(`\n🔍 Query       : ${query}`);
  console.log(`🏷️  Brand        : ${brandKey}`);
  console.log(`📊 Showing top  : ${topN}\n`);

  const results = await searchCreators(query, brandProfile);
  const top = results.slice(0, topN);

  const col = {
    rank: 4,
    username: 28,
    finalScore: 11,
    semantic: 10,
    projected: 10,
    boost: 7,
    penalty: 8,
    tags: 35,
  };

  const divider = "─".repeat(
    Object.values(col).reduce((a, b) => a + b + 3, 0)
  );

  const pad = (s: string, n: number) => s.slice(0, n).padEnd(n);
  const num = (n: number) => n.toFixed(3).padStart(6);

  console.log(divider);
  console.log(
    `${pad("#", col.rank)} | ` +
    `${pad("Username", col.username)} | ` +
    `${pad("FinalScore", col.finalScore)} | ` +
    `${pad("Semantic", col.semantic)} | ` +
    `${pad("Projected", col.projected)} | ` +
    `${pad("Boost", col.boost)} | ` +
    `${pad("Penalty", col.penalty)} | ` +
    `${pad("Matched Tags", col.tags)}`
  );
  console.log(divider);

  top.forEach((c, i) => {
    console.log(
      `${pad(String(i + 1), col.rank)} | ` +
      `${pad(c.username, col.username)} | ` +
      `${num(c.final_score).padEnd(col.finalScore)} | ` +
      `${num(c.semantic_score).padEnd(col.semantic)} | ` +
      `${num(c.normalized_projected_score).padEnd(col.projected)} | ` +
      `${num(c.brand_boost).padEnd(col.boost)} | ` +
      `${num(c.category_penalty).padEnd(col.penalty)} | ` +
      `${pad(c.matched_brand_tags.join(", ") || "none", col.tags)}`
    );
  });

  console.log(divider);
  console.log(`\nTotal ranked: ${results.length}\n`);

  await pool.end();
}

main().catch((err) => {
  console.error("SEARCH ERROR:", err);
  process.exit(1);
});