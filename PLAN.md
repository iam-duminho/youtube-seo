# Figure Video SEO

Turn a figure manufacturer product link into YouTube upload text in English or Vietnamese.

## Output

Each suggestion has four upload fields. The description itself is three parts, pasted as one block.

| Field | Rule |
| --- | --- |
| Title | First letter of every word is capitalized. Official casing inside a word stays as printed (`BB` stays `BB`). At most 100 characters. |
| Description | Summary, then SEO lines taken from the product page, then chapter lines, then hashtags. At most 5,000 characters. |
| Chapters | First line is `0:00`. Later lines are at least 10 seconds apart. Times come from the pasted points, or they are spread across the video length. |
| Hashtags | At most 15, no spaces, strongest three first. |
| Tags | YouTube tag box text, comma-separated, at most 500 characters. |

Chapter names for a figure video are introduction, packaging, accessories, sculpt, paint, size, display, and final thoughts. Vietnamese uses the same beats.

## How a suggestion is built

1. Fetch the public product page. Private hosts, localhost, and link-local addresses are refused.
2. Read the figure name, series, scale, sculptor, painter, price, and description from the page (definition lists, tables, JSON-LD, Open Graph, and the shop data layer).
3. Draft the title, the three description parts, and the tags with the built-in template.
4. If an API key is available, rewrite the prose through the cursor bridge. Chapter timestamps stay on the clock the user supplied. If the tool call fails, the template is kept and the failure is shown as a note.

## Cursor bridge

`src/lib/cursor-bridge.ts` is the only module that calls a model. The rest of the app hands it a system prompt and a user prompt.

The bridge accepts a key from any of these tools:

- OpenAI-compatible chat completions: OpenAI, Groq, OpenRouter, DeepSeek, Mistral, Together, xAI, Azure OpenAI, Ollama, LM Studio, and Gemini's OpenAI endpoint
- Anthropic Messages, when the key starts with `sk-ant-` or the base URL is Anthropic
- Gemini generateContent, when the key starts with `AIza` or the base URL is Google's Gemini host
- Cursor, when the key starts with `cursor_` or the base URL host is `cursor.com`. The bridge calls `@cursor/sdk` `Agent.prompt` on the local machine with no file tools. Leave the base URL empty. Default model is `composer-2.5`.

A key alone selects the default host and model. Set `AI_BASE_URL` and `AI_MODEL` when the key could belong to more than one tool, which is common for `sk-` keys. A base URL typed into the form must be public `https`. A model server on the same machine is configured with `AI_BASE_URL` in the server environment, including `http://127.0.0.1:11434/v1`.

Server variables, first match wins: `AI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `MISTRAL_API_KEY`, `DEEPSEEK_API_KEY`, `XAI_API_KEY`, `TOGETHER_API_KEY`, `CURSOR_API_KEY`.

## Run

Legacy CLI, from this directory:

```bash
npm install
npm run dev
npm run cli -- --url "https://www.goodsmile.com/en/product/8731" --lang vi --duration 8:00
```

Docker:

```bash
docker compose up --build
```

The site is on port 3000. The CLI image is separate:

```bash
docker compose --profile cli run --rm cli --url "https://www.goodsmile.com/en/product/8731" --lang en
```

## Layout

- `src/lib/suggest.ts` runs the pipeline
- `src/lib/cursor-bridge.ts` calls the AI tool
- `src/lib/copy.ts` builds the template and applies a bridge draft
- `src/app/api/suggest/route.ts` is the web endpoint
- `cli/suggest.ts` is the legacy CLI
- `.cursor/skills/youtube-figure-seo/` is the reusable agent skill
