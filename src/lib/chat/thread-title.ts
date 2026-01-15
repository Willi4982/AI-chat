export const DEFAULT_THREAD_TITLE = 'New chat';
const MAX_THREAD_TITLE_LENGTH = 60;

export function deriveThreadTitle(input: string, fallback = DEFAULT_THREAD_TITLE): string {
  if (!input) {
    return fallback;
  }

  const lines = input.split(/\r?\n/);
  let base = '';
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed) {
      base = trimmed;
      break;
    }
  }

  if (!base) {
    base = input.trim();
  }

  const normalized = base.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return fallback;
  }

  if (normalized.length <= MAX_THREAD_TITLE_LENGTH) {
    return normalized;
  }

  if (MAX_THREAD_TITLE_LENGTH <= 3) {
    return normalized.slice(0, MAX_THREAD_TITLE_LENGTH);
  }

  return `${normalized.slice(0, MAX_THREAD_TITLE_LENGTH - 3).trimEnd()}...`;
}
