import fs from "fs/promises";
import { z } from "zod";
import { pool } from "../db/client.js";
import { embedText, formatVector } from "./embed.js";

// ─── Zod schema ───────────────────────────────────────────────────────────────
const CreatorSchema = z.object({
  username: z.string().min(1),
  bio: z.string().min(1),
  content_style_tags: z.array(z.string()).min(1),
  projected_score: z.number().min(60).max(100),
  metrics: z.object({
    follower_count: z.number().nonnegative(),
    total_gmv_30d: z.number().nonnegative(),
    avg_views_30d: z.number().nonnegative(),
    engagement_rate: z.number().nonnegative(),
    gpm: z.number().nonnegative(),
    demographics: z
      .object({
        major_gender: z.string().optional(),
        gender_pct: z.number().optional(),
        age_ranges: z.array(z.string()).optional(),
      })
      .optional(),
  }),
});

const CreatorsFileSchema = z.array(CreatorSchema);
type Creator = z.infer<typeof CreatorSchema>;

// ─── Helpers ──────────────────────────────────────────────────────────────────
const BATCH_SIZE = 5;

async function embedBatch(
  creators: Creator[]
): Promise<{ creator: Creator; embedding: number[] }[]> {
  return Promise.all(
    creators.map(async (creator) => {
      const combinedText = [
        creator.bio,
        ...(creator.content_style_tags || []),
      ].join(" ");
      const embedding = await embedText(combinedText);
      return { creator, embedding };
    })
  );
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

// ─── Main export ──────────────────────────────────────────────────────────────
export async function ingestCreators(filePath: string) {
  const raw = await fs.readFile(filePath, "utf-8");

  const parseResult = CreatorsFileSchema.safeParse(JSON.parse(raw));
  if (!parseResult.success) {
    const issues = parseResult.error.issues
      .map((i) => `  • [${i.path.join(".")}] ${i.message}`)
      .join("\n");
    throw new Error(`❌ creators.json validation failed:\n${issues}`);
  }

  const creators: Creator[] = parseResult.data;
  console.log(`✓ Validated ${creators.length} creators successfully.`);

  // ── Embed all creators in batches of BATCH_SIZE ──────────────────────────
  console.log(`⚡ Embedding creators in batches of ${BATCH_SIZE}...`);
  const batches = chunkArray(creators, BATCH_SIZE);
  const embedded: { creator: Creator; embedding: number[] }[] = [];

  for (let i = 0; i < batches.length; i++) {
    const results = await embedBatch(batches[i]);
    embedded.push(...results);
    console.log(
      `  Batch ${i + 1}/${batches.length} complete (${embedded.length}/${creators.length} creators)`
    );
  }

  // ── Insert all creators in a single transaction ──────────────────────────
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    console.warn("⚠️  Truncating creators table before re-seed...");
    await client.query("TRUNCATE TABLE creators;");

    for (const { creator, embedding } of embedded) {
      await client.query(
        `
        INSERT INTO creators (
          username, bio, content_style_tags, projected_score,
          follower_count, total_gmv_30d, avg_views_30d,
          engagement_rate, gpm, major_gender, gender_pct,
          age_ranges, embedding
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::vector)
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
          creator.metrics.demographics?.gender_pct
            ? creator.metrics.demographics.gender_pct / 100
            : null,
          creator.metrics.demographics?.age_ranges || null,
          formatVector(embedding),
        ]
      );
    }

    await client.query("COMMIT");
    console.log(`✅ Transaction committed — ${creators.length} creators saved.`);

    // ── Rebuild IVFFlat index now that data exists ────────────────────────
    console.log("🔧 Rebuilding IVFFlat index on populated table...");
    await pool.query("DROP INDEX IF EXISTS creators_embedding_idx;");
    await pool.query(`
      CREATE INDEX creators_embedding_idx
      ON creators
      USING ivfflat (embedding vector_cosine_ops)
      WITH (lists = 100);
    `);
    console.log("✅ Index rebuilt successfully.");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("❌ Seed failed, transaction rolled back:", error);
    throw error;
  } finally {
    client.release();
  }
}