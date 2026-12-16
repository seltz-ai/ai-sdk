import { type Tool, tool } from 'ai';
import { z } from 'zod';
import { type SeltzToolSettings, seltzRequest } from './client';

/** Input the model passes to the search tool. */
export interface SeltzSearchInput {
  query: string;
  maxResults?: number;
}

/** Input the model passes to the fetch tool. */
export interface SeltzFetchInput {
  urls: string[];
}

/** Input the model passes to the answer tool. */
export interface SeltzAnswerInput {
  query: string;
}

/** One web search result. */
export interface SeltzSearchResult {
  url: string;
  content: string;
  /** Publication date as an ISO 8601 string, when known. */
  publishedDate?: string;
}

/** One fetched page. */
export interface SeltzFetchedPage {
  url: string;
  /** The page's main content as Markdown. */
  content: string;
}

/** A grounded answer and the URLs it cites. */
export interface SeltzAnswerResult {
  /** The answer as Markdown. */
  answer: string;
  sources: string[];
}

interface SearchResponse {
  documents?: Array<{
    url?: string | null;
    content?: string | null;
    published_date?: string | null;
  }>;
}

interface FetchResponse {
  results?: Array<{
    requested_url: string;
    status: string;
    markdown?: string | null;
  }>;
}

interface AnswerResponse {
  answer?: string;
  citations?: Array<{ url?: string | null }>;
}

/**
 * Web search tool. The model passes a query and gets back each result's URL,
 * content and, when known, its publication date.
 */
export function seltzSearch(
  settings: SeltzToolSettings = {},
): Tool<SeltzSearchInput, SeltzSearchResult[]> {
  return tool({
    description:
      'Search the web with Seltz for up-to-date information. Returns a list of results, ' +
      'each with the page URL, its content and, when known, its publication date.',
    inputSchema: z.object({
      query: z.string().describe('The search query.'),
      maxResults: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe('Maximum number of results to return. Defaults to 10.'),
    }),
    execute: async ({ query, maxResults }, options): Promise<SeltzSearchResult[]> => {
      const response = await seltzRequest<SearchResponse>(
        '/v1/search',
        { query, max_results: maxResults ?? 10 },
        settings,
        options?.abortSignal,
      );
      return (response.documents ?? []).map((doc) => ({
        url: doc.url ?? '',
        content: doc.content ?? '',
        ...(doc.published_date ? { publishedDate: doc.published_date } : {}),
      }));
    },
  });
}

/**
 * Page fetch tool. The model passes up to 20 URLs and gets back each page's
 * main content as Markdown. Pages that cannot be fetched are left out.
 */
export function seltzFetch(
  settings: SeltzToolSettings = {},
): Tool<SeltzFetchInput, SeltzFetchedPage[]> {
  return tool({
    description:
      'Read web pages in full with Seltz, for example a URL returned by a search. ' +
      'Returns the content of each page as Markdown. Pages that cannot be fetched are left out.',
    inputSchema: z.object({
      urls: z
        .array(z.string())
        .min(1)
        .max(20)
        .describe('The URLs of the pages to read, at most 20.'),
    }),
    execute: async ({ urls }, options): Promise<SeltzFetchedPage[]> => {
      const response = await seltzRequest<FetchResponse>(
        '/v1/fetch',
        { urls },
        settings,
        options?.abortSignal,
      );
      return (response.results ?? [])
        .filter((result) => result.status === 'ok')
        .map((result) => ({
          url: result.requested_url,
          content: result.markdown ?? '',
        }));
    },
  });
}

/**
 * Answer tool. The model passes a question and gets back an answer grounded in
 * web search results, with the URLs it cites.
 */
export function seltzAnswer(
  settings: SeltzToolSettings = {},
): Tool<SeltzAnswerInput, SeltzAnswerResult> {
  return tool({
    description:
      'Answer a question with Seltz, grounded in web search results. Use it when a direct ' +
      'answer is needed rather than a list of results. Returns the answer as Markdown and ' +
      'the URLs of the sources it cites.',
    inputSchema: z.object({
      query: z.string().describe('The question to answer.'),
    }),
    execute: async ({ query }, options): Promise<SeltzAnswerResult> => {
      const response = await seltzRequest<AnswerResponse>(
        '/v1/answer',
        { query },
        settings,
        options?.abortSignal,
      );
      return {
        answer: response.answer ?? '',
        sources: (response.citations ?? [])
          .map((citation) => citation.url)
          .filter((url): url is string => Boolean(url)),
      };
    },
  });
}
