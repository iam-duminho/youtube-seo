---
name: youtube-figure-seo
description: >-
  Suggests a YouTube title, three-part description (summary and SEO, chapters,
  hashtags), and tags in Vietnamese or English from a figure manufacturer
  product link. Use when the user gives a figure, scale figure, Nendoroid,
  Figma, or manufacturer product URL and wants upload SEO, a video title,
  description, chapters, hashtags, or YouTube tags, or when changing this
  project's suggestion engine or cursor bridge.
---

# YouTube figure SEO

Use this repo's engine. Do not invent a second generator.

## Generate a suggestion

```bash
npm run cli -- --url "<product url>" --lang en --duration 8:00
npm run cli -- --url "<product url>" --lang vi --times $'0:00 Giới thiệu\n1:30 Hộp\n4:00 Điêu khắc'
```

`--lang` is `en` or `vi`. `--format json` prints the structured result. Add `--api-key`, `--base-url`, and `--model` only when the user supplied them for this run. When a site blocks the download, pass a browser-saved page with `--html path/to/page.html`, or attach that file in the web form. The product URL is still required. The web form is Vietnamese and returns both languages; title and description render in two columns.

## Output contract

- **Title:** `titleCase` from `src/lib/title-case.ts`. Capitalize the first letter of each word. Leave the rest of the word unchanged. Max 100 characters.
- **Description:** summary paragraph, SEO paragraph built from page facts, chapter lines, hashtags, then the music license block when provided, then the fixed disclaimer. Max 5,000 characters. The product URL stays in the SEO paragraph. The license text and disclaimer are appended by the app and are not rewritten by the model.
- **Chapters:** first stamp is `0:00`. Gap at least 10 seconds. Use the user's time points when present; otherwise spread the figure-review beats across the duration (default `8:00`).
- **Hashtags:** max 15, no spaces, three strongest first.
- **Tags:** comma-separated, max 500 characters.
- Do not invent sculptor, price, scale, date, or quotes that are not on the page.

## Cursor bridge

Model calls live only in `src/lib/cursor-bridge.ts`. `callCursorBridge` is the only function that may `fetch` an AI tool.

The bridge accepts an API key from any supported tool:

- OpenAI-compatible `/chat/completions` (OpenAI, Groq, OpenRouter, DeepSeek, Mistral, Together, xAI, Azure, Ollama, LM Studio, Gemini OpenAI mode)
- Anthropic Messages (`sk-ant-` or an Anthropic base URL)
- Gemini `generateContent` (`AIza` or a Gemini base URL)
- Cursor (`cursor_` or `CURSOR_API_KEY`, base URL empty) via `@cursor/sdk` `Agent.prompt` on the local runtime, `tools: []`, model `composer-2.5` unless overridden

The suggestion prompt follows the installed skills in `.agents/skills/`: `youtube-seo` (title keyword, description snippet, tags), `video-marketing` (the opening hook), and `copywriting` (specific, non-clickbait lines). Those files come from `kostja94/marketing-skills` and are pinned in `skills-lock.json`. The JSON contract in `bridgePrompt` wins when a skill asks for several title options, a thumbnail, or a question back to the user.

A new provider is a branch inside `planBridgeCall`, covered by `src/lib/seo.test.ts`. Do not add a second client.

Keys are read from the request or, in order, `AI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `MISTRAL_API_KEY`, `DEEPSEEK_API_KEY`, `XAI_API_KEY`, `TOGETHER_API_KEY`, `CURSOR_API_KEY`. Never print a key. If the call fails, keep the template and surface `bridgeFailed`.

## After an engine change

Run `npm test`. Update [reference.md](reference.md) when a limit or provider changes.

## More detail

- Limits, files, and run commands: [reference.md](reference.md)
- Shape of a finished suggestion: [examples.md](examples.md)
