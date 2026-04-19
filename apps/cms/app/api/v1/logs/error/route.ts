import { prisma } from '@/lib/db';
import { unauthorized, verifyRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await verifyRequest(req);
  if (!auth.ok) return unauthorized(auth.error, auth.status);

  const { searchParams } = new URL(req.url);
  const take = Math.min(Number(searchParams.get('limit') ?? 50), 200);
  const entries = await prisma.errorLog.findMany({
    take,
    orderBy: { createdAt: 'desc' },
  });

  return Response.json({ entries });
}
