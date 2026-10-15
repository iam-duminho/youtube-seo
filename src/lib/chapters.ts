import { messages } from "./messages";
import { titleCase } from "./title-case";
import { CHAPTER_GAP_SECONDS, type Chapter, type Language } from "./types";
import { formatStamp } from "./time";

const FRACTIONS = [0, 0.08, 0.2, 0.38, 0.55, 0.7, 0.84, 0.93];

const LABELS: Record<Language, string[]> = {
  en: [
    "introduction",
    "packaging and box",
    "accessories and base",
    "sculpt details",
    "paint and finish",
    "size and proportions",
    "display and poses",
    "final thoughts",
  ],
  vi: [
    "giới thiệu",
    "hộp và bao bì",
    "phụ kiện và đế",
    "chi tiết điêu khắc",
    "sơn và hoàn thiện",
    "kích thước và tỉ lệ",
    "trưng bày và tạo dáng",
    "nhận xét cuối",
  ],
};

export function buildChapters(input: {
  language: Language;
  durationSeconds: number;
  points?: { at: number; label?: string }[];
}): { chapters: Chapter[]; warnings: string[] } {
  const labels = LABELS[input.language];
  const warnings: string[] = [];
  const copy = messages(input.language);

  if (input.points?.length) {
    const sorted = [...input.points].sort((a, b) => a.at - b.at);
    if (sorted[0].at !== 0) {
      sorted.unshift({ at: 0, label: labels[0] });
      warnings.push(copy.addedStart);
    }
    let moved = false;
    for (let index = 1; index < sorted.length; index += 1) {
      const minAt = sorted[index - 1].at + CHAPTER_GAP_SECONDS;
      if (sorted[index].at < minAt) {
        sorted[index] = { ...sorted[index], at: minAt };
        moved = true;
      }
    }
    if (moved) warnings.push(copy.spaced);
    return {
      warnings,
      chapters: sorted.slice(0, 20).map((point, index) => toChapter(point.at, point.label || labels[index] || labels.at(-1) || "detail")),
    };
  }

  const maxByDuration = Math.max(3, Math.floor((input.durationSeconds - 1) / CHAPTER_GAP_SECONDS) + 1);
  const count = Math.min(labels.length, maxByDuration, FRACTIONS.length);
  return { warnings, chapters: defaultTimes(input.durationSeconds, count).map((at, index) => toChapter(at, labels[index])) };
}

export function chapterBlock(chapters: Chapter[]): string {
  return chapters.map((chapter) => `${chapter.stamp} ${chapter.label}`).join("\n");
}

function toChapter(at: number, label: string): Chapter {
  return { at, stamp: formatStamp(at), label: titleCase(label) };
}

function defaultTimes(duration: number, count: number): number[] {
  const picked = FRACTIONS.slice(0, count);
  const lastFraction = picked[picked.length - 1] || 0.93;
  const lastTarget = Math.min(duration * 0.93, Math.max(CHAPTER_GAP_SECONDS, duration - CHAPTER_GAP_SECONDS));
  const times = picked.map((fraction, index) => (index === 0 ? 0 : Math.round((fraction / lastFraction) * lastTarget)));

  for (let index = 1; index < times.length; index += 1) {
    if (times[index] < times[index - 1] + CHAPTER_GAP_SECONDS) {
      times[index] = times[index - 1] + CHAPTER_GAP_SECONDS;
    }
  }

  while (times.length > 3 && times[times.length - 1] >= duration) times.pop();
  return times;
}
