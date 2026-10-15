import { readFile } from "node:fs/promises";
import { suggest } from "../src/lib/suggest";
import type { Language } from "../src/lib/types";

const args = readArgs(process.argv.slice(2));

if (args.help === "true" || (!args.url && !args.html)) {
  printHelp();
  process.exit(args.help === "true" ? 0 : 1);
}

const language: Language = args.lang === "vi" ? "vi" : "en";

void run();

async function run() {
  try {
    const html = args.html ? await readFile(args.html, "utf8") : undefined;
    const result = await suggest({
      url: args.url || "https://example.com/local-fixture",
      language,
      duration: args.duration,
      times: args.times,
      music: args.music,
      html,
      bridge:
        args["api-key"] || args["base-url"] || args.model
          ? { apiKey: args["api-key"], baseUrl: args["base-url"], model: args.model }
          : undefined,
    });

    if (args.format === "json") {
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      return;
    }

    const lines = [
      "TITLE",
      result.title,
      "",
      "DESCRIPTION",
      result.description,
      "",
      "TAGS",
      result.tagsText,
      "",
      result.engine === "bridge" && result.bridge
        ? `Bridge: ${result.bridge.provider} · ${result.bridge.model}`
        : "Bridge: template",
    ];
    if (result.warnings.length) lines.push(`Notes: ${result.warnings.join(" | ")}`);
    process.stdout.write(`${lines.join("\n")}\n`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not build suggestions.";
    process.stderr.write(`${message}\n`);
    process.exit(1);
  }
}

function printHelp() {
  process.stdout.write(`Suggest YouTube upload text from a figure manufacturer link.

Usage:
  npm run cli -- --url https://example.com/product/1 --lang en --duration 8:00

Options:
  --url         Product page link
  --lang        en or vi (default en)
  --duration    8:00, 90s, or 12m (default 8:00)
  --times       Time points separated by newlines or |
  --music       Music license text added above the disclaimer
  --html        Read a saved page instead of fetching --url
  --api-key     API key from any AI tool, for this run
  --base-url    Tool base URL, when the key alone is not enough
  --model       Model name for that tool
  --format      text or json (default text)
  --help        Show this help

The server can also read AI_API_KEY, AI_BASE_URL, and AI_MODEL.
OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY, GROQ_API_KEY,
OPENROUTER_API_KEY, and CURSOR_API_KEY are accepted too. A cursor_ key uses the
local Cursor agent. Leave --base-url empty for that key. Every model call goes
through the cursor bridge.
`);
}

function readArgs(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) out[key] = "true";
    else {
      out[key] = next;
      index += 1;
    }
  }
  return out;
}
