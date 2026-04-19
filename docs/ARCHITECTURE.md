# Architecture

This is the concrete, running version of the **Client–Host–Server triad** from Chapter 3 of the thesis.

```
┌───────────────────────────┐    MCP over          ┌──────────────────────────┐    REST + JWT    ┌──────────────────────┐
│  chat-host   (port 3000)  │── Streamable HTTP ──▶│  mcp-server  (port 3002) │────────────────▶│  cms  (port 3001)    │
│  Host + MCP Client        │   (JSON-RPC 2.0)     │  MCP Server              │   HS256 token   │  Target website       │
│                           │                      │                          │                  │                      │
│ • Next.js 16 app router   │                      │ • @modelcontextprotocol/ │                  │ • Next.js + Prisma    │
│ • Claude + Gemini/Vertex  │                      │   sdk 1.27               │                  │ • SQLite (dev.db)     │
│ • Vercel AI SDK v6        │                      │ • 7 tools + 1 resource   │                  │ • /blog public page   │
│ • Tool-call audit SSE     │                      │ • JWT minted per call    │                  │ • /api/v1/* REST API  │
│ • HITL approval modal     │                      │                          │                  │ • ErrorLog table      │
└───────────────────────────┘                      └──────────────────────────┘                  └──────────────────────┘
```

## Why three processes

The thesis argues for separation of concerns between host, client, and server. A single monolith would still "work" but would *hide* the exact thing the paper is arguing for. Running three terminals makes the boundaries visible and auditable.

## Request lifecycle — "delete the first post"

1. User types `delete the first post` in the chat UI (`apps/chat-host/app/page.tsx`).
2. The browser POSTs to `/api/chat`.
3. `apps/chat-host/app/api/chat/route.ts`:
   - calls `listMcpTools()` → JSON-RPC `tools/list` over HTTP to the MCP server;
   - wraps each tool in an AI SDK `dynamicTool`;
   - calls `streamText({ model, tools, messages })` with the user's chosen model.
4. Claude/Gemini decides it needs `list_posts` first (so it can learn which post is "first"). AI SDK invokes the wrapped tool's `execute`.
5. `execute` fires an `emitTrace('tool-call')` → browser audit panel updates via SSE.
6. `execute` calls `callMcpTool('list_posts', {})`:
   - the MCP client issues JSON-RPC `tools/call`;
   - `apps/mcp-server/src/tools.ts` handles it, mints a JWT via `jwt.ts`, calls `CMS_BASE_URL/api/v1/posts`;
   - `apps/cms/lib/auth.ts` verifies the JWT, `prisma.post.findMany` returns posts.
7. Result flows back; `emitTrace('tool-result')`.
8. Claude calls `delete_post({ id: 1 })`. The execute wrapper sees `delete_post ∈ DESTRUCTIVE_TOOLS`:
   - `createApproval(...)` stores a pending approval;
   - `emitTrace('approval-needed')` → UI renders an **ApprovalCard** inline in the chat;
   - the tool's `execute` awaits a Promise that resolves when the user clicks.
9. User clicks **Approve** → `POST /api/approval/:id` → `resolveApproval(id, 'approve')` → Promise resolves.
10. The MCP tool actually runs: `DELETE /api/v1/posts/1` with a fresh JWT.
11. `emitTrace('tool-result')` → audit panel shows the 200 response → Claude narrates "Deleted post #1 (sub: ai-agent)."
12. Refreshing `http://localhost:3001/blog` shows the post is gone.

## Why stateless Streamable HTTP

`apps/mcp-server/src/index.ts` creates a fresh `StreamableHTTPServerTransport` per POST with `sessionIdGenerator: undefined`. That keeps the demo simple — no session store, no reconnect dance — at the cost of per-request connection overhead, which is irrelevant here.

## Why `dynamicTool` + `jsonSchema()`

MCP advertises tool inputs as JSON Schema. AI SDK v6 accepts JSON Schema directly via `jsonSchema(...)`, so we don't hand-translate to Zod per tool. This keeps `apps/chat-host/app/api/chat/route.ts` short and means adding a new MCP tool requires zero changes to the chat host.

## Persistence of in-process state

Two pieces of state must survive Next.js HMR in dev mode:

- `apps/chat-host/lib/trace-bus.ts` — event emitter + 200-item ring buffer, stashed on `globalThis.__mcpTrace`.
- `apps/chat-host/lib/hitl-store.ts` — pending approval Promises, stashed on `globalThis.__mcpHitl`.

Without the `globalThis` trick, every code change would reset the audit panel and orphan in-flight approvals.

## Security surface

- **Between chat-host and mcp-server**: no auth. Both are on localhost. Adding OAuth here is the natural next step and is mentioned as future work in the thesis.
- **Between mcp-server and cms**: HS256 JWT, 5-minute expiry, `sub: "ai-agent"`, `roles: ["editor"]`. The CMS writes `createdBy: claims.sub` on every row so the audit trail shows who did what — AI vs human. Thesis §3.3.1.
- **Destructive-tool gate**: `DESTRUCTIVE_TOOLS` set in `packages/shared/src/index.ts`. Universally enforced inside the execute wrapper; the AI SDK has no way to bypass it. Thesis §3.3.2.
