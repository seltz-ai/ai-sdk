import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { seltzAnswer, seltzFetch, seltzSearch, type SeltzToolSettings } from '../../src';
import { run } from '../helpers';

const { version } = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
) as { version: string };

function mockFetch(body: unknown) {
  return vi.fn(
    async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify(body), { status: 200 }),
  );
}

function userAgentOf(fetch: ReturnType<typeof mockFetch>): string | undefined {
  return (fetch.mock.calls[0]![1]?.headers as Record<string, string>)['user-agent'];
}

const tools = [
  {
    name: 'seltzSearch',
    response: { documents: [] },
    call: (settings: SeltzToolSettings) => run(seltzSearch(settings), { query: 'q' }),
  },
  {
    name: 'seltzFetch',
    response: { results: [] },
    call: (settings: SeltzToolSettings) =>
      run(seltzFetch(settings), { urls: ['https://example.com'] }),
  },
  {
    name: 'seltzAnswer',
    response: { answer: 'An answer.', citations: [] },
    call: (settings: SeltzToolSettings) => run(seltzAnswer(settings), { query: 'q' }),
  },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('user agent', () => {
  it.each(tools)('is sent by $name through a custom fetch', async ({ response, call }) => {
    const fetch = mockFetch(response);

    await call({ apiKey: 'test-key', fetch });

    expect(userAgentOf(fetch)).toBe(`seltz-ai-sdk/${version}`);
  });

  it.each(tools)('is sent by $name through the global fetch', async ({ response, call }) => {
    const fetch = mockFetch(response);
    vi.stubGlobal('fetch', fetch);

    await call({ apiKey: 'test-key' });

    expect(userAgentOf(fetch)).toBe(`seltz-ai-sdk/${version}`);
  });

  it('starts with the package name and has no spaces', async () => {
    const fetch = mockFetch({ documents: [] });

    await run(seltzSearch({ apiKey: 'test-key', fetch }), { query: 'q' });

    expect(userAgentOf(fetch)).toMatch(/^seltz-ai-sdk\/\S+$/);
  });
});
