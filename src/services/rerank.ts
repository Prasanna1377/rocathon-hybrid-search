import { BrandProfile } from "../types/brandProfile.js";
import { RankedCreator } from "../types/rankedCreator.js";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function normalizeProjectedScore(projectedScore: number): number {
  return clamp((projectedScore - 60) / 40, 0, 1);
}

function normalizeSemanticScore(score: number): number {
  return clamp(score, 0, 1);
}

function getMatchedBrandTags(row: any, brandProfile: BrandProfile): string[] {
  if (!brandProfile.preferredTags?.length) return [];

  const tagSet = new Set(
    (row.content_style_tags || []).map((tag: string) => tag.toLowerCase())
  );

  return brandProfile.preferredTags.filter((tag) =>
    tagSet.has(tag.toLowerCase())
  );
}

function getBrandBoost(
  matchedBrandTags: string[],
  row: any,
  brandProfile: BrandProfile
): number {
  let boost = 0;

  if (matchedBrandTags.length >= 2) {
    boost += 0.12;
  } else if (matchedBrandTags.length === 1) {
    boost += 0.07;
  }

  if (
    brandProfile.preferredGender &&
    row.major_gender &&
    brandProfile.preferredGender.toLowerCase() === row.major_gender.toLowerCase()
  ) {
    boost += 0.01;
  }

  if (brandProfile.preferredAgeRanges?.length && row.age_ranges?.length) {
    const rowAges = new Set(
      (row.age_ranges || []).map((age: string) => age.toLowerCase())
    );

    const matches = brandProfile.preferredAgeRanges.filter((age) =>
      rowAges.has(age.toLowerCase())
    ).length;

    if (matches >= 1) {
      boost += 0.01;
    }
  }

  return boost;
}

function getCategoryPenalty(hasCategoryMatch: boolean): number {
  return hasCategoryMatch ? 0 : 0.22;
}

export function rerankCreators(
  rows: any[],
  brandProfile: BrandProfile
): RankedCreator[] {
  return rows
    .map((row) => {
      const semantic = normalizeSemanticScore(Number(row.semantic_score));
      const projected = normalizeProjectedScore(Number(row.projected_score));

      const matchedBrandTags = getMatchedBrandTags(row, brandProfile);
      const hasCategoryMatch = matchedBrandTags.length > 0;

      const brandBoost = getBrandBoost(
        matchedBrandTags,
        row,
        brandProfile
      );

      const categoryPenalty = getCategoryPenalty(hasCategoryMatch);

      const finalScore =
        semantic * 0.45 +
        projected * 0.55 +
        brandBoost -
        categoryPenalty;

      return {
        username: row.username,
        bio: row.bio,
        content_style_tags: row.content_style_tags,
        projected_score: Number(row.projected_score),
        semantic_score: semantic,
        normalized_projected_score: projected,
        brand_boost: brandBoost,
        category_penalty: categoryPenalty,
        final_score: finalScore,
        matched_brand_tags: matchedBrandTags,
        has_category_match: hasCategoryMatch,
        metrics: {
          follower_count: Number(row.follower_count),
          total_gmv_30d: Number(row.total_gmv_30d),
          avg_views_30d: Number(row.avg_views_30d),
          engagement_rate: Number(row.engagement_rate),
          gpm: Number(row.gpm),
          demographics: {
            major_gender: row.major_gender ?? null,
            gender_pct: row.gender_pct ? Number(row.gender_pct) : null,
            age_ranges: row.age_ranges ?? null,
          },
        },
      };
    })
    .sort((a, b) => b.final_score - a.final_score);
}