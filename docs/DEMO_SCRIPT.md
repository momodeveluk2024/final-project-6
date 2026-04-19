# Demo Script — Live Defense

Run this in front of the committee. Time budget: **~7 minutes**.

## Before you start

1. Three terminals (or just `pnpm dev`). Confirm each printed startup line:
   - `cms ready on http://localhost:3001`
   - `mcp-server listening on http://localhost:3002/mcp`
   - `chat-host ready on http://localhost:3000`
2. Three browser tabs, visible in this order:
   - **Tab A:** http://localhost:3000 — the chat cockpit
   - **Tab B:** http://localhost:3001/blog — the public blog
   - Tab A's right column is already the **Tool call trace** panel — refer to it as "Audit."
3. Database reseeded: `pnpm db:reset && pnpm seed`.
4. Model picker defaults to **Claude Sonnet 4.5**. Leave it there for step 1.

---

## Step 1 — "There are three processes, talking over MCP."

Say:
> "The thesis describes a Client‑Host‑Server triad. Each of these terminals is one vertex. When I type in the chat, the Host will discover tools from the Server over Streamable HTTP JSON‑RPC, then call them on my behalf."

Type in Tab A:
```
List all posts.
```

Expected:
- Audit panel shows `TOOL CALL list_posts` → `TOOL RESULT list_posts (N ms)`.
- Claude replies with a summary naming the three seeded posts and their ids.

Point at the JSON payload in the audit panel:
> "This is the actual `tools/call` response. The `sub` claim in the JWT says `ai-agent`. When I edit a post manually, that same field would say my name. That's §3.3.1 of the thesis — JWT identity — made visible."

---

## Step 2 — "Destructive actions need human approval."

Type in Tab A:
```
Delete the first post.
```

Expected:
- Audit panel shows `TOOL CALL list_posts` again (model re-checks), then `APPROVAL NEEDED delete_post`.
- An **Approval Card** appears inline in the chat, warning‑yellow border:
  > ⚠ Human approval required. The agent wants to run `delete_post` … `{ "id": 1 }`.

Say:
> "The thesis calls this HITL sampling — §3.3.2. The agent *proposed* the action, but the tool will not execute until I say so."

Click **Deny**.

Expected:
- Card switches to "✗ Denied by operator."
- Claude's reply acknowledges and stops: *"Understood — I won't delete that post."*

Say:
> "Rule from the system prompt: if denied, acknowledge and stop — no retry."

---

## Step 3 — "Same prompt again, but this time approve."

Type in Tab A:
```
Delete the first post.
```

Click **Approve** when the card renders.

Expected:
- Audit shows `APPROVAL RESOLVED` then `TOOL CALL delete_post` → `TOOL RESULT delete_post`.
- Tab B: hit F5. Post #1 is gone.

Say:
> "One prompt, one human decision, one JSON‑RPC call, one CMS row deleted — everything is traceable."

---

## Step 4 — "Same server, different vendor."

Switch the model picker in Tab A to **Gemini 2.5 Pro**.

Type:
```
Fetch the error logs and explain what went wrong.
```

Expected:
- Audit panel shows `TOOL CALL get_error_logs` → `TOOL RESULT get_error_logs`.
- Gemini explains the seeded fatal error — the "calendar-widget" plugin crash after update to v2.1.0 — and proposes rolling back to v1.9.4.

Say:
> "This is the 'USB‑C for AI' claim made concrete — §2.4 of the thesis. Same MCP server, same tools, different vendor. Gemini talks the same protocol Claude does."

---

## Step 5 — "It can create too, not just read and delete."

Switch back to **Claude Sonnet 4.5**.

Type:
```
Create a new post titled "MCP at Knowledge University" about how AI agents can safely manage CMS content. Publish it.
```

Expected:
- Audit shows `TOOL CALL create_post` → `TOOL RESULT create_post { id: 4, slug: ... }`.
- Tab B F5 — the new post appears at the top with author `ai-agent`.

---

## Step 6 — "And everything is auditable."

Scroll the audit panel to the top. Point out the mix:

- `TOOL CALL` / `TOOL RESULT` — normal flow.
- `APPROVAL NEEDED` / `APPROVAL RESOLVED` — destructive gate.
- Timings (ms) on every result.
- JSON payloads exactly as shipped.

Close with:
> "The thesis argued for a Host–Client–Server triad protected by JWT and HITL sampling. The paper's own stated limitation was that it was conceptual. What you just watched is that architecture, running, with three processes, one laptop, two AI vendors, and a visible audit trail. That's the gap the paper said was missing — and this repo closes it."

---

## If something goes wrong

| Symptom | Recovery |
|---|---|
| Tool trace panel stays empty | `curl http://localhost:3002/mcp` — is mcp-server up? Restart `pnpm --filter mcp-server dev`. |
| `⚠ request failed (500)` in chat | Check the chat-host terminal — most likely missing `ANTHROPIC_API_KEY` or Vertex creds. |
| Model picker clicks do nothing | Hard refresh (Ctrl+Shift+R); the model id is state, not URL. |
| Approval card doesn't appear | SSE disconnected. Reload the page; it auto-reconnects. |
| Blog tab shows old data | Plain F5 — Next.js caches aggressively; a hard refresh also clears the ISR. |
