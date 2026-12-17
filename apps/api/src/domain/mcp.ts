export const MCP_RESOURCE = 'https://mcp.allcrewapp.com';
export const MCP_ENDPOINT = 'https://mcp.allcrewapp.com/mcp';
export const MCP_PROTOCOL = 'OAuth 2.1';
export const MCP_PROTOCOL_VERSION = '2025-06-18';
export const MCP_SCOPE = 'allcrew';
export const ACCESS_TOKEN_MINUTES = 60;
export const AUTH_CODE_MINUTES = 10;

export const COMPANION_CLIENTS = ['Claude', 'ChatGPT', 'Grok'] as const;
export type CompanionClient = (typeof COMPANION_CLIENTS)[number];

export function isCompanionClient(value: string): value is CompanionClient {
  return (COMPANION_CLIENTS as readonly string[]).includes(value);
}

export function protectedResourceMetadata(): {
  resource: string;
  authorization_servers: string[];
  bearer_methods_supported: string[];
  scopes_supported: string[];
} {
  return {
    resource: MCP_ENDPOINT,
    authorization_servers: [MCP_RESOURCE],
    bearer_methods_supported: ['header'],
    scopes_supported: [MCP_SCOPE],
  };
}

export function authorizationServerMetadata(): {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  registration_endpoint: string;
  response_types_supported: string[];
  grant_types_supported: string[];
  code_challenge_methods_supported: string[];
  token_endpoint_auth_methods_supported: string[];
  scopes_supported: string[];
} {
  return {
    issuer: MCP_RESOURCE,
    authorization_endpoint: `${MCP_RESOURCE}/authorize`,
    token_endpoint: `${MCP_RESOURCE}/token`,
    registration_endpoint: `${MCP_RESOURCE}/register`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [MCP_SCOPE],
  };
}

export function wwwAuthenticate(invalidToken: boolean): string {
  const metadata = `resource_metadata="${MCP_RESOURCE}/.well-known/oauth-protected-resource"`;
  if (!invalidToken) return `Bearer realm="mcp.allcrewapp.com", ${metadata}`;
  return `Bearer realm="mcp.allcrewapp.com", error="invalid_token", ${metadata}`;
}
