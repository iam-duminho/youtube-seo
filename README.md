# Figure Video SEO

Suggest a YouTube title, description, chapters, hashtags, and tags from a figure manufacturer link. English and Vietnamese.

The description has three parts: a summary plus SEO lines from the product page, a chapter list, and hashtags. The title capitalizes the first letter of each word.

## Legacy CLI

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
npm run cli -- --url "https://www.goodsmile.com/en/product/8731" --lang en --duration 8:00
npm run cli -- --url "https://www.goodsmile.com/en/product/8731" --lang vi --times $'0:00 Giới thiệu\n1:30 Hộp và bao bì\n4:00 Điêu khắc'
npm test
```

`--api-key`, `--base-url`, and `--model` send that run through the cursor bridge. `--format json` prints the full suggestion.

## Docker

```bash
docker compose up --build
```

Web UI: [http://localhost:3000](http://localhost:3000).

```bash
docker compose --profile cli run --rm cli --url "https://www.goodsmile.com/en/product/8731" --lang en
```

## AI tool key

Copy `.env.example` to `.env.local` for the dev server, or export the same variables for the CLI and Docker Compose.

```bash
AI_API_KEY=sk-...
AI_BASE_URL=https://api.deepseek.com/v1
AI_MODEL=deepseek-chat
```

`AI_API_KEY` can be a key from OpenAI, Anthropic, Gemini, Groq, OpenRouter, Mistral, DeepSeek, xAI, Together, Azure OpenAI, Cursor (`cursor_...`), or another OpenAI-compatible tool. The matching provider names (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `CURSOR_API_KEY`, and the others in `.env.example`) work when `AI_API_KEY` is empty.

A Cursor key leaves the base URL empty. The bridge runs a local Cursor agent with no file tools and asks it for the JSON draft. The default model is `composer-2.5`. The Docker web image gives that agent a writable home at `/home/nextjs`, which is where it stores the run.

Every model call goes through `src/lib/cursor-bridge.ts`. Without a key, the app still returns the built-in template.

A base URL entered in the form must be public `https`. Point `AI_BASE_URL` at a local server such as `http://127.0.0.1:11434/v1` when the model runs on this machine.

## What you get

- Title, at most 100 characters, first letter of each word capitalized
- Description: summary, SEO paragraph from the page, chapters, hashtags (at most 5,000 characters)
- Chapters starting at `0:00`, at least 10 seconds apart
- At most 15 hashtags
- YouTube tags, at most 500 characters
