/**
 * A very small MCP client. The page uses the same address and the same messages as any
 * assistant, so what you see here is what an assistant gets.
 */
export type Field = {
  type: 'string' | 'integer' | 'boolean';
  description?: string;
  default?: unknown;
  examples?: unknown[];
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
};

export type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: { properties?: Record<string, Field> };
  annotations?: { readOnlyHint?: boolean };
};

export type ToolResult = {
  content: { text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
};

const VERSION = '2026-07-28';

export async function ask<T>(
  address: string,
  method: 'tools/list' | 'tools/call',
  params: Record<string, unknown> = {},
) {
  const request = {
    jsonrpc: '2.0',
    id: 1,
    method,
    params: {
      ...params,
      _meta: {
        'io.modelcontextprotocol/protocolVersion': VERSION,
        'io.modelcontextprotocol/clientInfo': { name: 'countersign-page', version: '1.0.0' },
        'io.modelcontextprotocol/clientCapabilities': {},
      },
    },
  };
  const answer = await fetch(address, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': VERSION,
      'Mcp-Method': method,
      ...(typeof params.name === 'string' && { 'Mcp-Name': params.name }),
    },
    body: JSON.stringify(request),
  });
  const response = (await answer.json()) as { result?: T; error?: { message: string } };
  if (!response.result) throw new Error(response.error?.message ?? 'No answer');
  return { request, response, result: response.result };
}
