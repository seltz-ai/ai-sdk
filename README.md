# @seltz/ai-sdk

[Seltz](https://seltz.ai?utm_source=vercel-ai-sdk&utm_medium=integration&utm_campaign=marketplace) web search, page fetching and grounded answers as tools for the [Vercel AI SDK](https://ai-sdk.dev).

| Tool | What it does |
|------|--------------|
| `seltzSearch` | Searches the web and returns each result's URL, content and publication date |
| `seltzFetch` | Reads up to 20 pages in full and returns their content as Markdown |
| `seltzAnswer` | Answers a question, grounded in web search, with the URLs it cites |

The tools call the Seltz REST API with `fetch`, so they run on Node.js, Vercel Functions, the Edge runtime, Bun and Deno. They work with AI SDK 5, 6 and 7.

## Installation

```bash
npm install @seltz/ai-sdk
```

Get an API key from the [Seltz Console](https://console.seltz.ai?utm_source=vercel-ai-sdk&utm_medium=integration&utm_campaign=marketplace) and set it as an environment variable:

```bash
export SELTZ_API_KEY="your-api-key"
```

## Usage

```ts
import { generateText, isStepCount } from 'ai';
import { seltzAnswer, seltzFetch, seltzSearch } from '@seltz/ai-sdk';

const { text } = await generateText({
  model: 'openai/gpt-5-mini',
  prompt: 'What are the latest developments in AI reasoning?',
  tools: {
    webSearch: seltzSearch(),
    webFetch: seltzFetch(),
    answer: seltzAnswer(),
  },
  stopWhen: isStepCount(5),
});

console.log(text);
```

On AI SDK 5 and 6, use `stepCountIs` in place of `isStepCount`.

## Tools

### `seltzSearch`

The model passes a `query` and, optionally, `maxResults` (default 10). The tool returns a list of results:

```ts
[{ url: 'https://...', content: '...', publishedDate: '2026-12-01T00:00:00Z' }]
```

`publishedDate` is present only when the publication date is known.

### `seltzFetch`

The model passes `urls`, at most 20. The tool returns one entry per page it fetched, with the requested `url` and the page `content` as Markdown. It leaves out pages it could not fetch.

### `seltzAnswer`

The model passes a `query`. The tool returns the `answer` as Markdown and a `sources` list with the URLs it cites.

## Settings

Every tool accepts the same optional settings:

```ts
seltzSearch({
  apiKey: 'your-api-key', // defaults to the SELTZ_API_KEY environment variable
  baseURL: 'https://api.seltz.ai', // default
  fetch: customFetch, // for example to add logging or retries
});
```

When the API returns an error, the tool throws a `SeltzAPIError` with the HTTP `status`, the error `code` (for example `UNAUTHENTICATED`) and a message. The AI SDK passes the error back to the model as a tool error.

## Development

```bash
npm install
npm run typecheck
npm test
SELTZ_API_KEY="your-api-key" npm run test:integration
npm run build
```

## License

MIT
