import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentSession } from '@/lib/auth';
import { retrieveFileBuffer } from '@/lib/storage';

export const runtime = 'nodejs';

export async function GET(req, { params }) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const doc = await prisma.document.findUnique({
      where: { id },
      include: { folder: true },
    });

    if (!doc || !doc.folder.allowedRoles.includes(session.role)) {
      return NextResponse.json({ error: 'Document not found or access denied' }, { status: 404 });
    }

    const buffer = await retrieveFileBuffer(doc.storageKey);
    const { searchParams } = new URL(req.url);
    const isInline = searchParams.get('inline') === '1';

    if (!isInline) {
      await prisma.auditLog.create({
        data: {
          action: 'DOWNLOAD',
          details: `Downloaded ${doc.fileName} (${doc.docCode})`,
          userId: session.id,
          documentId: doc.id,
        },
      });
    }

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': doc.mimeType || 'application/octet-stream',
        'Content-Disposition': `${isInline ? 'inline' : 'attachment'}; filename="${encodeURIComponent(doc.fileName)}"`,
        'Content-Length': String(buffer.length),
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'File retrieval failed' },
      { status: 500 }
    );
  }
}