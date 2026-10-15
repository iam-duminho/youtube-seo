import { chapterBlock } from "./chapters";
import { parseModelJson } from "./cursor-bridge";
import { titleCase } from "./title-case";
import {
  DESCRIPTION_MAX,
  HASHTAG_MAX,
  TAGS_MAX,
  TITLE_MAX,
  type BridgeProvider,
  type Chapter,
  type Language,
  type ProductFacts,
  type Suggestion,
} from "./types";

const HASHTAG_STOP = new Set(["the", "a", "an", "and", "of", "for", "with"]);

export const DISCLAIMER = `📌 **TUYÊN BỐ MIỄN TRỪ TRÁCH NHIỆM**
Video được tạo ra với mục đích chia sẻ kiến thức, giới thiệu và đánh giá sản phẩm, giao lưu với cộng đồng đam mê mô hình nói riêng cũng như giới sưu tầm nói chung.

Mọi nhân vật, hình ảnh, thương hiệu và quyền sở hữu trí tuệ liên quan thuộc về chủ sở hữu tương ứng. Nếu có bất kỳ vấn đề nào liên quan đến bản quyền âm nhạc, vui lòng liên hệ qua email: **rainbowcubechannel@gmail.com**`;

export function buildTemplate(input: {
  product: ProductFacts;
  language: Language;
  chapters: Chapter[];
  warnings: string[];
  music?: string;
}): Suggestion {
  const { product, language, chapters } = input;
  const summary = language === "vi" ? vietnameseSummary(product) : englishSummary(product);
  const seo = language === "vi" ? vietnameseSeo(product) : englishSeo(product);
  const hashtags = language === "vi" ? vietnameseHashtags(product) : englishHashtags(product);
  const tags = fitTags(language === "vi" ? vietnameseTags(product) : englishTags(product));
  const chapterText = chapterBlock(chapters);
  const hashtagText = hashtags.join(" ");
  const packed = packDescription(summary, seo, chapterText, hashtagText, descriptionTail(language, input.music));

  return {
    language,
    sourceUrl: product.url,
    engine: "template",
    bridge: null,
    product,
    title: chooseTitle(language === "vi" ? vietnameseTitleCandidates(product) : englishTitleCandidates(product)),
    summary: packed.summary,
    seo: packed.seo,
    chapters,
    chapterText,
    hashtags,
    hashtagText,
    description: packed.description,
    tags,
    tagsText: tags.join(", "),
    warnings: input.warnings,
  };
}

export function applyBridgeDraft(
  template: Suggestion,
  result: { text: string; provider: BridgeProvider; model: string },
  music?: string,
): Suggestion {
  const parsed = parseModelJson(result.text);
  const summary = textField(parsed.summary) || template.summary;
  const seo = textField(parsed.seo) || template.seo;
  const hashtags = hashtagList(parsed.hashtags) ?? template.hashtags;
  const tags = Array.isArray(parsed.tags) ? fitTags(parsed.tags.filter((tag): tag is string => typeof tag === "string")) : template.tags;
  const chapters = relabelChapters(template.chapters, parsed.chapterLabels);
  const chapterText = chapterBlock(chapters);
  const hashtagText = hashtags.join(" ");
  const packed = packDescription(summary, seo, chapterText, hashtagText, descriptionTail(template.language, music));
  const title = textField(parsed.title);

  return {
    ...template,
    engine: "bridge",
    bridge: { provider: result.provider, model: result.model },
    title: title ? fitTitle(title) : template.title,
    summary: packed.summary,
    seo: packed.seo,
    chapters,
    chapterText,
    hashtags,
    hashtagText,
    description: packed.description,
    tags: tags.length ? tags : template.tags,
    tagsText: (tags.length ? tags : template.tags).join(", "),
  };
}

