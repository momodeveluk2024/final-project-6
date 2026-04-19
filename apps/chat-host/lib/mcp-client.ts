import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

/**
 * Single shared MCP client for the chat host.
 *
 * The client connects to the MCP server lazily on first use. Every request
 * re-uses this one connection — the server is stateless, so no coordination
 * is needed.
 */

let clientPromise: Promise<Client> | null = null;

export function getMcpClient(): Promise<Client> {
  if (clientPromise) return clientPromise;

  clientPromise = (async () => {
    const url = new URL(process.env.MCP_SERVER_URL || 'http://localhost:3002/mcp');
    const transport = new StreamableHTTPClientTransport(url);
    const client = new Client(
      { name: 'chat-host', version: '0.1.0' },
      { capabilities: {} },
    );
    await client.connect(transport);
    return client;
  })();

  return clientPromise;
}

export async function listMcpTools() {
  const client = await getMcpClient();
  const { tools } = await client.listTools();
  return tools;
}

export async function callMcpTool(name: string, args: Record<string, unknown>) {
  const client = await getMcpClient();
  return client.callTool({ name, arguments: args });
}
