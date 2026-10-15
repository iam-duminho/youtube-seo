import { lookup } from "node:dns/promises";
import { messages } from "./messages";
import { HTML_MAX_BYTES, SuggestError, type Language } from "./types";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";

export async function fetchPublicHtml(rawUrl: string, language: Language): Promise<string> {
  const copy = messages(language);
  let current = await assertPublicUrl(rawUrl, language);

  for (let hop = 0; hop < 5; hop += 1) {
    let response: Response;
    try {
      response = await fetch(current, {
        redirect: "manual",
        headers: {
          accept: "text/html,application/xhtml+xml",
          "accept-language": language === "vi" ? "vi,en;q=0.8" : "en,vi;q=0.8",
          "user-agent": USER_AGENT,
        },
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new SuggestError(copy.fetch, 502);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new SuggestError(copy.fetch, 502);
      current = await assertPublicUrl(new URL(location, current).toString(), language);
      continue;
    }

    if (!response.ok) throw new SuggestError(copy.fetch, 502);
    const type = response.headers.get("content-type") ?? "";
    if (type && !/text\/html|application\/xhtml\+xml|text\/plain/i.test(type)) {
      throw new SuggestError(copy.notPage, 422);
    }
    const length = Number(response.headers.get("content-length") ?? "0");
    if (Number.isFinite(length) && length > HTML_MAX_BYTES) throw new SuggestError(copy.tooLarge, 422);
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > HTML_MAX_BYTES) throw new SuggestError(copy.tooLarge, 422);
    return new TextDecoder("utf-8").decode(buffer);
  }

  throw new SuggestError(copy.fetch, 502);
}

export async function assertPublicUrl(rawUrl: string, language: Language): Promise<URL> {
  const copy = messages(language);
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new SuggestError(copy.badUrl);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new SuggestError(copy.badUrl);
  if (url.username || url.password) throw new SuggestError(copy.badUrl);

  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || isBlockedHost(host) || isPrivateAddress(host)) throw new SuggestError(copy.privateUrl);

  if (isIpAddress(host)) return url;

  let records: { address: string }[];
  try {
    records = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new SuggestError(copy.fetch, 502);
  }
  if (records.length === 0 || records.some((record) => isPrivateAddress(record.address))) {
    throw new SuggestError(copy.privateUrl);
  }
  return url;
}

function isBlockedHost(host: string): boolean {
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "host.docker.internal" ||
    host === "metadata.google.internal"
  );
}

function isIpAddress(host: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":");
}

function isPrivateAddress(address: string): boolean {
  const host = address.toLowerCase().replace(/^\[|\]$/g, "");
  if (host.startsWith("::ffff:")) return isPrivateAddress(host.slice(7));
  if (host === "::1" || host === "::") return true;
  if (host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")) return true;

  const parts = host.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}
