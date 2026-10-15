import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planBridgeCall, parseModelJson } from "./cursor-bridge";
import { applyBridgeDraft, bridgePrompt, DISCLAIMER } from "./copy";
import { assertPublicUrl } from "./fetch-page";
import { suggest, suggestBoth } from "./suggest";
import { isTitleCase, titleCase } from "./title-case";
import { SuggestError } from "./types";

const FIXTURE = `<!doctype html>
<html lang="en"><head>
<meta property="og:title" content="Reimu Hakurei: Shrine Ver.｜Example Works">
<meta name="description" content="From Touhou Project comes a scale figure of Reimu Hakurei. Her frilled skirt and gohei are sculpted in fine detail.">
</head><body>
<h1 id="product-name">Reimu Hakurei: Shrine Ver.</h1>
<h3 class="js-product-info__catch-copy">"The shrine maiden, ready for the shelf."</h3>
<div name="description">From Touhou Project comes a scale figure of Reimu Hakurei. Her frilled skirt and gohei are sculpted in fine detail.</div>
<dl>
  <dt>Series</dt><dd>Touhou Project</dd>
  <dt>Specifications</dt><dd>Painted 1/7th scale ABS and PVC complete product with stand included. Approximately 220mm in height.</dd>
  <dt>Sculptor</dt><dd>SAKAKI Workshops</dd>
  <dt>Paintwork</dt><dd>Example Paints</dd>
  <dt>Manufacturer</dt><dd>Example Works</dd>
</dl>
<script>dataLayer.push({"event":"view_item","ecommerce":{"currency":"JPY","items":[{"item_name":"Reimu Hakurei: Shrine Ver.","item_brand":"Example Works","price":19800,"item_category":"Figure","item_category2":"Scale Figure","item_category3":"1/7th Scale"}]}});</script>
</body></html>`;

const prompt = { system: "Return JSON.", user: "facts", language: "en" as const };

describe("title case", () => {
  it("capitalizes the first letter of each word", () => {
    assert.equal(titleCase("review mô hình reimu hakurei"), "Review Mô Hình Reimu Hakurei");
    assert.equal(titleCase("moon cancer/BB (2nd ascension)"), "Moon Cancer/BB (2nd Ascension)");
    assert.equal(isTitleCase("Figure Review And Unboxing"), true);
  });
});

