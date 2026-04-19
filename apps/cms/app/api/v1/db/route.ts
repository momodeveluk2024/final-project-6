import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireRole, unauthorized, verifyRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * Raw DB access for the MCP agent.
 *
 *   POST /api/v1/db  { mode: "query" | "execute", sql, params? }
 *
 * - "query"   → $queryRawUnsafe  → returns rows (SELECT, PRAGMA, …)
 * - "execute" → $executeRawUnsafe → returns rowcount (INSERT/UPDATE/DELETE/ALTER, …)
 *
 * The MCP server exposes this as `db_query` (read) and `db_execute` (write).
 * `db_execute` is registered as destructive, so chat-host funnels it through
 * the HITL approval gate before the call reaches here.
 */

const body = z.object({
  mode: z.enum(['query', 'execute']),
  sql: z.string().min(1).max(8000),
  params: z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
});

export async function POST(req: Request) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  if (!requireRole(auth.claims, 'editor')) {
    return unauthorized('editor role required', 403);
  }

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return new Response(
      JSON.stringify({ error: 'invalid body', details: parsed.error.flatten() }),
      { status: 400, headers: { 'content-type': 'application/json' } },
    );
  }

  const { mode, sql, params = [] } = parsed.data;

  try {
    if (mode === 'query') {
      const rows = await prisma.$queryRawUnsafe<unknown[]>(sql, ...params);
      return Response.json({ mode, rowCount: Array.isArray(rows) ? rows.length : 0, rows });
    }
    const affected = await prisma.$executeRawUnsafe(sql, ...params);
    return Response.json({ mode, affected });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ error: message, sql }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    });
  }
}
