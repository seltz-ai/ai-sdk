import { describe, expect, it } from 'vitest';
import { seltzAnswer, seltzFetch, seltzSearch } from '../../src';
import { run } from '../helpers';

describe.skipIf(!process.env.SELTZ_API_KEY)('live Seltz API', () => {
  it('searches the web', async () => {
    const results = await run(seltzSearch(), { query: 'what is the Vercel AI SDK', maxResults: 3 });

    expect(results.length).toBeGreaterThan(0);
    expect(results.length).toBeLessThanOrEqual(3);
    for (const result of results) {
      expect(result.url).toBeTruthy();
      expect(result.content).toBeTruthy();
    }
  });

  it('fetches a page as Markdown', async () => {
    const pages = await run(seltzFetch(), { urls: ['https://ai-sdk.dev/'] });

    expect(pages).toHaveLength(1);
    expect(pages[0]!.url).toBe('https://ai-sdk.dev/');
    expect(pages[0]!.content).toBeTruthy();
  });

  it('answers a question with sources', async () => {
    const result = await run(seltzAnswer(), { query: 'What is the Vercel AI SDK?' });

    expect(result.answer).toBeTruthy();
    expect(Array.isArray(result.sources)).toBe(true);
  });
});
