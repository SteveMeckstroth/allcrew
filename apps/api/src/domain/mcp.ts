export const MCP_RESOURCE = 'https://mcp.allcrewapp.com';
export const MCP_PROTOCOL = 'OAuth 2.1';

export const COMPANION_CLIENTS = ['Claude', 'ChatGPT', 'Grok'] as const;
export type CompanionClient = (typeof COMPANION_CLIENTS)[number];

export function isCompanionClient(value: string): value is CompanionClient {
  return (COMPANION_CLIENTS as readonly string[]).includes(value);
}
