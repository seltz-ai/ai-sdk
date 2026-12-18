import { generateText, isStepCount } from 'ai';
import { MockLanguageModelV3 } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import { seltzSearch } from '../../src';

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 10, text: 10, reasoning: 0 },
};

describe('with generateText', () => {
  it('runs the search tool when the model calls it', async () => {
    const fetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            documents: [{ url: 'https://example.com', content: 'Seltz is a search API.' }],
          }),
          { status: 200 },
        ),
    );
    const model = new MockLanguageModelV3({
      doGenerate: [
        {
          content: [
            {
              type: 'tool-call',
              toolCallId: 'call-1',
              toolName: 'webSearch',
              input: JSON.stringify({ query: 'what is seltz' }),
            },
          ],
          finishReason: { unified: 'tool-calls', raw: 'tool_calls' },
          usage,
          warnings: [],
        },
        {
          content: [{ type: 'text', text: 'Seltz is a search API.' }],
          finishReason: { unified: 'stop', raw: 'stop' },
          usage,
          warnings: [],
        },
      ],
    });

    const result = await generateText({
      model,
      prompt: 'What is Seltz?',
      tools: { webSearch: seltzSearch({ apiKey: 'test-key', fetch }) },
      stopWhen: isStepCount(3),
    });

    expect(fetch).toHaveBeenCalledOnce();
    const toolResults = result.steps.flatMap((step) => step.toolResults);
    expect(toolResults).toHaveLength(1);
    expect(toolResults[0]!.output).toEqual([
      { url: 'https://example.com', content: 'Seltz is a search API.' },
    ]);
    expect(result.text).toBe('Seltz is a search API.');
  });
});
