import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyRequest, unauthorized } from '@/lib/auth';

export async function GET(request: Request) {
  const auth = await verifyRequest(request);
  if (!auth.ok) return unauthorized(auth.error, auth.status);

  const settings = await prisma.siteSettings.findMany();
  return NextResponse.json({ settings });
}

export async function POST(request: Request) {
  const auth = await verifyRequest(request);
  if (!auth.ok) return unauthorized(auth.error, auth.status);

  try {
    const { key, value } = await request.json();
    if (!key || typeof value !== 'string') {
      return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
    }

    const setting = await prisma.siteSettings.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });

    return NextResponse.json({ setting });
  } catch (e) {
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
