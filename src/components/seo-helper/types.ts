export interface CurrentSEO {
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
}

export interface AISuggestions {
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  primaryKeyword: string;
  seoScore: number;
  suggestions: string[];
}

export interface PageContext {
  pageItemId: string;
  pagePath: string;
  pageLanguage: string;
  pageName: string;
}

export type ApplyStatus = "idle" | "loading" | "success" | "error";

export const calculateLocalSEOScore = (seo: CurrentSEO): number => {
  let score = 0;
  if (seo.metaTitle.length > 0) score += 20;
  if (seo.metaTitle.length >= 50 && seo.metaTitle.length <= 60) score += 20;
  if (seo.metaDescription.length > 0) score += 20;
  if (seo.metaDescription.length >= 150 && seo.metaDescription.length <= 160) score += 20;
  if (seo.metaKeywords.length > 0) score += 20;
  return score;
};
