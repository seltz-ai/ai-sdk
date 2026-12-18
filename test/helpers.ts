import type { Tool } from 'ai';

/** Runs a tool's `execute` the way the AI SDK does and returns its output. */
export async function run<INPUT, OUTPUT>(
  tool: Tool<INPUT, OUTPUT>,
  input: INPUT,
  options: { abortSignal?: AbortSignal } = {},
): Promise<OUTPUT> {
  if (!tool.execute) {
    throw new Error('Tool has no execute function.');
  }
  const output = tool.execute(input, { toolCallId: 'call-1', messages: [], ...options } as never);
  return (await output) as OUTPUT;
}
