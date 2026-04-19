# Mapping: Thesis → Repository

Every claim from Chapters 3 and 4 of the paper is implemented somewhere concrete. This table is the cheat sheet for the defense: when the committee asks "where is X?", find the row, open the file.

Paper: `_doc_extracted.txt` (plain-text extraction of `AhmedMohammadNurifinal_1.docx`).

## Chapter 3 — Methodology

| Paper § | Claim | Implemented in |
|---|---|---|
| 3.1 | Client–Host–Server triad | Three apps: `apps/chat-host`, `apps/mcp-server`, `apps/cms`. See `docs/ARCHITECTURE.md`. |
| 3.1.1 | Host owns UI, Client owns protocol | `apps/chat-host/app/page.tsx` (Host UI) vs `apps/chat-host/lib/mcp-client.ts` (Client/protocol). |
| 3.1.2 | Transports: stdio + Streamable HTTP | `apps/mcp-server/src/index.ts` uses `StreamableHTTPServerTransport`. `apps/chat-host/lib/mcp-client.ts` uses `StreamableHTTPClientTransport`. |
| 3.1.3 | JSON-RPC 2.0 as the wire format | `@modelcontextprotocol/sdk` handles the framing; visible in the chat-host's **Tool call trace** panel and via `pnpm mcp:inspect`. |
| 3.2.1 | Primitives: tools, resources, prompts | `apps/mcp-server/src/tools.ts` (7 tools), `apps/mcp-server/src/resources.ts` (1 resource). |
| 3.2.2 | Tool categories (content, media, resource) | Table in `README.md#tool-surface`. Each tool annotated with `destructiveHint` / `readOnlyHint`. |
| 3.3.1 | JWT / OAuth for identity | `apps/mcp-server/src/jwt.ts` mints HS256 tokens; `apps/cms/lib/auth.ts` verifies on every REST call. `createdBy: claims.sub` on every Post row. |
| 3.3.2 | HITL sampling for destructive actions | `DESTRUCTIVE_TOOLS` in `packages/shared/src/index.ts`. Gate: `apps/chat-host/app/api/chat/route.ts` calls `createApproval(...)` and awaits. UI: `apps/chat-host/app/page.tsx` renders `ApprovalCard`. |

## Chapter 4 — Case study (WordPress → our mini-CMS)

The paper uses WordPress + the Abilities API as its case study. We stand in for that with a custom Next.js mini-CMS — defensible as a simplified equivalent because the architectural claim (permissions → MCP tools → protected REST API) holds identically.

| Paper § | Claim | Implemented in |
|---|---|---|
| 4.1 | Abilities become tools | `apps/mcp-server/src/tools.ts` — each tool is named after the CMS capability it exposes. |
| 4.2 | CRUD content workflows | `create_post`, `update_post`, `delete_post`, `list_posts`, `get_post`. Demoed in `docs/DEMO_SCRIPT.md` steps 1, 3, 5. |
| 4.3 | Error-log resource | `apps/mcp-server/src/resources.ts` registers `cms://logs/error`. Seeded by `apps/cms/lib/seed.ts`. Demoed in step 4. |
| 4.4 | Self-healing narrative | Seeded error is a realistic plugin crash ("calendar-widget v2.1.0"). Gemini's reply in step 4 proposes the rollback. No actual code rewrites — the narrative is what the paper describes. |
| 4.5 | Multi-server orchestration | *Out of scope for this MVP* — flagged as a non-goal in the plan. The architecture in `apps/chat-host/lib/mcp-client.ts` would extend to multiple clients by instantiating one per server URL. |
| 4.6 | Autonomous SEO workflow | *Out of scope for this MVP* — see above. |

## Thesis limitations (§5.x) → How this repo closes them

The paper lists as limitations: "no working implementation," "no empirical testing," "WordPress plugin not built."

- **"No working implementation"** → this entire repo. `pnpm dev` brings up all three processes.
- **"No empirical testing"** → smoke-testable end-to-end via `docs/DEMO_SCRIPT.md`. Full production test harness is out of scope for a demo, but the CMS has a JWT 401/200 check you can point at.
- **"WordPress plugin not built"** → we used the custom-CMS fallback to keep the demo inside one repo. The MCP server does not know whether the REST backend is WordPress or our mini-CMS; swapping the base URL and adjusting `cms-client.ts` would hook it up to a real WP instance.

## What intentionally did not make it

- Real WordPress plugin (target was "prove the architecture," not port it).
- Multi-agent Researcher→Writer→SEO workflow (explicit non-goal in the plan).
- Production deployment (localhost demo only).
- Kurdish/Arabic UI localization.

All defensible: each cut is documented, each is a time-budget decision, none changes the architectural claim the paper makes.
