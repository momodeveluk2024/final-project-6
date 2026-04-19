import { listPending } from '@/lib/hitl-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json({ pending: listPending() });
}
