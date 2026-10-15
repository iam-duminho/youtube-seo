export type Language = "en" | "vi";

export type ProductFacts = {
  url: string;
  name: string;
  brand: string;
  manufacturer: string;
  series: string;
  category: string;
  scale: string;
  specifications: string;
  sculptor: string;
  painter: string;
  price: string;
  release: string;
  height: string;
  catchCopy: string;
  description: string;
};

export type Chapter = {
  at: number;
  stamp: string;
  label: string;
};

export type BridgeProvider = "openai-compatible" | "anthropic" | "gemini" | "cursor";

export type BridgeSettings = {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
};

export type Suggestion = {
  language: Language;
  sourceUrl: string;
  engine: "template" | "bridge";
  bridge: { provider: BridgeProvider; model: string } | null;
  product: ProductFacts;
  title: string;
  summary: string;
  seo: string;
  chapters: Chapter[];
  chapterText: string;
  hashtags: string[];
  hashtagText: string;
  description: string;
  tags: string[];
  tagsText: string;
  warnings: string[];
};

export type BilingualSuggestion = {
  vi: Suggestion;
  en: Suggestion;
};

export type SuggestInput = {
  url: string;
  language?: Language;
  duration?: string;
  times?: string;
  html?: string;
  /** Music license text written into the description above the disclaimer. */
  music?: string;
  /** `null` keeps the built-in template. An object overrides the server key for this call. */
  bridge?: BridgeSettings | null;
};

export class SuggestError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "SuggestError";
    this.status = status;
  }
}

export const HTML_MAX_BYTES = 2_000_000;
export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 5000;
export const TAGS_MAX = 500;
export const HASHTAG_MAX = 15;
export const CHAPTER_GAP_SECONDS = 10;
