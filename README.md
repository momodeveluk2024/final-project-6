# MCP Web Controller — Graduation Demo

Practical implementation of **"Controlling Web Application Using AI Agents and MCP (Model Context Protocol)"** — Ahmed Mohammad, Ahmed Dindar, Abdulmalik Kazm, Solin Youns. Knowledge University, Computer Science Department, supervised by Dr. Mustafa Zuhaer.

The thesis describes the architecture; this repository turns it into running software the committee can watch live.

---

## What you get

Three Node processes that map 1‑to‑1 onto the paper's **Client–Host–Server triad**:

| Process | Port | Role in paper §3.1.1 |
|---|---|---|
| `apps/chat-host`  | 3000 | **Host + Client** — Next.js chat UI, Claude / Gemini via AI SDK, MCP client |
| `apps/cms`        | 3001 | **Target website** — Next.js + Prisma + SQLite mini‑CMS with JWT‑guarded REST API |
| `apps/mcp-server` | 3002 | **MCP Server** — 7 tools + 1 resource over Streamable HTTP, JWT issuer |

Everything else in the thesis — JWT identity, HITL sampling for destructive tools, tool annotations, resource URIs — is wired in and visible from the UI.

---

## Quick start

```bash
# 1. Install
pnpm install

# 2. Configure
cp .env.example .env
#   Fill in ANTHROPIC_API_KEY and Google Vertex credentials.
#   See .env.example for the three Vertex auth modes.

# 3. Seed the CMS database
pnpm seed

# 4. Run everything
pnpm dev
```

Then open:

- http://localhost:3000 — chat UI (the cockpit)
- http://localhost:3001/blog — public blog that updates live as the AI acts

See [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) for the exact script to walk through in the defense.

---

## Available AI models

Flip between them with the model picker in the top bar of the chat UI.

- `claude-sonnet-4-5` — Anthropic
- `claude-haiku-4-5` — Anthropic
- `gemini-2.5-pro` — Google Vertex AI
- `gemini-2.5-flash` — Google Vertex AI

Same MCP server, same tool surface, two vendors — the paper's "USB‑C for AI" claim demonstrated literally.

---

## Tool surface

| Tool | Category (§3.2.2) | Destructive | Calls |
|---|---|---|---|
| `list_posts`       | Content | — | `GET /api/v1/posts` |
| `get_post`         | Content | — | `GET /api/v1/posts/:id` |
| `create_post`      | Content | — | `POST /api/v1/posts` |
| `update_post`      | Content | **HITL** | `PATCH /api/v1/posts/:id` |
| `delete_post`      | Content | **HITL** | `DELETE /api/v1/posts/:id` |
| `upload_media`     | Content | — | `POST /api/v1/media` |
| `get_error_logs`   | Resource | — | `GET /api/v1/logs/error` |

Plus one MCP **resource** — `cms://logs/error` — exposing the same error log as a subscribable URI (the concrete artifact backing §3.2.2 "Resource URIs").

---

## Repository layout

```
finalprject6/
├── apps/
│   ├── cms/            Next.js + Prisma SQLite mini-CMS (port 3001)
│   ├── mcp-server/     MCP server over Streamable HTTP (port 3002)
│   └── chat-host/      Next.js chat UI + AI SDK tool bridge (port 3000)
├── packages/shared/    Types shared across the three apps
├── docs/
│   ├── ARCHITECTURE.md       How the three processes talk
│   ├── DEMO_SCRIPT.md        Exact prompts for the defense
│   └── MAPPING_TO_THESIS.md  Paper section → file in this repo
└── .env.example
```

---

## Defense crib sheet

- **"Where is the Host / Client / Server?"** → three terminals, three ports.
- **"How does the AI find the tools?"** → `apps/chat-host/app/api/chat/route.ts` calls `listMcpTools()` which does a JSON‑RPC `tools/list` against `http://localhost:3002/mcp`.
- **"What stops the AI from deleting everything?"** → `DESTRUCTIVE_TOOLS` in `packages/shared/src/index.ts`. Every matching call goes through `hitl-store.createApproval` and blocks on a human `approve`/`deny` from the UI.
- **"How is the CMS protected?"** → every `/api/v1/*` call verifies a fresh HS256 JWT minted by `apps/mcp-server/src/jwt.ts`. The `sub` claim is recorded as `createdBy` on every post.
- **"Does it work with more than one model?"** → flip the model picker; same MCP server answers both.

---

## Troubleshooting

- **Vertex auth fails** — make sure exactly one of `GOOGLE_APPLICATION_CREDENTIALS`, `GOOGLE_VERTEX_API_KEY`, or ADC (`gcloud auth application-default login`) is set.
- **Port in use** — override `CHAT_HOST_PORT` / `CMS_PORT` / `MCP_SERVER_PORT` in `.env`.
- **Tool list is empty** — check that mcp-server is reachable: `curl http://localhost:3002/mcp` should respond.
- **Approval modal never appears** — confirm the SSE stream is connected: DevTools → Network → `/api/trace` should stay pending (good).
- **Reset the database** — `pnpm db:reset` drops and re-seeds.

---

## Acknowledgements

Thesis authors: Ahmed Mohammad · Ahmed Dindar · Abdulmalik Kazm · Solin Youns. Supervisor: Dr. Mustafa Zuhaer. Knowledge University, Erbil.
