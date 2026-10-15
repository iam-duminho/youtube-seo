import { messages } from "./messages";
import { SuggestError, type Language } from "./types";

const MIN_SECONDS = 30;
const MAX_SECONDS = 12 * 60 * 60;

export function parseDuration(value: string | undefined, language: Language, fallback = 8 * 60): number {
  if (!value?.trim()) return fallback;
  const text = value.trim().toLowerCase();
  const copy = messages(language);

  if (/^\d+s$/.test(text)) return clamp(Number(text.slice(0, -1)), copy.duration);
  if (/^\d+m$/.test(text)) return clamp(Number(text.slice(0, -1)) * 60, copy.duration);

  const parts = text.split(":");
  if (parts.length < 2 || parts.length > 3 || parts.some((part) => !/^\d+$/.test(part))) {
    throw new SuggestError(copy.duration);
  }

  const numbers = parts.map(Number);
  const seconds = numbers.length === 3 ? numbers[0] * 3600 + numbers[1] * 60 + numbers[2] : numbers[0] * 60 + numbers[1];
  if (numbers.length === 3 && (numbers[1] > 59 || numbers[2] > 59)) {
    throw new SuggestError(copy.duration);
  }
  if (numbers.length === 2 && numbers[1] > 59) throw new SuggestError(copy.duration);
  return clamp(seconds, copy.duration);
}

export function parseClock(value: string, language: Language, original: string): number {
  const parts = value.split(":");
  if (parts.length < 2 || parts.length > 3 || parts.some((part) => !/^\d+$/.test(part))) {
    throw new SuggestError(messages(language).time(original));
  }
  const numbers = parts.map(Number);
  if (numbers.length === 3) {
    if (numbers[1] > 59 || numbers[2] > 59) throw new SuggestError(messages(language).time(original));
    return numbers[0] * 3600 + numbers[1] * 60 + numbers[2];
  }
  if (numbers[1] > 59) throw new SuggestError(messages(language).time(original));
  return numbers[0] * 60 + numbers[1];
}

export function parseTimeLines(
  value: string | undefined,
  language: Language,
): { at: number; label?: string }[] | undefined {
  if (!value?.trim()) return undefined;
  const chunks = value.includes("\n") ? value.split(/\n/) : value.split("|");
  const points = chunks
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^(\d{1,2}:\d{2}(?::\d{2})?)(?:\s+(.+))?$/);
      if (!match) throw new SuggestError(messages(language).time(line));
      return { at: parseClock(match[1], language, line), label: match[2]?.trim() || undefined };
    });
  return points.length ? points : undefined;
}

export function formatStamp(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remain = seconds % 60;
  const pad = (value: number) => value.toString().padStart(2, "0");
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(remain)}`;
  return `${minutes}:${pad(remain)}`;
}

function clamp(seconds: number, message: string): number {
  if (!Number.isFinite(seconds) || seconds < MIN_SECONDS || seconds > MAX_SECONDS) {
    throw new SuggestError(message);
  }
  return Math.round(seconds);
}
