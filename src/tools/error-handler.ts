// src/tools/error-handler.ts
import { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

type ToolHandler<T> = (args: T) => Promise<CallToolResult>;

export function withErrorHandler<T>(handler: ToolHandler<T>): ToolHandler<T> {
  return async (args: T) => {
    try {
      return await handler(args);
    } catch (err: any) {
      const status = err.response?.status ?? err.code ?? 'UNKNOWN';
      const message = err.response?.data?.error?.message ?? err.message ?? 'An unknown error occurred';

      let errorText = `Error (${status}): ${message}`;

      // Add retry hint for rate limiting
      if (status === 429) {
        const retryAfter = err.response?.headers?.['retry-after'];
        if (retryAfter) {
          errorText += `\nRetry after: ${retryAfter} seconds`;
        }
      }

      return {
        content: [{ type: 'text' as const, text: errorText }],
        isError: true,
      };
    }
  };
}
