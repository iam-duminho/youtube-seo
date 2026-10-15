function capitalizeWord(word: string): string {
  const chars = Array.from(word);
  if (chars.length > 0 && /^\p{L}$/u.test(chars[0])) {
    chars[0] = chars[0].toLocaleUpperCase();
  }
  return chars.join("");
}

/** Capitalize the first letter of each word and leave the rest of the word unchanged. */
export function titleCase(value: string): string {
  return value
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map(capitalizeWord)
    .join(" ");
}

export function isTitleCase(value: string): boolean {
  return value.split(" ").every((word) => {
    const chars = Array.from(word);
    if (chars.length === 0 || !/^\p{L}$/u.test(chars[0])) return true;
    return chars[0] === chars[0].toLocaleUpperCase();
  });
}
