import express, { type Request, type Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { registerTools } from './tools.js';
import { registerResources } from './resources.js';

const PORT = Number(process.env.MCP_SERVER_PORT || 3002);

/**
 * MCP Server — "the Worker" (paper §3.1.1).
 *
 * Exposes CMS tools over Streamable HTTP on POST /mcp.
 * Uses a stateless transport (no session IDs) so any client can
 * connect/reconnect freely — fine for a demo.
 */
async function main() {
  const mcp = new McpServer(
    { name: 'knowledge-cms-mcp', version: '0.1.0' },
    {
      instructions:
        'You are connected to the Knowledge University mini-CMS. You can list, read, create, update, and delete blog posts; upload media; and inspect error logs. Destructive actions (update_post, delete_post) require human approval and will be intercepted by the chat host.',
    },
  );

  registerTools(mcp);
  registerResources(mcp);

  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/healthz', (_req, res) => {
    res.json({ ok: true, name: 'knowledge-cms-mcp' });
  });

  // Streamable HTTP endpoint. Each request creates a fresh transport so
  // every call is independent — simpler to reason about for the demo.
  app.post('/mcp', async (req: Request, res: Response) => {
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => void transport.close());
    try {
      await mcp.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      console.error('[mcp] request error:', err);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: 'internal server error' },
          id: null,
        });
      }
    }
  });

  app.get('/mcp', (_req, res) => {
    // SSE fallback is not used by our chat host, but be polite about it.
    res.status(405).json({ error: 'POST /mcp only (Streamable HTTP)' });
  });

  app.listen(PORT, () => {
    console.log(`✓ MCP server listening on http://localhost:${PORT}/mcp`);
    console.log(`  Tools: list_posts, get_post, create_post, update_post, delete_post, upload_media, get_error_logs`);
    console.log(`  Resource: cms://logs/error`);
  });
}

main().catch((err) => {
  console.error('[mcp] fatal:', err);
  process.exit(1);
});
