import { NextResponse } from 'next/server';
import path from 'path';
import crypto from 'crypto';
import { getCurrentSession } from '@/lib/auth';
import { storeFileBuffer } from '@/lib/storage';

export const runtime = 'nodejs';

const MAX_UPLOAD_BYTES = 500 * 1024 * 1024; // 500 MB

const detectCategory = (fileName) => {
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf') return 'PDF';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'EXCEL';
  if (['ppt', 'pptx'].includes(ext)) return 'PPT';
  if (['doc', 'docx', 'txt', 'rtf', 'md'].includes(ext)) return 'WORD';
  if (['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif'].includes(ext)) return 'IMAGE';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'ARCHIVE';
  return 'OTHER';
};

export async function POST(req) {
  try {
    const session = await getCurrentSession();
    if (!session || session.role === 'VIEWER') {
      return NextResponse.json({ error: 'Unauthorized upload attempt.' }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get('file');

    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'No file selected.' }, { status: 400 });
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'File exceeds 500 MB limit.' }, { status: 413 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (buffer.length > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'File exceeds 500 MB limit.' }, { status: 413 });
    }

    const safeOriginalName = path.basename(file.name);
    const objectKey = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeOriginalName}`;
    const storageKey = await storeFileBuffer(objectKey, buffer, file.type);
    const checksum = crypto.createHash('sha256').update(buffer).digest('hex');

    return NextResponse.json({
      fileName: safeOriginalName,
      mimeType: file.type || 'application/octet-stream',
      category: detectCategory(safeOriginalName),
      sizeBytes: buffer.length,
      storageKey,
      checksum,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Upload failed' },
      { status: 500 }
    );
  }
}