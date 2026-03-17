import { pool } from "../db/client.js";
import { embedText } from "./embed.js";

function formatVector(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}

export async function retrieveTopCreators(query: string, limit = 50) {
  const queryEmbedding = await embedText(query);

  const result = await pool.query(
    `
    SELECT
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
      1 - (embedding <=> $1::vector) AS semantic_score
    FROM creators
    ORDER BY embedding <=> $1::vector
    LIMIT $2
    `,
    [formatVector(queryEmbedding), limit]
  );

  return result.rows;
}