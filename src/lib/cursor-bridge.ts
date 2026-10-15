import { assertPublicUrl } from "./fetch-page";
import { messages } from "./messages";
import { SuggestError, type BridgeProvider, type BridgeSettings, type Language } from "./types";

export type BridgeCallPlan = {
  provider: BridgeProvider;
  model: string;
  url?: string;
  headers?: Record<string, string>;
  body?: unknown;
};

export type ResolvedBridge = {
  apiKey: string;
  baseUrl?: string;
  model?: string;
  allowPrivateBase: boolean;
};

const ENV_KEYS = [
  "AI_API_KEY",
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "GEMINI_API_KEY",
  "GOOGLE_API_KEY",
  "GROQ_API_KEY",
  "OPENROUTER_API_KEY",
  "MISTRAL_API_KEY",
  "DEEPSEEK_API_KEY",
  "XAI_API_KEY",
  "TOGETHER_API_KEY",
  "CURSOR_API_KEY",
] as const;

/** Read a key from the request or from whichever AI tool variable is set on the server. */
export function resolveBridgeSettings(override?: BridgeSettings): ResolvedBridge | null {
  const requestKey = clean(override?.apiKey);
  const requestBase = clean(override?.baseUrl);
  const requestModel = clean(override?.model);
  const apiKey = requestKey || envKey();
  if (!apiKey) return null;

  const envBase = clean(process.env.AI_BASE_URL);
  return {
    apiKey,
    baseUrl: requestBase || envBase || undefined,
    model: requestModel || clean(process.env.AI_MODEL) || undefined,
    allowPrivateBase: !requestBase && Boolean(envBase),
  };
}

/**
 * The only place that calls an AI tool.
 * OpenAI-compatible tools, Anthropic, and Gemini are selected from the base URL or the key.
 */
