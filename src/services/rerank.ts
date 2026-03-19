import { BrandProfile } from "../types/brandProfile.js";
import { RankedCreator } from "../types/rankedCreator.js";

// ─── Ranking weights & thresholds ────────────────────────────────────────────
const WEIGHTS = {
  semantic: 0.45,
  projected: 0.55,
};

const BOOSTS = {
  multiTag: 0.12,
  singleTag: 0.07,
  gender: 0.03,
  age: 0.02,
  keywordMatch: 0.06,
};

const PENALTY = {
  noCategory: 0.30,       // increased from 0.22 — off-brand creators rank lower
};

const SEMANTIC_THRESHOLD = 0.63;

const CORE_BRAND_TAGS = ["Home", "Tools & Hardware", "Computer & Office Equipment"];

const TOPIC_KEYWORDS = [
  "smart home",
  "home automation",
  "alexa",
  "google home",
  "homekit",
  "diy",
  "home improvement",
  "home office",
  "organization",
  "gadget",
  "setup",
];

// ─── CreatorRow type (mirrors SQL SELECT result) ──────────────────────────────
interface CreatorRow {
  username: string;
  bio: string;
  content_style_tags: string[];
  projected_score: string | number;
  follower_count: string | number;
  total_gmv_30d: string | number;
  avg_views_30d: string | number;
  engagement_rate: string | number;
  gpm: string | number;
  major_gender: string | null;
  gender_pct: string | number | null;
  age_ranges: string[] | null;
  semantic_score: string | number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function normalizeProjectedScore(projectedScore: number): number {
  return clamp((projectedScore - 60) / 40, 0, 1);
}

function normalizeSemanticScore(score: number): number {
  return clamp(score, 0, 1);
}

function getMatchedBrandTags(row: CreatorRow, brandProfile: BrandProfile): string[] {
  if (!brandProfile.preferredTags?.length) return [];
  const tagSet = new Set(
    (row.content_style_tags || []).map((tag) => tag.toLowerCase())
  );
  return brandProfile.preferredTags.filter((tag) =>
    tagSet.has(tag.toLowerCase())
  );
}

function getBrandBoost(
  matchedBrandTags: string[],
  row: CreatorRow,
  brandProfile: BrandProfile
): number {
  let boost = 0;

  if (matchedBrandTags.length >= 2) {
    boost += BOOSTS.multiTag;
  } else if (matchedBrandTags.length === 1) {
    boost += BOOSTS.singleTag;
  }

  if (
    brandProfile.preferredGender &&
    row.major_gender &&
    brandProfile.preferredGender.toLowerCase() === row.major_gender.toLowerCase()
  ) {
    boost += BOOSTS.gender;
  }

  if (brandProfile.preferredAgeRanges?.length && row.age_ranges?.length) {
    const rowAges = new Set(
      (row.age_ranges || []).map((age) => age.toLowerCase())
    );
    const matches = brandProfile.preferredAgeRanges.filter((age) =>
      rowAges.has(age.toLowerCase())
    ).length;
    if (matches >= 1) {
      boost += BOOSTS.age;
    }
  }

  return boost;
}

function getKeywordBoost(bio: string): number {
  const bioLower = bio.toLowerCase();
  const matched = TOPIC_KEYWORDS.filter((kw) => bioLower.includes(kw));
  if (matched.length === 0) return 0;
  // Scale boost by how many keywords matched — more matches = stronger signal
  if (matched.length >= 3) return BOOSTS.keywordMatch * 2;
  if (matched.length >= 2) return BOOSTS.keywordMatch * 1.5;
  return BOOSTS.keywordMatch;
}

function getCategoryPenalty(
  hasCategoryMatch: boolean,
  semantic: number,
  matchedBrandTags: string[]
): number {
  if (!hasCategoryMatch) {
    return semantic < SEMANTIC_THRESHOLD
      ? PENALTY.noCategory + 0.05
      : PENALTY.noCategory;
  }
  const hasCoreTag = matchedBrandTags.some((tag) =>
    CORE_BRAND_TAGS.includes(tag)
  );
  if (!hasCoreTag) {
    return 0.08;
  }
  return 0;
}

// ─── Main export ──────────────────────────────────────────────────────────────
export function rerankCreators(
  rows: CreatorRow[],
  brandProfile: BrandProfile
): RankedCreator[] {
  return rows
    .map((row) => {
      const semantic = normalizeSemanticScore(Number(row.semantic_score));
      const projected = normalizeProjectedScore(Number(row.projected_score));

      const matchedBrandTags = getMatchedBrandTags(row, brandProfile);
      const hasCategoryMatch = matchedBrandTags.length > 0;

      const brandBoost = getBrandBoost(matchedBrandTags, row, brandProfile);
      const keywordBoost = getKeywordBoost(row.bio);
      const categoryPenalty = getCategoryPenalty(hasCategoryMatch, semantic, matchedBrandTags);

      const finalScore =
        semantic * WEIGHTS.semantic +
        projected * WEIGHTS.projected +
        brandBoost +
        keywordBoost -
        categoryPenalty;

      return {
        username: row.username,
        bio: row.bio,
        content_style_tags: row.content_style_tags,
        projected_score: Number(row.projected_score),
        semantic_score: semantic,
        normalized_projected_score: projected,
        brand_boost: brandBoost,
        keyword_boost: keywordBoost,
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