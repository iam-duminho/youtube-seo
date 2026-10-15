import { messages } from "@/lib/messages";
import { suggestBoth } from "@/lib/suggest";
import { HTML_MAX_BYTES, SuggestError, type BridgeSettings, type Language } from "@/lib/types";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Request body must be JSON." }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const language: Language = "vi";
  try {
    const result = await suggestBoth({
      url: stringField(record.url, 2000),
      duration: stringField(record.duration, 32),
      times: stringField(record.times, 4000),
      html: htmlField(record.html, language),
      music: stringField(record.music, 1000),
      bridge: bridgeField(record.bridge),
    });
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not build suggestions.";
    const status = error instanceof SuggestError ? error.status : 500;
    return Response.json({ error: message }, { status });
  }
}

function bridgeField(value: unknown): BridgeSettings | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const apiKey = stringField(record.apiKey, 500);
  const baseUrl = stringField(record.baseUrl, 300);
  const model = stringField(record.model, 120);
  if (!apiKey && !baseUrl && !model) return undefined;
  return { apiKey, baseUrl, model };
}

function htmlField(value: unknown, language: Language): string | undefined {
  if (typeof value !== "string") return undefined;
  const html = value.trim();
  if (!html) return undefined;
  if (Buffer.byteLength(html) > HTML_MAX_BYTES) throw new SuggestError(messages(language).tooLarge, 422);
  return html;
}

function stringField(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}