export function bridgePrompt(product: ProductFacts, language: Language, chapters: Chapter[]): { system: string; user: string } {
  const system = [
    "You write YouTube upload metadata for a figure video.",
    "Use only the facts in the user message. Do not invent prices, sculptors, painters, dates, scales, heights, or quotes.",
    language === "vi"
      ? "Write every field in Vietnamese. Keep official names, series titles, and the product URL unchanged."
      : "Write every field in English. Keep official names and the product URL unchanged.",
    "Return one JSON object with keys title, summary, seo, hashtags, tags, and chapterLabels.",
    "summary is the viewer hook. seo is a second paragraph of specifications and search phrases taken from the facts, and it includes the product URL.",
    "hashtags is an array of at most 15 strings that start with # and contain no spaces.",
    "tags is an array of YouTube tag phrases without #.",
    "chapterLabels has one label per provided chapter, in the same order. Do not invent timestamps.",
    "Apply the project's youtube-seo, video-marketing, and copywriting skills, and keep this JSON shape when they disagree.",
    "This upload is a long-form figure review and unboxing for collectors.",
    "Title: put the official figure name in the first 60 characters when the name fits. Add the scale and a review or unboxing phrase only while the title stays within 100 characters. Write it as a natural phrase, with no keyword stuffing and no all-caps words.",
    "summary: the first 160 characters must stand alone. Name the figure and any series, scale, or maker that the facts include. Open on what the viewer sees first, the box, sculpt, paint, or display. Be specific. Do not use clickbait or numbers that are not in the facts.",
    "seo: turn listed specifications into sentences a collector would search for.",
    "hashtags: put the most specific tags first, then the review format.",
    "tags: put specific phrases first, the name, series, manufacturer, and scale, then a few true broader phrases such as figure review and unboxing. Do not repeat the same phrase.",
    "chapterLabels: each label is a short promise of that section.",
    "Do not write music license text or a disclaimer. The app appends both.",
  ].join(" ");

  const user = JSON.stringify({
    language,
    product,
    chapters: chapters.map((chapter) => ({ stamp: chapter.stamp, label: chapter.label })),
  });
  return { system, user };
}

export function fitTitle(value: string): string {
  const cased = titleCase(value.replace(/[\r\n]+/g, " "));
  if (cased.length <= TITLE_MAX) return cased;
  const cut = cased.slice(0, TITLE_MAX);
  const space = cut.lastIndexOf(" ");
  return (space > 30 ? cut.slice(0, space) : cut).trim();
}

function englishTitleCandidates(product: ProductFacts): string[] {
  const scale = scalePhrase(product, "en");
  const withScale = scale && !nameHasScale(product.name, scale) ? `${product.name} ${scale}` : product.name;
  return [`${withScale} figure review and unboxing`, `${product.name} figure review and unboxing`, `${product.name} figure review`];
}

function vietnameseTitleCandidates(product: ProductFacts): string[] {
  const scale = scalePhrase(product, "vi");
  const withScale = scale && !nameHasScale(product.name, scale) ? `${product.name} ${scale}` : product.name;
  return [`review mô hình ${withScale}`, `review mô hình ${product.name}`, `mô hình ${product.name}`];
}

function chooseTitle(candidates: string[]): string {
  for (const candidate of candidates) {
    const title = fitTitle(candidate);
    if (title.length <= TITLE_MAX) return title;
  }
  return fitTitle(candidates[0] ?? "Figure Review");
}

function englishSummary(product: ProductFacts): string {
  const maker = product.brand || product.manufacturer;
  const scale = readableScale(product.scale);
  const parts = [
    `Watch a close look at ${product.name}`,
    scale ? `, a ${scale} figure` : "",
    product.series ? ` from ${product.series}` : "",
    maker ? ` by ${maker}` : "",
    ".",
  ];
  const hook = product.catchCopy ? ` "${product.catchCopy}"` : product.description ? ` ${firstSentence(product.description)}` : "";
  return `${parts.join("")}${hook} The video walks through the box, accessories, sculpt, paint, and how the figure looks on display.`.replace(/\s+/g, " ").trim();
}

function englishSeo(product: ProductFacts): string {
  const sentences = [
    product.specifications ? endSentence(product.specifications) : "",
    product.sculptor ? `Sculptor: ${product.sculptor}.` : "",
    product.painter ? `Paintwork: ${product.painter}.` : "",
    product.height && !product.specifications.toLowerCase().includes(product.height.toLowerCase()) ? `Listed height: ${product.height}.` : "",
    product.price ? `Listed price: ${product.price}.` : "",
    product.release ? `Release: ${product.release}.` : "",
    creditLine(product),
    `Searches this upload can meet: ${englishKeywords(product).join(", ")}.`,
    `Product page: ${product.url}`,
  ];
  return sentences.filter(Boolean).join(" ");
}

function vietnameseSummary(product: ProductFacts): string {
  const maker = product.brand || product.manufacturer;
  const scale = readableScale(product.scale);
  const parts = [
    `Xem cận cảnh ${product.name}`,
    scale ? `, figure ${scale}` : "",
    product.series ? ` thuộc series ${product.series}` : "",
    maker ? ` do ${maker} phát hành` : "",
    ".",
  ];
  const hook = product.catchCopy
    ? ` Trang hãng ghi: "${product.catchCopy}".`
    : product.description
      ? ` Trang hãng mô tả: ${firstSentence(product.description)}`
      : "";
  return `${parts.join("")}${hook} Video đi qua hộp, phụ kiện, điêu khắc, nước sơn và cách trưng bày trên kệ.`.replace(/\s+/g, " ").trim();
}

