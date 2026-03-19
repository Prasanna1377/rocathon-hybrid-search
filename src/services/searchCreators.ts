import { retrieveTopCreators } from "./retrieval.js";
import { rerankCreators } from "./rerank.js";
import { BrandProfile } from "../types/brandProfile.js";

export async function searchCreators(query: string, brandProfile: BrandProfile) {
  const retrieved = await retrieveTopCreators(query, 75);
  return rerankCreators(retrieved, brandProfile);
}