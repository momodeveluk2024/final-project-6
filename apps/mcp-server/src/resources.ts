import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { cms } from './cms-client.js';

/**
 * Register CMS resources. The paper's §3.2.2 mentions `cms://logs/error`
 * as a subscribable URI — we expose it here. Subscription/change
 * notifications are outside the MVP scope but the resource is readable.
 */
export function registerResources(server: McpServer): void {
  server.registerResource(
    'error-log',
    'cms://logs/error',
    {
      title: 'CMS Error Log',
      description: 'Recent error/fatal/warn entries from the CMS. Updated live.',
      mimeType: 'application/json',
    },
    async (uri) => {
      const { entries } = await cms.getErrorLogs(50);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify({ count: entries.length, entries }, null, 2),
          },
        ],
      };
    },
  );
}
