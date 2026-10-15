import { buildChapters } from "./chapters";
import { applyBridgeDraft, bridgePrompt, buildTemplate } from "./copy";
import { callCursorBridge, resolveBridgeSettings } from "./cursor-bridge";
import { extractProduct } from "./extract";
import { fetchPublicHtml } from "./fetch-page";
import { messages } from "./messages";
import { parseDuration, parseTimeLines } from "./time";
import { SuggestError, type BilingualSuggestion, type Language, type ProductFacts, type SuggestInput, type Suggestion } from "./types";

type PreparedPage = {
  product: ProductFacts;
  durationSeconds: number;
  points: ReturnType<typeof parseTimeLines>;
  bridge: SuggestInput["bridge"];
  music?: string;
};

export async function suggest(input: SuggestInput): Promise<Suggestion> {
  const language: Language = input.language === "vi" ? "vi" : "en";
  const prepared = await prepare(input, language);
  return compose(prepared, language);
}

export async function suggestBoth(input: Omit<SuggestInput, "language">): Promise<BilingualSuggestion> {
  const prepared = await prepare(input, "vi");
  const [vi, en] = await Promise.all([compose(prepared, "vi"), compose(prepared, "en")]);
  return { vi, en };
}

async function prepare(input: Omit<SuggestInput, "language">, language: Language): Promise<PreparedPage> {
  const copy = messages(language);
  const url = input.url?.trim() ?? "";
  if (!url) throw new SuggestError(copy.badUrl);

  let pageUrl: URL;
  try {
    pageUrl = new URL(url);
  } catch {
    throw new SuggestError(copy.badUrl);
  }
  if (pageUrl.protocol !== "http:" && pageUrl.protocol !== "https:") throw new SuggestError(copy.badUrl);

  const html = input.html ?? (await fetchPublicHtml(pageUrl.toString(), language));
  const product = extractProduct(html, pageUrl.toString());
  if (!product.name) throw new SuggestError(copy.empty, 422);

  return {
    product,
    durationSeconds: parseDuration(input.duration, language),
    points: parseTimeLines(input.times, language),
    bridge: input.bridge,
    music: input.music,
  };
}

async function compose(prepared: PreparedPage, language: Language): Promise<Suggestion> {
  const copy = messages(language);
  const chapters = buildChapters({ language, durationSeconds: prepared.durationSeconds, points: prepared.points });
  const template = buildTemplate({
    product: prepared.product,
    language,
    chapters: chapters.chapters,
    warnings: chapters.warnings,
    music: prepared.music,
  });

  if (prepared.bridge === null) return template;
  const settings = resolveBridgeSettings(prepared.bridge);
  if (!settings) return template;

  const prompt = bridgePrompt(prepared.product, language, template.chapters);
  try {
    const result = await callCursorBridge({ ...settings, ...prompt, language });
    const draft = applyBridgeDraft(template, result, prepared.music);
    return { ...draft, warnings: template.warnings };
  } catch (error) {
    const warning = error instanceof Error ? error.message : copy.bridgeFailed("unknown");
    return { ...template, warnings: [...template.warnings, warning] };
  }
}