describe("suggestions", () => {
  it("builds an English upload from a figure page", async () => {
    const result = await suggest({
      url: "https://example.com/figures/reimu",
      language: "en",
      html: FIXTURE,
      bridge: null,
    });

    assert.equal(result.engine, "template");
    assert.equal(result.bridge, null);
    assert.equal(result.product.series, "Touhou Project");
    assert.equal(result.product.sculptor, "SAKAKI Workshops");
    assert.equal(result.product.painter, "Example Paints");
    assert.equal(result.product.brand, "Example Works");
    assert.match(result.product.price, /19,800/);
    assert.ok(result.title.length <= 100);
    assert.equal(isTitleCase(result.title), true);
    assert.match(result.title, /And Unboxing/);
    assert.match(result.summary, /Reimu Hakurei/);
    assert.match(result.seo, /SAKAKI Workshops/);
    assert.match(result.seo, /example.com\/figures\/reimu/);
    assert.equal(result.chapters[0].stamp, "0:00");
    assert.ok(result.chapters.length >= 3);
    assert.ok(result.chapters.every((chapter, index) => index === 0 || chapter.at - result.chapters[index - 1].at >= 10));
    assert.match(result.description, /0:00 Introduction/);
    assert.match(result.description, /#FigureReview/);
    assert.ok(result.hashtags.length <= 15);
    assert.ok(result.hashtags.every((tag) => tag.startsWith("#") && !/\s/.test(tag)));
    assert.ok(result.tagsText.length <= 500);
    assert.ok(result.description.length <= 5000);
    assert.ok(result.description.includes(result.summary));
    assert.ok(result.description.includes(result.chapterText));
    assert.ok(result.description.includes(result.hashtagText));
    assert.ok(result.description.endsWith(DISCLAIMER));
    assert.match(result.description, /rainbowcubechannel@gmail.com/);
  });

  it("puts the music license above the disclaimer in both languages", async () => {
    const pair = await suggestBoth({
      url: "https://example.com/figures/reimu",
      html: FIXTURE,
      music: "  Sparkle — RADWIMPS  \nYouTube Audio Library  ",
      bridge: null,
    });
    assert.match(pair.vi.description, /🎵 Bản quyền nhạc:\nSparkle — RADWIMPS\nYouTube Audio Library\n\n📌 \*\*TUYÊN BỐ/);
    assert.match(pair.en.description, /🎵 Music license:\nSparkle — RADWIMPS\nYouTube Audio Library\n\n📌 \*\*TUYÊN BỐ/);
    assert.ok(pair.vi.description.endsWith(DISCLAIMER));
    assert.ok(pair.en.description.endsWith(DISCLAIMER));
    assert.ok(pair.vi.description.length <= 5000);
    assert.ok(pair.en.description.length <= 5000);
  });

  it("reads an attached page and leaves the product link unfetched", async () => {
    const result = await suggest({
      url: "https://blocked.invalid/product",
      language: "en",
      html: FIXTURE,
      bridge: null,
    });
    assert.equal(result.sourceUrl, "https://blocked.invalid/product");
    assert.match(result.title, /Reimu Hakurei/);
  });

  it("builds Vietnamese and English from the same page", async () => {
    const pair = await suggestBoth({
      url: "https://example.com/figures/reimu",
      html: FIXTURE,
      bridge: null,
    });
    assert.match(pair.vi.title, /Review Mô Hình/);
    assert.match(pair.en.title, /And Unboxing/);
    assert.match(pair.vi.description, /0:00 Giới Thiệu/);
    assert.match(pair.en.description, /0:00 Introduction/);
    assert.equal(pair.vi.sourceUrl, pair.en.sourceUrl);
  });

  it("builds a Vietnamese upload with title case and chapters", async () => {
    const result = await suggest({
      url: "https://example.com/figures/reimu",
      language: "vi",
      duration: "8:00",
      html: FIXTURE,
      bridge: null,
    });

    assert.match(result.title, /Review Mô Hình/);
    assert.match(result.title, /Tỉ Lệ 1\/7/);
    assert.equal(isTitleCase(result.title), true);
    assert.match(result.summary, /Xem cận cảnh/);
    assert.equal(result.chapters[0].label, "Giới Thiệu");
    assert.match(result.hashtagText, /#ReviewMoHinh/);
    assert.match(result.tagsText, /mô hình/);
  });

  it("keeps a short video on the first timestamp and spaces custom points", async () => {
    const timed = await suggest({
      url: "https://example.com/figures/reimu",
      language: "en",
      duration: "1:00",
      html: FIXTURE,
      bridge: null,
    });
    assert.equal(timed.chapters[0].stamp, "0:00");
    assert.ok(timed.chapters.at(-1)!.at < 60);

    const custom = await suggest({
      url: "https://example.com/figures/reimu",
      language: "en",
      times: "0:05 Intro\n0:08 Box",
      html: FIXTURE,
      bridge: null,
    });
    assert.equal(custom.chapters[0].at, 0);
    assert.ok(custom.chapters[1].at >= 10);
    assert.ok(custom.warnings.length > 0);
  });
});

describe("cursor bridge", () => {
  it("plans a call for each supported tool from the key or base URL", () => {
    const anthropic = planBridgeCall({ ...prompt, apiKey: "sk-ant-test" });
    assert.equal(anthropic.provider, "anthropic");
    assert.equal(anthropic.url, "https://api.anthropic.com/v1/messages");
    assert.equal(anthropic.headers?.["x-api-key"], "sk-ant-test");
    assert.equal(anthropic.headers?.authorization, undefined);

    const gemini = planBridgeCall({ ...prompt, apiKey: "AIzaTestKey" });
    assert.equal(gemini.provider, "gemini");
    assert.match(gemini.url ?? "", /^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-2\.5-flash:generateContent\?key=/);

    const groq = planBridgeCall({ ...prompt, apiKey: "gsk_test" });
    assert.equal(groq.provider, "openai-compatible");
    assert.equal(groq.url, "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(groq.headers?.authorization, "Bearer gsk_test");

    const router = planBridgeCall({ ...prompt, apiKey: "sk-or-test" });
    assert.equal(router.url, "https://openrouter.ai/api/v1/chat/completions");
    assert.equal(router.headers?.["x-title"], "Figure Video SEO");

    const deepseek = planBridgeCall({
      ...prompt,
      apiKey: "sk-deepseek",
      baseUrl: "https://api.deepseek.com/v1",
    });
    assert.equal(deepseek.provider, "openai-compatible");
    assert.equal(deepseek.model, "deepseek-chat");
    assert.equal(deepseek.url, "https://api.deepseek.com/v1/chat/completions");

    const geminiCompatible = planBridgeCall({
      ...prompt,
      apiKey: "sk-gemini-openai",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    });
    assert.equal(geminiCompatible.provider, "openai-compatible");
    assert.match(geminiCompatible.url ?? "", /\/openai\/chat\/completions$/);

    const cursor = planBridgeCall({ ...prompt, apiKey: "cursor_test_key" });
    assert.equal(cursor.provider, "cursor");
    assert.equal(cursor.model, "composer-2.5");
    assert.equal(cursor.url, undefined);

    const cursorHost = planBridgeCall({
      ...prompt,
      apiKey: "cursor_test_key",
      baseUrl: "https://api.cursor.com",
      model: "auto",
    });
    assert.equal(cursorHost.provider, "cursor");
    assert.equal(cursorHost.model, "auto");

    const azure = planBridgeCall({
      ...prompt,
      apiKey: "azure-key",
      baseUrl: "https://example.openai.azure.com/openai/deployments/my-model",
      model: "my-model",
    });
    assert.equal(azure.headers?.["api-key"], "azure-key");
    assert.equal(azure.headers?.authorization, undefined);
    assert.match(azure.url ?? "", /api-version=2024-10-21/);
  });

  it("tells the model to follow the YouTube craft skills", () => {
    const prompt = bridgePrompt(
      {
        url: "https://example.com/figures/reimu",
        name: "Reimu Hakurei: Shrine Ver.",
        brand: "Example Works",
        manufacturer: "",
        series: "Touhou Project",
        category: "Figure",
        scale: "1/7",
        specifications: "",
        sculptor: "",
        painter: "",
        price: "",
        release: "",
        height: "",
        catchCopy: "",
        description: "",
      },
      "en",
      [{ at: 0, stamp: "0:00", label: "Introduction" }],
    );
    assert.match(prompt.system, /youtube-seo, video-marketing, and copywriting/);
    assert.match(prompt.system, /first 60 characters/);
    assert.match(prompt.system, /first 160 characters/);
    assert.match(prompt.system, /Do not invent prices/);
  });

  it("reads JSON wrapped in a fence and title-cases the bridge title", () => {
    const parsed = parseModelJson('```json\n{"title":"shelf look"}\n```');
    assert.equal(parsed.title, "shelf look");

    return suggest({
      url: "https://example.com/figures/reimu",
      html: FIXTURE,
      bridge: null,
    }).then((template) => {
      const draft = applyBridgeDraft(template, {
        provider: "openai-compatible",
        model: "demo",
        text: JSON.stringify({
          title: "reimu hakurei shrine review",
          summary: "A closer shelf look.",
          seo: "Specs stay on the page.",
          hashtags: ["FigureReview", "#AnimeFigure"],
          tags: ["reimu figure"],
          chapterLabels: template.chapters.map(() => "closer look"),
        }),
      });
      assert.equal(draft.engine, "bridge");
      assert.equal(draft.title, "Reimu Hakurei Shrine Review");
      assert.equal(draft.chapters[0].label, "Closer Look");
      assert.ok(draft.hashtags.includes("#FigureReview"));
    });
  });
});

describe("public links", () => {
  it("rejects a local product address", async () => {
    await assert.rejects(() => assertPublicUrl("http://127.0.0.1/product", "en"), SuggestError);
    await assert.rejects(() => assertPublicUrl("http://169.254.169.254/", "vi"), SuggestError);
  });
});
