/** Settings shared by every Seltz tool. */
export interface SeltzToolSettings {
  /**
   * Seltz API key. Defaults to the `SELTZ_API_KEY` environment variable.
   */
  apiKey?: string;
  /**
   * Base URL of the Seltz API. Defaults to `https://api.seltz.ai`.
   */
  baseURL?: string;
  /**
   * Custom `fetch` implementation, for example to add logging or retries.
   */
  fetch?: typeof globalThis.fetch;
}

const DEFAULT_BASE_URL = 'https://api.seltz.ai';

// tsup and vitest replace this with the version in package.json.
declare const __SELTZ_AI_SDK_VERSION__: string;

// Analytics read the first word of the user agent, so it must not contain spaces.
const USER_AGENT = `seltz-ai-sdk/${__SELTZ_AI_SDK_VERSION__}`;

/** Error returned by the Seltz API. */
export class SeltzAPIError extends Error {
  readonly status: number;
  readonly code: string | undefined;

  constructor(status: number, code: string | undefined, message: string) {
    super(message);
    this.name = 'SeltzAPIError';
    this.status = status;
    this.code = code;
  }
}

function resolveApiKey(apiKey: string | undefined): string {
  const key =
    apiKey ??
    (typeof process !== 'undefined' ? process.env?.SELTZ_API_KEY : undefined);
  if (!key) {
    throw new Error(
      'Seltz API key is missing. Pass `apiKey` or set the SELTZ_API_KEY environment variable.',
    );
  }
  return key;
}

/** Sends a POST request to a Seltz API endpoint and returns the parsed JSON. */
export async function seltzRequest<T>(
  path: string,
  body: Record<string, unknown>,
  settings: SeltzToolSettings,
  abortSignal?: AbortSignal,
): Promise<T> {
  const fetchFn = settings.fetch ?? globalThis.fetch;
  const baseURL = (settings.baseURL ?? DEFAULT_BASE_URL).replace(/\/+$/, '');

  const response = await fetchFn(`${baseURL}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': resolveApiKey(settings.apiKey),
      'user-agent': USER_AGENT,
    },
    body: JSON.stringify(body),
    signal: abortSignal,
  });

  if (!response.ok) {
    let code: string | undefined;
    let message = `Seltz API request failed with status ${response.status}`;
    try {
      const data = (await response.json()) as {
        error?: { code?: string; message?: string };
      };
      code = data.error?.code;
      if (data.error?.message) {
        message = `${message}: ${data.error.message}`;
      }
    } catch {
      // The body was not JSON: keep the generic message.
    }
    throw new SeltzAPIError(response.status, code, message);
  }

  return (await response.json()) as T;
}