function vietnameseSeo(product: ProductFacts): string {
  const sentences = [
    product.specifications ? `Thông số từ hãng: ${endSentence(product.specifications)}` : "",
    product.sculptor ? `Nguyên hình: ${product.sculptor}.` : "",
    product.painter ? `Phụ trách sơn: ${product.painter}.` : "",
    product.height && !product.specifications.toLowerCase().includes(product.height.toLowerCase()) ? `Chiều cao ghi trên trang: ${product.height}.` : "",
    product.price ? `Giá niêm yết: ${product.price}.` : "",
    product.release ? `Thời điểm phát hành: ${product.release}.` : "",
    creditLine(product, "vi"),
    `Cụm tìm kiếm quanh video: ${vietnameseKeywords(product).join(", ")}.`,
    `Trang hãng: ${product.url}`,
  ];
  return sentences.filter(Boolean).join(" ");
}

function englishHashtags(product: ProductFacts): string[] {
  return uniqueHashtags([
    "#FigureReview",
    "#AnimeFigure",
    toHashtag(product.series),
    scaleHashtag(product.scale) ?? "#ScaleFigure",
    toHashtag(product.brand || product.manufacturer),
    "#Unboxing",
    toHashtag(product.name),
    toHashtag(product.sculptor),
    toHashtag(product.category),
  ]);
}

function vietnameseHashtags(product: ProductFacts): string[] {
  return uniqueHashtags([
    "#ReviewMoHinh",
    "#MoHinhAnime",
    toHashtag(product.series),
    scaleHashtag(product.scale) ?? "#MoHinhScale",
    toHashtag(product.brand || product.manufacturer),
    "#UnboxingMoHinh",
    toHashtag(product.name),
    toHashtag(product.sculptor),
  ]);
}

function englishTags(product: ProductFacts): string[] {
  const scale = readableScale(product.scale);
  return [
    `${product.name} figure`,
    `${product.name} review`,
    product.series ? `${product.series} figure` : "",
    product.brand || product.manufacturer,
    scale ? `${scale} figure` : "",
    "anime figure review",
    "figure unboxing",
    product.sculptor ? `${product.sculptor} figure` : "",
    "scale figure",
  ];
}

function vietnameseTags(product: ProductFacts): string[] {
  const scale = readableScale(product.scale);
  return [
    `review mô hình ${product.name}`,
    product.name,
    product.series ? `mô hình ${product.series}` : "",
    product.brand || product.manufacturer,
    "unboxing mô hình",
    "mô hình anime",
    scale ? `figure ${scale}` : "",
    "figure review",
  ];
}

export function fitTags(tags: string[]): string[] {
  const kept: string[] = [];
  const seen = new Set<string>();
  let used = 0;
  for (const raw of tags) {
    const tag = raw.replace(/\s+/g, " ").trim().slice(0, 80);
    const key = tag.toLocaleLowerCase();
    if (!tag || seen.has(key)) continue;
    const next = used + (kept.length ? 2 : 0) + tag.length;
    if (next > TAGS_MAX) continue;
    seen.add(key);
    kept.push(tag);
    used = next;
  }
  return kept;
}

function toHashtag(value: string): string | null {
  const words = value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word && !HASHTAG_STOP.has(word.toLocaleLowerCase()));
  if (!words.length) return null;
  const body = words.map((word) => word.charAt(0).toLocaleUpperCase() + word.slice(1)).join("");
  if (body.length < 2 || body.length > 40) return null;
  return `#${body}`;
}

function scaleHashtag(scale: string): string | null {
  const fraction = scale.match(/(\d+)\s*\/\s*(\d+)/);
  if (fraction) return `#${fraction[1]}${fraction[2]}Scale`;
  if (/nendoroid/i.test(scale)) return "#Nendoroid";
  if (/figma/i.test(scale)) return "#Figma";
  if (/non[-\s]?scale/i.test(scale)) return "#NonScale";
  return toHashtag(scale);
}

function uniqueHashtags(values: Array<string | null>): string[] {
  const kept: string[] = [];
  const seen = new Set<string>();
  const scaleDigits = new Set<string>();
  for (const value of values) {
    if (!value || !value.startsWith("#") || /\s/.test(value)) continue;
    const key = value.toLocaleLowerCase();
    const digits = value.replace(/\D/gu, "");
    if (/scale$/i.test(value) && digits && scaleDigits.has(digits)) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    if (/scale$/i.test(value) && digits) scaleDigits.add(digits);
    kept.push(value);
    if (kept.length === HASHTAG_MAX) break;
  }
  return kept;
}

function hashtagList(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const tags = uniqueHashtags(value.filter((item): item is string => typeof item === "string").map((item) => (item.startsWith("#") ? item : `#${item}`)));
  return tags.length ? tags : null;
}

