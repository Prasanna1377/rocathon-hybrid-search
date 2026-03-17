export interface Creator {
  username: string;
  bio: string;
  content_style_tags: string[];
  projected_score: number;
  metrics: {
    follower_count: number;
    total_gmv_30d: number;
    avg_views_30d: number;
    engagement_rate: number;
    gpm: number;
    demographics?: {
      major_gender?: string;
      gender_pct?: number;
      age_ranges?: string[];
    };
  };
}