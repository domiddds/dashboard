export const MAX_COMPANY_NAME_WORDS = 4;
export const COMPANY_NAME_TOO_LONG_WARNING =
  'Nama Perusahaan terlalu panjang. SIlakan disingkat saja!';

export function splitWords(value: string): string[] {
  return value.trim().split(/\s+/).filter(Boolean);
}

/**
 * Formats company name to a maximum of 2 lines:
 * - 0 words: []
 * - 1 word: [w1]
 * - 2 words: [w1, w2]
 * - 3 words: [w1 w2, w3]
 * - 4+ words: [w1 w2, w3 w4] (display clamped to first 4 words)
 */
export function formatCompanyNameLines(value: string): string[] {
  const words = splitWords(value);
  if (words.length === 0) return [];
  if (words.length === 1) return [words[0]];
  if (words.length === 2) return [words[0], words[1]];
  if (words.length === 3) return [`${words[0]} ${words[1]}`, words[2]];
  return [`${words[0]} ${words[1]}`, `${words[2]} ${words[3]}`];
}

export function isCompanyNameTooLong(value: string): boolean {
  return splitWords(value).length > MAX_COMPANY_NAME_WORDS;
}

/**
 * Formats full name with a maximum of 2 words per line.
 */
export function formatFullNameLines(value: string): string[] {
  const words = splitWords(value);
  if (words.length === 0) return [];
  const lines: string[] = [];
  for (let i = 0; i < words.length; i += 2) {
    lines.push(words.slice(i, i + 2).join(' '));
  }
  return lines;
}
