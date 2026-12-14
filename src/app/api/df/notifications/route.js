import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser } from '@/lib/docflow/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Small, cheap poll: unread notifications newer than ?since= (ISO time).
export async function GET(req) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const since = new Date(new URL(req.url).searchParams.get('since') || 0);
  const fresh = await prisma.notification.findMany({
    where: { recipientId: user.id, read: false, createdAt: { gt: Number.isNaN(since.getTime()) ? new Date(0) : since } },
    select: { id: true, type: true, title: true, message: true, documentId: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: 5,
  });
  return NextResponse.json({ now: new Date().toISOString(), fresh }, { headers: { 'Cache-Control': 'no-store' } });
}
