import { resolveApproval } from '@/lib/hitl-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { decision?: string };
  const decision = body.decision;

  if (decision !== 'approve' && decision !== 'deny') {
    return Response.json({ error: 'decision must be "approve" or "deny"' }, { status: 400 });
  }

  const ok = resolveApproval(id, decision);
  if (!ok) {
    return Response.json({ error: 'approval not found (already resolved or expired)' }, { status: 404 });
  }

  return Response.json({ ok: true, id, decision });
}
