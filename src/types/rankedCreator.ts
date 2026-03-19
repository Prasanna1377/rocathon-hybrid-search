export interface RankedCreator {
  username: string;
  bio: string;
  content_style_tags: string[];
  projected_score: number;
  semantic_score: number;
  normalized_projected_score: number;
  brand_boost: number;
  keyword_boost: number;
  category_penalty: number;
  final_score: number;
  matched_brand_tags: string[];
  has_category_match: boolean;
  metrics: {
    follower_count: number;
    total_gmv_30d: number;
    avg_views_30d: number;
    engagement_rate: number;
    gpm: number;
    demographics: {
      major_gender: string | null;
      gender_pct: number | null;
      age_ranges: string[] | null;
    };
  };
}