export async function callCursorBridge(input: {
  apiKey: string;
  baseUrl?: string;
  model?: string;
  allowPrivateBase: boolean;
  system: string;
  user: string;
  language: Language;
}): Promise<{ text: string; provider: BridgeProvider; model: string }> {
  const plan = planBridgeCall(input);
  if (plan.provider === "cursor") return callCursorAgent(input, plan.model);
  if (!plan.url || !plan.headers || plan.body === undefined) {
    throw new SuggestError(messages(input.language).bridgeFailed("missing request"));
  }
  await assertBridgeDestination(plan.url, input.allowPrivateBase, input.language);

  let response: Response;
  try {
    response = await fetch(plan.url, {
      method: "POST",
      headers: plan.headers,
      body: JSON.stringify(plan.body),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new SuggestError(messages(input.language).bridgeFailed("network"));
  }

  const raw = await response.text();
  const safe = clip(redact(raw, input.apiKey), 160);
  if (!response.ok) throw new SuggestError(messages(input.language).bridgeFailed(safe || `HTTP ${response.status}`));

  let text = "";
  try {
    text = extractText(plan.provider, raw);
  } catch {
    throw new SuggestError(messages(input.language).bridgeFailed("unreadable response"));
  }
  if (!text.trim()) throw new SuggestError(messages(input.language).bridgeFailed("empty response"));
  return { text, provider: plan.provider, model: plan.model };
}

export function planBridgeCall(input: {
  apiKey: string;
  baseUrl?: string;
  model?: string;
  system: string;
  user: string;
  language: Language;
}): BridgeCallPlan {
  const endpoint = resolveEndpoint(input.apiKey, input.baseUrl, input.model, input.language);
  if (endpoint.provider === "cursor") {
    return { provider: "cursor", model: endpoint.model };
  }
  if (endpoint.provider === "anthropic") {
    return {
      provider: endpoint.provider,
      model: endpoint.model,
      url: anthropicUrl(endpoint.baseUrl),
      headers: {
        "content-type": "application/json",
        "x-api-key": input.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: {
        model: endpoint.model,
        max_tokens: 1800,
        temperature: 0.4,
        system: input.system,
        messages: [{ role: "user", content: input.user }],
      },
    };
  }

  if (endpoint.provider === "gemini") {
    const url = geminiUrl(endpoint.baseUrl, endpoint.model, input.apiKey);
    return {
      provider: endpoint.provider,
      model: endpoint.model,
      url,
      headers: { "content-type": "application/json" },
      body: {
        systemInstruction: { parts: [{ text: input.system }] },
        contents: [{ role: "user", parts: [{ text: input.user }] }],
        generationConfig: { temperature: 0.4 },
      },
    };
  }

  const url = openAiUrl(endpoint.baseUrl);
  return {
    provider: endpoint.provider,
    model: endpoint.model,
    url,
    headers: openAiHeaders(url, input.apiKey),
    body: {
      model: endpoint.model,
      temperature: 0.4,
      messages: [
        { role: "system", content: input.system },
        { role: "user", content: input.user },
      ],
    },
  };
}

export function parseModelJson(text: string): Record<string, unknown> {
  const fenced = text.trim().match(/```(?:json)?\s*([\s\S]*?)```/i);
  const source = fenced?.[1] ?? text;
  const start = source.indexOf("{");
  const end = source.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("json");
  const parsed = JSON.parse(source.slice(start, end + 1)) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("json");
  return parsed as Record<string, unknown>;
}

function resolveEndpoint(apiKey: string, baseUrl: string | undefined, model: string | undefined, language: Language) {
  if (isCursorKey(apiKey) || isCursorHost(baseUrl)) {
    return { provider: "cursor" as const, baseUrl: baseUrl || "https://api.cursor.com", model: model || "composer-2.5" };
  }
  if (baseUrl) {
    let parsed: URL;
    try {
      parsed = new URL(baseUrl);
    } catch {
      throw new SuggestError(messages(language).bridgeUrl);
    }
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    if (host.includes("anthropic.com")) {
      return { provider: "anthropic" as const, baseUrl, model: model || "claude-sonnet-4-5" };
    }
    if (host.includes("googleapis.com") && !path.includes("/openai")) {
      return { provider: "gemini" as const, baseUrl, model: model || "gemini-2.5-flash" };
    }
    return { provider: "openai-compatible" as const, baseUrl, model: model || defaultModel(host) };
  }

  if (apiKey.startsWith("sk-ant-")) {
    return { provider: "anthropic" as const, baseUrl: "https://api.anthropic.com", model: model || "claude-sonnet-4-5" };
  }
  if (apiKey.startsWith("AIza")) {
    return {
      provider: "gemini" as const,
      baseUrl: "https://generativelanguage.googleapis.com",
      model: model || "gemini-2.5-flash",
    };
  }
  if (apiKey.startsWith("gsk_")) {
    return {
      provider: "openai-compatible" as const,
      baseUrl: "https://api.groq.com/openai/v1",
      model: model || "llama-3.3-70b-versatile",
    };
  }
  if (apiKey.startsWith("sk-or-")) {
    return {
      provider: "openai-compatible" as const,
      baseUrl: "https://openrouter.ai/api/v1",
      model: model || "openai/gpt-4o-mini",
    };
  }
  if (apiKey.startsWith("xai-")) {
    return { provider: "openai-compatible" as const, baseUrl: "https://api.x.ai/v1", model: model || "grok-3" };
  }
  return { provider: "openai-compatible" as const, baseUrl: "https://api.openai.com/v1", model: model || "gpt-4o-mini" };
}

function isCursorKey(apiKey: string): boolean {
  return apiKey.startsWith("cursor_") || apiKey.startsWith("crsr_");
}

function isCursorHost(baseUrl: string | undefined): boolean {
  if (!baseUrl) return false;
  try {
    const host = new URL(baseUrl).hostname.toLowerCase();
    return host === "cursor.com" || host.endsWith(".cursor.com");
  } catch {
    return false;
  }
}

async function callCursorAgent(
  input: {
    apiKey: string;
    system: string;
    user: string;
    language: Language;
  },
  model: string,
): Promise<{ text: string; provider: "cursor"; model: string }> {
  const { Agent, CursorAgentError } = await import("@cursor/sdk");
  try {
    const result = await Agent.prompt(`${input.system}\n\n${input.user}\n\nReturn one JSON object and nothing else.`, {
      apiKey: input.apiKey,
      model: { id: model },
      tools: [],
      local: { cwd: process.cwd(), settingSources: [] },
    });
    if (result.status !== "finished" || !result.result?.trim()) {
      throw new SuggestError(messages(input.language).bridgeFailed(result.error?.message || result.status));
    }
    return { text: result.result, provider: "cursor", model };
  } catch (error) {
    if (error instanceof SuggestError) throw error;
    if (error instanceof CursorAgentError) {
      throw new SuggestError(messages(input.language).bridgeFailed(clip(error.message, 160)));
    }
    const message = error instanceof Error ? error.message : "cursor agent failed";
    throw new SuggestError(messages(input.language).bridgeFailed(clip(message, 160)));
  }
}

function defaultModel(host: string): string {
  if (host.includes("groq.com")) return "llama-3.3-70b-versatile";
  if (host.includes("openrouter.ai")) return "openai/gpt-4o-mini";
  if (host.includes("x.ai")) return "grok-3";
  if (host.includes("deepseek.com")) return "deepseek-chat";
  if (host.includes("mistral.ai")) return "mistral-small-latest";
  return "gpt-4o-mini";
}

function anthropicUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/$/, "").replace(/\/v1\/messages$/, "").replace(/\/v1$/, "");
  return `${trimmed}/v1/messages`;
}

function geminiUrl(baseUrl: string, model: string, apiKey: string): string {
  const trimmed = baseUrl.replace(/\/$/, "").replace(/\/v1beta$/, "");
  const url = new URL(`${trimmed}/v1beta/models/${encodeURIComponent(model)}:generateContent`);
  url.searchParams.set("key", apiKey);
  return url.toString();
}

function openAiUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/$/, "");
  const withPath = /\/chat\/completions$/i.test(trimmed) ? trimmed : `${trimmed}/chat/completions`;
  const url = new URL(withPath);
  if (url.hostname.includes("azure.com") && !url.searchParams.has("api-version")) {
    url.searchParams.set("api-version", "2024-10-21");
  }
  return url.toString();
}

