import { writeFile, readFile, unlink, mkdir } from 'fs/promises';
import path from 'path';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'cupdoc-files';

export const isCloudStorageEnabled = () => Boolean(SUPABASE_URL && SUPABASE_KEY);

export async function storeFileBuffer(storageKey, buffer, mimeType) {
  if (isCloudStorageEnabled()) {
    const res = await fetch(
      `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${encodeURIComponent(storageKey)}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${SUPABASE_KEY}`,
          apikey: SUPABASE_KEY,
          'Content-Type': mimeType || 'application/octet-stream',
          'x-upsert': 'true',
        },
        body: buffer,
      }
    );
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Supabase Storage upload failed: ${errText}`);
    }
    return `supabase://${BUCKET}/${storageKey}`;
  }

  const uploadDir = path.join(process.cwd(), 'uploads');
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, storageKey), buffer);
  return `local://${storageKey}`;
}

export async function retrieveFileBuffer(storageKey) {
  if (storageKey.startsWith('supabase://')) {
    const cleanKey = storageKey.replace(`supabase://${BUCKET}/`, '');
    const res = await fetch(
      `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${encodeURIComponent(cleanKey)}`,
      {
        headers: {
          Authorization: `Bearer ${SUPABASE_KEY}`,
          apikey: SUPABASE_KEY,
        },
      }
    );
    if (!res.ok) throw new Error('Failed to fetch file from Supabase Storage.');
    const arrayBuf = await res.arrayBuffer();
    return Buffer.from(arrayBuf);
  }

  const cleanLocal = storageKey.replace(/^local:\/\//, '').replace(/^uploads\//, '');
  return readFile(path.join(process.cwd(), 'uploads', cleanLocal));
}

export async function removeStoredFile(storageKey) {
  try {
    if (storageKey.startsWith('supabase://')) {
      const cleanKey = storageKey.replace(`supabase://${BUCKET}/`, '');
      await fetch(
        `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${encodeURIComponent(cleanKey)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${SUPABASE_KEY}`,
            apikey: SUPABASE_KEY,
          },
        }
      );
      return;
    }
    const cleanLocal = storageKey.replace(/^local:\/\//, '').replace(/^uploads\//, '');
    await unlink(path.join(process.cwd(), 'uploads', cleanLocal));
  } catch {
    // Ignore missing physical file if already cleaned up
  }
}

export function extractSearchableText(buffer, fileName, mimeType) {
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  if (['txt', 'csv', 'json', 'md', 'xml', 'log', 'html'].includes(ext) || mimeType?.startsWith('text/')) {
    return buffer.toString('utf8').slice(0, 15000);
  }
  if (ext === 'pdf') {
    // Extract readable ASCII text segments from PDF streams for RAG search
    const raw = buffer.toString('latin1');
    const matches = raw.match(/\(([^()\\]{3,120})\)/g) || [];
    return matches
      .map((m) => m.slice(1, -1))
      .join(' ')
      .replace(/\s+/g, ' ')
      .slice(0, 15000);
  }
  return '';
}