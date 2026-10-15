import { load } from "cheerio";
import type { ProductFacts } from "./types";

const LABEL_FIELDS = {
  series: "series",
  "シリーズ": "series",
  specifications: "specifications",
  specification: "specifications",
  spec: "specifications",
  "仕様": "specifications",
  sculptor: "sculptor",
  "原型": "sculptor",
  "原型師": "sculptor",
  paintwork: "painter",
  painter: "painter",
  "彩色": "painter",
  manufacturer: "manufacturer",
  maker: "manufacturer",
  brand: "brand",
  "メーカー": "manufacturer",
  "発売元": "manufacturer",
  "release date": "release",
  release: "release",
  released: "release",
  "発売日": "release",
  "発売時期": "release",
  price: "price",
  "価格": "price",
  "希望小売価格": "price",
} as const;

type LabeledField = (typeof LABEL_FIELDS)[keyof typeof LABEL_FIELDS];

type ViewItem = {
  ecommerce?: {
    currency?: string;
    items?: Array<{
      item_name?: string;
      item_brand?: string;
      price?: number;
      item_category?: string;
      item_category2?: string;
      item_category3?: string;
    }>;
  };
};

export function extractProduct(html: string, url: string): ProductFacts {
  const $ = load(html);
  const facts: ProductFacts = {
    url,
    name: "",
    brand: "",
    manufacturer: "",
    series: "",
    category: "",
    scale: "",
    specifications: "",
    sculptor: "",
    painter: "",
    price: "",
    release: "",
    height: "",
    catchCopy: "",
    description: "",
  };

  $("dl").each((_, dl) => {
    $(dl)
      .find("dt")
      .each((__, dt) => {
        const value = $(dt).nextAll("dd").first().text();
        assignLabel(facts, $(dt).text(), value);
      });
  });

  $("tr").each((_, tr) => {
    const cells = $(tr).find("th, td");
    if (cells.length >= 2) assignLabel(facts, $(cells[0]).text(), $(cells[1]).text());
  });

  fill(facts, "name", clean($("#product-name").first().text()));
  fill(facts, "name", cleanTitle(meta($, "og:title")));
  fill(facts, "name", clean($("h1").first().text()));
  fill(facts, "catchCopy", stripQuotes(clean($(".js-product-info__catch-copy").first().text())));
  fill(facts, "description", clean($("[name='description']").first().text()));
  fill(facts, "description", clean(meta($, "description")));
  fill(facts, "description", clean(meta($, "og:description")));
  fill(facts, "price", clean($(".c-price__text").first().text()));

  readJsonLd($, facts);
  readDataLayer(html, facts);

  const site = clean(meta($, "og:site_name")).replace(/\s+online store$/i, "");
  fill(facts, "brand", site);

  const blob = [facts.specifications, facts.category, facts.name].filter(Boolean).join(" ");
  fill(facts, "scale", blob.match(/(\d+\s*\/\s*\d+\s*(?:st|nd|rd|th)?\s*scale|non[-\s]?scale|nendoroid|figma)/i)?.[0] ?? "");
  fill(
    facts,
    "height",
    facts.specifications.match(/approximately\s+[\d.]+\s*mm(?:\s+in height)?/i)?.[0] ??
      facts.specifications.match(/約\s*[\d.]+\s*mm/i)?.[0] ??
      facts.specifications.match(/[\d.]+\s*mm\s+in height/i)?.[0] ??
      "",
  );

  facts.description = facts.description.slice(0, 1500);
  facts.catchCopy = facts.catchCopy.slice(0, 240);
  return facts;
}

function readJsonLd($: ReturnType<typeof load>, facts: ProductFacts) {
  $("script[type='application/ld+json']").each((_, el) => {
    const parsed = parseJson($(el).text());
    if (!parsed) return;
    const nodes = Array.isArray(parsed) ? parsed : graphNodes(parsed);
    for (const node of nodes) {
      if (!node || typeof node !== "object") continue;
      const record = node as Record<string, unknown>;
      const type = record["@type"];
      const types = Array.isArray(type) ? type.map(String) : [String(type ?? "")];
      if (!types.some((item) => item.toLowerCase() === "product")) continue;
      fill(facts, "name", typeof record.name === "string" ? record.name : "");
      fill(facts, "description", typeof record.description === "string" ? record.description : "");
      fill(facts, "category", typeof record.category === "string" ? record.category : "");
      fill(facts, "brand", brandName(record.brand));
      const offers = record.offers;
      if (offers && typeof offers === "object" && !Array.isArray(offers)) {
        const offer = offers as { price?: unknown; priceCurrency?: unknown };
        fill(facts, "price", formatOffer(offer.price, offer.priceCurrency));
      }
    }
  });
}

function readDataLayer(html: string, facts: ProductFacts) {
  const marker = html.indexOf('"event":"view_item"');
  if (marker < 0) return;
  const start = html.lastIndexOf("{", marker);
  const json = start >= 0 ? sliceJson(html, start) : null;
  const parsed = json ? (parseJson(json) as ViewItem | null) : null;
  const item = parsed?.ecommerce?.items?.[0];
  if (!item) return;
  fill(facts, "name", item.item_name ?? "");
  if (item.item_brand) facts.brand = clean(item.item_brand);
  fill(facts, "category", item.item_category2 || item.item_category || "");
  fill(facts, "scale", item.item_category3 ?? "");
  if (!facts.price && typeof item.price === "number") {
    facts.price = formatOffer(item.price, parsed?.ecommerce?.currency);
  }
}

function assignLabel(facts: ProductFacts, label: string, value: string) {
  const key = label.toLowerCase().replace(/\s+/g, " ").replace(/[:：]/g, "").trim();
  const field = LABEL_FIELDS[key as keyof typeof LABEL_FIELDS];
  if (!field) return;
  fill(facts, field, value);
}

function fill(facts: ProductFacts, field: LabeledField | "name" | "catchCopy" | "description" | "category" | "scale" | "height", value: string) {
  const next = clean(value);
  if (!next || facts[field]) return;
  facts[field] = next;
}

function meta($: ReturnType<typeof load>, key: string): string {
  return $(`meta[property='${key}']`).attr("content") || $(`meta[name='${key}']`).attr("content") || "";
}

function clean(value: string): string {
  return value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function cleanTitle(value: string): string {
  return clean(value).split(/\s[|｜]\s/)[0] ?? "";
}

function stripQuotes(value: string): string {
  return value.replace(/^["“”']+|["“”']+$/g, "").trim();
}

function brandName(brand: unknown): string {
  if (typeof brand === "string") return brand;
  if (brand && typeof brand === "object" && "name" in brand && typeof brand.name === "string") return brand.name;
  return "";
}

function formatOffer(price: unknown, currency: unknown): string {
  const amount = typeof price === "number" ? price : typeof price === "string" && price.trim() ? Number(price) : NaN;
  if (!Number.isFinite(amount)) return "";
  const code = typeof currency === "string" && currency.trim() ? currency.trim().toUpperCase() : "";
  if (!code) return String(amount);
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: code, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${amount} ${code}`;
  }
}

function graphNodes(value: unknown): unknown[] {
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  if (Array.isArray(record["@graph"])) return record["@graph"];
  return [value];
}

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function sliceJson(text: string, start: number): string | null {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start, index + 1);
    }
  }
  return null;
}