function openAiHeaders(url: string, apiKey: string): Record<string, string> {
  const host = new URL(url).hostname;
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (host.includes("azure.com")) headers["api-key"] = apiKey;
  else headers.authorization = `Bearer ${apiKey}`;
  if (host.includes("openrouter.ai")) {
    headers["http-referer"] = "https://localhost";
    headers["x-title"] = "Figure Video SEO";
  }
  return headers;
}

async function assertBridgeDestination(url: string, allowPrivateBase: boolean, language: Language) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && !(allowPrivateBase && parsed.protocol === "http:")) {
    throw new SuggestError(messages(language).bridgeUrl);
  }
  if (allowPrivateBase) return;
  const check = new URL(parsed.origin);
  try {
    await assertPublicUrl(check.toString(), language);
  } catch (error) {
    if (error instanceof SuggestError) {
      throw new SuggestError(messages(language).bridgeUrl, error.status === 502 ? 502 : 400);
    }
    throw error;
  }
}

function extractText(provider: BridgeProvider, raw: string): string {
  const json = JSON.parse(raw) as Record<string, unknown>;
  if (provider === "anthropic") {
    const content = json.content;
    if (!Array.isArray(content)) return "";
    return content
      .map((part) => (part && typeof part === "object" && "text" in part && typeof part.text === "string" ? part.text : ""))
      .join("\n");
  }
  if (provider === "gemini") {
    const candidates = json.candidates;
    if (!Array.isArray(candidates) || !candidates[0] || typeof candidates[0] !== "object") return "";
    const content = (candidates[0] as { content?: { parts?: Array<{ text?: string }> } }).content;
    return (content?.parts ?? []).map((part) => part.text ?? "").join("\n");
  }
  const choices = json.choices;
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") return "";
  const message = (choices[0] as { message?: { content?: unknown } }).message;
  return openAiContent(message?.content);
}

function openAiContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part === "object" && "text" in part && typeof part.text === "string") return part.text;
      return "";
    })
    .join("");
}

function envKey(): string {
  for (const name of ENV_KEYS) {
    const value = clean(process.env[name]);
    if (value) return value;
  }
  return "";
}

function clean(value: string | undefined): string {
  return value?.trim() ?? "";
}

function redact(value: string, apiKey: string): string {
  const encoded = encodeURIComponent(apiKey);
  return value.split(apiKey).join("[key]").split(encoded).join("[key]");
}

function clip(value: string, max: number): string {
  const flat = value.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1)}…`;
}
