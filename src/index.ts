import fs from "fs/promises";
import { searchCreators } from "./services/searchCreators.js";
import { pool } from "./db/client.js";
import { brandSmartHome } from "./config/brands/brandSmartHome.js";

async function main() {
  const searchQuery =
    "creator who reviews smart home gadgets, home upgrades, DIY home improvement tools, office setup gear, and practical household organization products";

  try {
    const results = await searchCreators(searchQuery, brandSmartHome);

    // ── Write full results JSON ─────────────────────────────────────────────
    await fs.mkdir("output", { recursive: true });
    const outputPath = `./output/${brandSmartHome.name}_results.json`;
    await fs.writeFile(outputPath, JSON.stringify(results, null, 2), "utf-8");

    // ── Write submission JSON (top 10, scores nested) ───────────────────────
    const submission = results.slice(0, 10).map(c => ({
      username: c.username,
      bio: c.bio,
      content_style_tags: c.content_style_tags,
      projected_score: c.projected_score,
      metrics: c.metrics,
      scores: {
        semantic_score: c.semantic_score,
        projected_score: c.projected_score,  // raw score 60–100 as per spec
        final_score: c.final_score,
      },
    }));
    const submissionPath = `./output/top10_results.json`;
    await fs.writeFile(submissionPath, JSON.stringify(submission, null, 2), "utf-8");

    // ── Table setup ─────────────────────────────────────────────────────────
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

    console.log(`\n✅ Search complete — ${results.length} creators ranked`);
    console.log(`📁 Full results  : ${outputPath}`);
    console.log(`📁 Top 10        : ${submissionPath} (scores nested, ready to upload)\n`);
    console.log(`\n📋 Full ranked results (${results.length} creators):\n`);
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

    results.forEach((c, i) => {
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

    // ── Spotlight: prints after full table ──────────────────────────────────
    const eliIndex = results.findIndex(r => r.username === "smart_home_build_eli");
    if (eliIndex !== -1) {
      const eli = results[eliIndex];
      console.log(`\n📍 Spotlight — smart_home_build_eli`);
      console.log(`   Rank          : #${eliIndex + 1} of ${results.length}`);
      console.log(`   Final score   : ${eli.final_score.toFixed(3)}`);
      console.log(`   Projected     : ${eli.projected_score} / 100`);
      console.log(`   Semantic      : ${eli.semantic_score.toFixed(3)}`);
      console.log(`   Matched tags  : ${eli.matched_brand_tags.join(", ") || "none"}`);
      console.log(`   Why low       : $0 GMV + projected score 63/100 despite perfect topic match\n`);
    }

  } catch (error) {
    console.error("SEARCH ERROR:", error);
  } finally {
    await pool.end();
  }
}

main();