function relabelChapters(chapters: Chapter[], labels: unknown): Chapter[] {
  if (!Array.isArray(labels) || labels.length !== chapters.length) return chapters;
  if (!labels.every((label) => typeof label === "string" && label.trim())) return chapters;
  return chapters.map((chapter, index) => ({ ...chapter, label: titleCase(labels[index] as string) }));
}

export function musicLicenseText(music: string | undefined): string {
  if (!music) return "";
  return music
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 1000);
}

function descriptionTail(language: Language, music: string | undefined): string {
  const license = musicLicenseText(music);
  const heading = language === "vi" ? "🎵 Bản quyền nhạc:" : "🎵 Music license:";
  const musicBlock = license ? `${heading}\n${license}` : "";
  return [musicBlock, DISCLAIMER].filter(Boolean).join("\n\n");
}

function packDescription(summary: string, seo: string, chapterText: string, hashtagText: string, tail: string) {
  let nextSummary = summary.trim();
  let nextSeo = seo.trim();
  const fixed = [chapterText.trim(), hashtagText.trim(), tail.trim()].filter(Boolean).join("\n\n");
  const lengthOf = (left: string, right: string) => [left, right, fixed].filter(Boolean).join("\n\n").length;

  while (lengthOf(nextSummary, nextSeo) > DESCRIPTION_MAX && nextSeo.length > 180) {
    nextSeo = `${nextSeo.slice(0, nextSeo.length - 80).replace(/\s+\S*$/, "").trim()}…`;
  }
  while (lengthOf(nextSummary, nextSeo) > DESCRIPTION_MAX && nextSummary.length > 120) {
    nextSummary = `${nextSummary.slice(0, nextSummary.length - 60).replace(/\s+\S*$/, "").trim()}…`;
  }

  return {
    summary: nextSummary,
    seo: nextSeo,
    description: [nextSummary, nextSeo, fixed].filter(Boolean).join("\n\n"),
  };
}

function scalePhrase(product: ProductFacts, language: Language): string {
  const fraction = product.scale.match(/(\d+)\s*\/\s*(\d+)/);
  if (fraction) return language === "vi" ? `tỉ lệ ${fraction[1]}/${fraction[2]}` : `${fraction[1]}/${fraction[2]} scale`;
  if (/non[-\s]?scale/i.test(product.scale)) return "non scale";
  if (/nendoroid/i.test(product.scale) || /nendoroid/i.test(product.name)) return "Nendoroid";
  if (/figma/i.test(product.scale) || /figma/i.test(product.name)) return "Figma";
  return "";
}

function readableScale(scale: string): string {
  const fraction = scale.match(/(\d+)\s*\/\s*(\d+)/);
  if (fraction) return `${fraction[1]}/${fraction[2]} scale`;
  if (/non[-\s]?scale/i.test(scale)) return "non-scale";
  if (/nendoroid/i.test(scale)) return "Nendoroid";
  if (/figma/i.test(scale)) return "Figma";
  return scale;
}

function nameHasScale(name: string, phrase: string): boolean {
  const fraction = phrase.match(/\d+\/\d+/);
  if (fraction && name.includes(fraction[0])) return true;
  if (/nendoroid/i.test(phrase) && /nendoroid/i.test(name)) return true;
  if (/figma/i.test(phrase) && /figma/i.test(name)) return true;
  return false;
}

function creditLine(product: ProductFacts, language: Language = "en"): string {
  if (!product.manufacturer || product.manufacturer === product.brand) return "";
  return language === "vi" ? `Phần ghi công trên trang: ${product.manufacturer}.` : `Credits on the page: ${product.manufacturer}.`;
}

function englishKeywords(product: ProductFacts): string[] {
  return uniqueText([
    `${product.name} figure`,
    product.series ? `${product.series} figure` : "",
    product.brand ? `${product.brand} figure review` : "",
    readableScale(product.scale) ? `${readableScale(product.scale)} anime figure` : "anime figure review",
    "figure unboxing",
  ]);
}

function vietnameseKeywords(product: ProductFacts): string[] {
  return uniqueText([
    `review mô hình ${product.name}`,
    product.series ? `mô hình ${product.series}` : "",
    product.brand ? `${product.brand} figure` : "",
    readableScale(product.scale) ? `figure ${readableScale(product.scale)}` : "mô hình anime",
    "unboxing mô hình",
  ]);
}

function uniqueText(values: string[]): string[] {
  const kept: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const text = value.trim();
    const key = text.toLocaleLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    kept.push(text);
  }
  return kept;
}

function firstSentence(value: string): string {
  const trimmed = value.trim();
  const match = trimmed.match(/^.{20,280}?[.!?]/);
  return (match?.[0] ?? trimmed.slice(0, 280)).trim();
}

function endSentence(value: string): string {
  const trimmed = value.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function textField(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}
