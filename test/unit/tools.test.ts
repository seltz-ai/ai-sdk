import { afterEach, describe, expect, it, vi } from 'vitest';
import { SeltzAPIError, seltzAnswer, seltzFetch, seltzSearch } from '../../src';
import { run } from '../helpers';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function mockFetch(body: unknown, status = 200) {
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
    jsonResponse(body, status),
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('seltzSearch', () => {
  it('sends the query and maps the results', async () => {
    const fetch = mockFetch({
      documents: [
        { url: 'https://example1.com', content: 'Content 1', published_date: '2026-12-01' },
        { url: 'https://example2.com', content: 'Content 2', published_date: null },
      ],
    });
    const search = seltzSearch({ apiKey: 'test-key', fetch });

    const result = await run(search, { query: 'test query', maxResults: 2 });

    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('https://api.seltz.ai/v1/search');
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>)['x-api-key']).toBe('test-key');
    expect(JSON.parse(init?.body as string)).toEqual({ query: 'test query', max_results: 2 });
    expect(result).toEqual([
      { url: 'https://example1.com', content: 'Content 1', publishedDate: '2026-12-01' },
      { url: 'https://example2.com', content: 'Content 2' },
    ]);
  });

  it('asks for 10 results by default', async () => {
    const fetch = mockFetch({ documents: [] });
    const search = seltzSearch({ apiKey: 'test-key', fetch });

    await run(search, { query: 'test query' });

    expect(JSON.parse(fetch.mock.calls[0]![1]?.body as string)).toEqual({
      query: 'test query',
      max_results: 10,
    });
  });

  it('reads the API key from SELTZ_API_KEY', async () => {
    vi.stubEnv('SELTZ_API_KEY', 'env-key');
    const fetch = mockFetch({ documents: [] });
    const search = seltzSearch({ fetch });

    await run(search, { query: 'test query' });

    expect((fetch.mock.calls[0]![1]?.headers as Record<string, string>)['x-api-key']).toBe(
      'env-key',
    );
  });

  it('fails with a clear message when no API key is set', async () => {
    vi.stubEnv('SELTZ_API_KEY', '');
    const search = seltzSearch({ fetch: mockFetch({}) });

    await expect(run(search, { query: 'test query' })).rejects.toThrow(
      /SELTZ_API_KEY/,
    );
  });

  it('uses a custom base URL', async () => {
    const fetch = mockFetch({ documents: [] });
    const search = seltzSearch({ apiKey: 'test-key', baseURL: 'https://proxy.example.com/', fetch });

    await run(search, { query: 'test query' });

    expect(fetch.mock.calls[0]![0]).toBe('https://proxy.example.com/v1/search');
  });

  it('raises the API error code and message', async () => {
    const fetch = mockFetch(
      { error: { code: 'UNAUTHENTICATED', message: 'Invalid, expired, or revoked API key' } },
      401,
    );
    const search = seltzSearch({ apiKey: 'bad-key', fetch });

    const error = await run(search, { query: 'test query' }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SeltzAPIError);
    expect((error as SeltzAPIError).status).toBe(401);
    expect((error as SeltzAPIError).code).toBe('UNAUTHENTICATED');
    expect((error as SeltzAPIError).message).toContain('Invalid, expired, or revoked API key');
  });

  it('passes the abort signal to fetch', async () => {
    const fetch = mockFetch({ documents: [] });
    const search = seltzSearch({ apiKey: 'test-key', fetch });
    const controller = new AbortController();

    await run(search, { query: 'test query' }, { abortSignal: controller.signal });

    expect(fetch.mock.calls[0]![1]?.signal).toBe(controller.signal);
  });
});

describe('seltzFetch', () => {
  it('returns fetched pages and leaves out failed ones', async () => {
    const fetch = mockFetch({
      results: [
        { requested_url: 'https://example1.com', status: 'ok', markdown: '# Page 1' },
        {
          requested_url: 'https://example2.com',
          status: 'error',
          error: { code: 'fetch_failed' },
        },
      ],
    });
    const fetchTool = seltzFetch({ apiKey: 'test-key', fetch });

    const result = await run(fetchTool, { urls: ['https://example1.com', 'https://example2.com'] });

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('https://api.seltz.ai/v1/fetch');
    expect(JSON.parse(init?.body as string)).toEqual({
      urls: ['https://example1.com', 'https://example2.com'],
    });
    expect(result).toEqual([{ url: 'https://example1.com', content: '# Page 1' }]);
  });
});

describe('seltzAnswer', () => {
  it('returns the answer and its sources', async () => {
    const fetch = mockFetch({
      answer: 'The AI SDK is a TypeScript toolkit.',
      citations: [{ url: 'https://example1.com' }, { url: '' }],
    });
    const answer = seltzAnswer({ apiKey: 'test-key', fetch });

    const result = await run(answer, { query: 'What is the AI SDK?' });

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('https://api.seltz.ai/v1/answer');
    expect(JSON.parse(init?.body as string)).toEqual({ query: 'What is the AI SDK?' });
    expect(result).toEqual({
      answer: 'The AI SDK is a TypeScript toolkit.',
      sources: ['https://example1.com'],
    });
  });
});
