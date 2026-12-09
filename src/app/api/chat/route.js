import { google } from '@ai-sdk/google';
import { streamText, tool } from 'ai';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getCurrentSession } from '@/lib/auth';

export const maxDuration = 30;

export async function POST(req) {
  const session = await getCurrentSession();
  if (!session) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const { messages } = await req.json();

  const result = streamText({
    model: google('gemini-3.5-flash-lite'),
    system: `You are CupDoc AI, a role-aware Document Locator & Content Q&A Assistant.
Current user: ${session.name} (Role: ${session.role}).
Always call findDocuments or checkPendingTasks before answering. Quote matching excerpts from extractedText when the user asks what is inside a document.`,
    messages,
    tools: {
      findDocuments: tool({
        description: 'Search accessible documents by filename, code, or text inside the file.',
        parameters: z.object({
          query: z.string().optional(),
        }),
        execute: async ({ query }) => {
          const docs = await prisma.document.findMany({
            where: {
              deletedAt: null,
              folder: { allowedRoles: { has: session.role } },
              ...(query
                ? {
                    OR: [
                      { fileName: { contains: query, mode: 'insensitive' } },
                      { docCode: { contains: query, mode: 'insensitive' } },
                      { extractedText: { contains: query, mode: 'insensitive' } },
                    ],
                  }
                : {}),
            },
            include: { folder: true },
            take: 10,
            orderBy: { uploadedAt: 'desc' },
          });

          return docs.map((d) => ({
            docCode: d.docCode,
            fileName: d.fileName,
            folderPath: `/${d.folder.name}/${d.fileName}`,
            uploadedAt: d.uploadedAt.toISOString().split('T')[0],
            excerpt: d.extractedText ? d.extractedText.slice(0, 600) : 'No plain text extracted.',
          }));
        },
      }),
    },
  });

  return result.toDataStreamResponse();
}