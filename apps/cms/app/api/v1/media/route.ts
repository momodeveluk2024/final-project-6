import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireRole, unauthorized, verifyRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// The demo accepts a base64 data-URL payload or a plain URL reference.
// No actual disk persistence — the point is to prove the tool-call flow,
// not to reimplement WordPress' media library.
const uploadSchema = z.object({
  filename: z.string().min(1).max(200),
  mimeType: z.string().min(1).max(100),
  size: z.number().int().nonnegative().max(10 * 1024 * 1024), // 10 MB ceiling
  url: z.string().url().or(z.string().startsWith('data:')),
});

export async function POST(req: Request) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);
  if (!requireRole(auth.claims, 'editor')) {
    return unauthorized('editor role required', 403);
  }

  const body = await req.json().catch(() => null);
  const parsed = uploadSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(JSON.stringify({ error: 'invalid body', details: parsed.error.flatten() }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    });
  }

  const media = await prisma.media.create({
    data: {
      ...parsed.data,
      uploadedBy: auth.claims.sub,
    },
  });

  return Response.json({ media }, { status: 201 });
}
