import fs from "fs/promises";
import { pool } from "../db/client.js";
import { embedText } from "./embed.js";
import { Creator } from "../types/creator.js";

function formatVector(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}

export async function ingestCreators(filePath: string) {
  const raw = await fs.readFile(filePath, "utf-8");
  const creators: Creator[] = JSON.parse(raw);

  await pool.query("TRUNCATE TABLE creators;");

  for (const creator of creators) {
    const combinedText = [
      creator.bio,
      ...(creator.content_style_tags || []),
    ].join(" ");

    const embedding = await embedText(combinedText);

    await pool.query(
      `
      INSERT INTO creators (
        username,
        bio,
        content_style_tags,
        projected_score,
        follower_count,
        total_gmv_30d,
        avg_views_30d,
        engagement_rate,
        gpm,
        major_gender,
        gender_pct,
        age_ranges,
        embedding
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::vector
      )
      `,
      [
        creator.username,
        creator.bio,
        creator.content_style_tags,
        creator.projected_score,
        creator.metrics.follower_count,
        creator.metrics.total_gmv_30d,
        creator.metrics.avg_views_30d,
        creator.metrics.engagement_rate,
        creator.metrics.gpm,
        creator.metrics.demographics?.major_gender || null,
        creator.metrics.demographics?.gender_pct || null,
        creator.metrics.demographics?.age_ranges || null,
        formatVector(embedding),
      ]
    );
  }
}