/**
 * Helpers for voicing long text: split it into sentence-aligned chunks that fit a
 * provider's per-request limit, and run requests with bounded concurrency.
 */

/** Like Promise.all over `items`, but with at most `limit` calls running at once. Keeps order. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** Split text into chunks of at most `max` characters, preferring sentence, then word boundaries. */
export function splitText(text: string, max: number): string[] {
  const sentences = text.match(/[^.!?।\n]+[.!?।]*[\s]*|\n+/gu) ?? [text];
  const chunks: string[] = [];
  let current = "";
  const push = () => {
    if (current.trim()) chunks.push(current.trim());
    current = "";
  };
  for (const sentence of sentences) {
    if ((current + sentence).length <= max) {
      current += sentence;
      continue;
    }
    push();
    if (sentence.length <= max) {
      current = sentence;
      continue;
    }
    // A single very long sentence: fall back to word boundaries, then hard cuts.
    for (const word of sentence.split(/(\s+)/)) {
      if ((current + word).length > max) push();
      if (word.length > max) {
        for (let i = 0; i < word.length; i += max) chunks.push(word.slice(i, i + max));
      } else current += word;
    }
  }
  push();
  return chunks.length ? chunks : [text.slice(0, max)];
}
