import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUser, accessFor, loadPermissions, serializeDoc } from '@/lib/docflow/server';

export const runtime = 'nodejs';

// Streams an uploaded version's bytes (stored in Postgres for the demo).
export async function GET(req, { params }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { versionId } = await params;
  const version = await prisma.documentVersion.findUnique({
    where: { id: versionId },
    include: { document: true },
  });
  if (!version?.data) return NextResponse.json({ error: 'No file stored for this version.' }, { status: 404 });

  const perms = await loadPermissions();
  if (accessFor(user, serializeDoc(version.document), perms) === 'NONE') {
    return NextResponse.json({ error: 'Access restricted.' }, { status: 403 });
  }

  const download = new URL(req.url).searchParams.get('download') === '1';
  const name = encodeURIComponent(version.fileName || 'document');
  return new NextResponse(Buffer.from(version.data), {
    headers: {
      'Content-Type': version.mimeType || 'application/octet-stream',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${name}"`,
      'Cache-Control': 'private, max-age=300',
    },
  });
}
