'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getCurrentSession } from '@/lib/auth';
import { removeStoredFile } from '@/lib/storage';
import { revalidatePath } from 'next/cache';
import {
  DEPARTMENT_NAMES,
  DISAPPROVAL_CATEGORIES,
  MIN_DISAPPROVAL_COMMENT,
  departmentSlug,
} from '@/lib/departments';

const FileCategoryEnum = z.enum(['PDF', 'EXCEL', 'PPT', 'WORD', 'IMAGE', 'ARCHIVE', 'OTHER']);
const DocStatusEnum = z.enum(['DRAFT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'ARCHIVED']);

const DocumentFilterSchema = z.object({
  search: z.string().optional(),
  folderId: z.string().optional(),
  categories: z.array(FileCategoryEnum).optional(),
  statuses: z.array(DocStatusEnum).optional(),
  createdFrom: z.string().optional(),
  createdTo: z.string().optional(),
  uploadedFrom: z.string().optional(),
  uploadedTo: z.string().optional(),
  includeDeleted: z.boolean().default(false),
  sortBy: z.enum(['uploadedAt', 'documentDate', 'sizeBytes', 'title']).default('uploadedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

const ReviewSchema = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('APPROVED'), comment: z.string().max(2000).optional() }),
  z.object({
    decision: z.literal('REJECTED'),
    category: z.enum(DISAPPROVAL_CATEGORIES, {
      errorMap: () => ({ message: 'Select a disapproval circumstance category.' }),
    }),
    comment: z
      .string()
      .trim()
      .min(MIN_DISAPPROVAL_COMMENT, {
        message: `Disapproval feedback must be at least ${MIN_DISAPPROVAL_COMMENT} characters so the uploader knows what to fix.`,
      })
      .max(2000),
  }),
]);

/** Resolve which department vault a document belongs to. */
function resolveDepartment(doc, folder) {
  if (doc.department && DEPARTMENT_NAMES.includes(doc.department)) return doc.department;
  const deptTag = (doc.tags || []).find((t) => t.startsWith('dept:'));
  if (deptTag) {
    const name = deptTag.replace('dept:', '');
    if (DEPARTMENT_NAMES.includes(name)) return name;
  }
  if (folder?.name && DEPARTMENT_NAMES.includes(folder.name)) return folder.name;
  if (doc.uploadedBy?.department && DEPARTMENT_NAMES.includes(doc.uploadedBy.department)) {
    return doc.uploadedBy.department;
  }
  return null;
}

/** A HOD is an ADMIN whose department is one of the 10 vaults. */
function hodDepartmentOf(session) {
  return session?.role === 'ADMIN' && DEPARTMENT_NAMES.includes(session.department)
    ? session.department
    : null;
}

async function ensureDepartmentFolder(department) {
  const slug = departmentSlug(department);
  const existing = await prisma.folder.findFirst({ where: { OR: [{ slug }, { name: department }] } });
  if (existing) return existing;
  return prisma.folder.create({
    data: {
      name: department,
      slug,
      allowedTypes: ['PDF', 'EXCEL', 'PPT', 'WORD', 'IMAGE', 'ARCHIVE', 'OTHER'],
      allowedRoles: ['ADMIN', 'EMPLOYEE', 'VIEWER'],
    },
  });
}

export async function getFilteredDocuments(rawFilters) {
  const session = await getCurrentSession();
  if (!session) throw new Error('Unauthorized: Please sign in.');

  const filters = DocumentFilterSchema.parse(rawFilters);

  return prisma.document.findMany({
    where: {
      deletedAt: filters.includeDeleted && session.role === 'ADMIN' ? { not: null } : null,
      folder: { allowedRoles: { has: session.role } },
      ...(filters.folderId && filters.folderId !== 'ALL' ? { folderId: filters.folderId } : {}),
      ...(filters.categories?.length ? { category: { in: filters.categories } } : {}),
      ...(filters.statuses?.length ? { status: { in: filters.statuses } } : {}),
      ...(filters.search
        ? {
            OR: [
              { title: { contains: filters.search, mode: 'insensitive' } },
              { docCode: { contains: filters.search, mode: 'insensitive' } },
              { fileName: { contains: filters.search, mode: 'insensitive' } },
              { tags: { has: filters.search.toLowerCase() } },
            ],
          }
        : {}),
      ...(filters.createdFrom || filters.createdTo
        ? {
            documentDate: {
              ...(filters.createdFrom ? { gte: new Date(filters.createdFrom) } : {}),
              ...(filters.createdTo ? { lte: new Date(`${filters.createdTo}T23:59:59.999Z`) } : {}),
            },
          }
        : {}),
      ...(filters.uploadedFrom || filters.uploadedTo
        ? {
            uploadedAt: {
              ...(filters.uploadedFrom ? { gte: new Date(filters.uploadedFrom) } : {}),
              ...(filters.uploadedTo ? { lte: new Date(`${filters.uploadedTo}T23:59:59.999Z`) } : {}),
            },
          }
        : {}),
    },
    include: {
      folder: { include: { parent: true } },
      uploadedBy: { select: { name: true, department: true } },
      linkedTask: true,
    },
    orderBy: { [filters.sortBy]: filters.sortOrder },
  });
}

/**
 * Anyone with upload rights may submit to ANY of the 10 department vaults.
 * Every submission starts PENDING_REVIEW — there is no auto-approval, ever.
 */
export async function registerUploadedDocument(payload) {
  try {
    return await registerUploadedDocumentUnsafe(payload);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not register upload.' };
  }
}

async function registerUploadedDocumentUnsafe(payload) {
  const session = await getCurrentSession();
  if (!session || session.role === 'VIEWER') {
    throw new Error('Unauthorized: Read-only users cannot upload documents.');
  }

  const targetDepartment = payload.targetDepartment;
  if (!DEPARTMENT_NAMES.includes(targetDepartment)) {
    throw new Error('Select which department vault this document should be submitted to.');
  }

  const folder = await ensureDepartmentFolder(targetDepartment);

  const today = new Date();
  const docCode = `CUP-${today.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const cleanTags = Array.from(
    new Set([...(payload.tags || []).filter((t) => !t.startsWith('dept:')), `dept:${targetDepartment}`])
  );

  const doc = await prisma.document.create({
    data: {
      docCode,
      title: payload.fileName,
      fileName: payload.fileName,
      mimeType: payload.mimeType || 'application/octet-stream',
      category: payload.category || 'OTHER',
      sizeBytes: BigInt(payload.sizeBytes || 0),
      storageKey: payload.storageKey,
      checksum: payload.checksum,
      version: '1.0',
      status: 'PENDING_REVIEW',
      department: targetDepartment,
      tags: cleanTags,
      documentDate: today,
      uploadedAt: today,
      folderId: folder.id,
      uploadedById: session.id,
    },
  });

  if (payload.taskId) {
    await prisma.docTask.updateMany({
      where: { id: payload.taskId },
      data: { status: 'IN_REVIEW', documentId: doc.id },
    });
  }

  await prisma.auditLog.create({
    data: {
      action: 'UPLOAD',
      details: `Submitted ${payload.fileName} (${docCode}) to [${targetDepartment}] — awaiting ${targetDepartment} HOD review`,
      userId: session.id,
      documentId: doc.id,
    },
  });

  revalidatePath('/');
  return { ok: true, id: doc.id, docCode: doc.docCode, status: 'PENDING_REVIEW', department: targetDepartment };
}

/**
 * Department-scoped HOD decision.
 *  - Only the HOD of the document's own vault may decide (no cross-department review).
 *  - Disapproval requires a circumstance category AND a written comment.
 *  - The uploader is notified of every decision.
 * Returns { ok: false, error } instead of throwing so the message survives
 * production builds (Next.js redacts thrown server-action errors).
 */
export async function reviewDocument(documentId, input) {
  try {
    return await reviewDocumentUnsafe(documentId, input);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Review failed.' };
  }
}

async function reviewDocumentUnsafe(documentId, input) {
  const session = await getCurrentSession();
  const hodDepartment = hodDepartmentOf(session);
  if (!hodDepartment) {
    throw new Error('Only a department HOD can approve or disapprove documents.');
  }

  const parsed = ReviewSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Invalid review decision.');
  }
  const review = parsed.data;

  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    include: { folder: true, uploadedBy: { select: { id: true, name: true, department: true } } },
  });
  if (!doc || doc.deletedAt) throw new Error('Document not found.');

  const docDepartment = resolveDepartment(doc, doc.folder);
  if (docDepartment !== hodDepartment) {
    throw new Error(
      `This document is in the "${docDepartment || 'Unassigned'}" vault. Only that department's HOD can review it.`
    );
  }
  if (doc.status !== 'PENDING_REVIEW') {
    throw new Error(`This document has already been ${doc.status === 'APPROVED' ? 'approved' : 'disapproved'}.`);
  }

  const isReject = review.decision === 'REJECTED';
  const comment = review.comment?.trim() || null;
  const category = isReject ? review.category : null;

  await prisma.$transaction([
    prisma.document.update({
      where: { id: documentId },
      data: {
        status: review.decision,
        department: docDepartment,
        reviewCategory: category,
        reviewComment: comment,
        reviewedAt: new Date(),
        reviewedById: session.id,
      },
    }),
    prisma.docTask.updateMany({
      where: { documentId },
      data: isReject ? { status: 'REQUIRED', documentId: null } : { status: 'COMPLETED', completedAt: new Date() },
    }),
    prisma.notification.create({
      data: {
        type: isReject ? 'DOC_REJECTED' : 'DOC_APPROVED',
        title: isReject
          ? `Disapproved: ${doc.fileName}`
          : `Approved: ${doc.fileName}`,
        message: isReject
          ? `${session.name} (${docDepartment} HOD) disapproved ${doc.docCode}. Please review the feedback and resubmit.`
          : `${session.name} (${docDepartment} HOD) approved ${doc.docCode}.`,
        category,
        comment,
        recipientId: doc.uploadedById,
        actorId: session.id,
        documentId,
      },
    }),
    prisma.auditLog.create({
      data: {
        action: isReject ? 'HOD_DISAPPROVED' : 'HOD_APPROVED',
        details: `[${docDepartment} HOD: ${session.name}] ${isReject ? 'Disapproved' : 'Approved'} ${doc.fileName} (${doc.docCode})${
          category ? ` — ${category}` : ''
        }${comment ? `: ${comment}` : ''}`,
        documentId,
        userId: session.id,
      },
    }),
  ]);

  revalidatePath('/');
  return { ok: true, status: review.decision };
}

export async function markNotificationsRead(ids = null) {
  const session = await getCurrentSession();
  if (!session) throw new Error('Unauthorized');
  await prisma.notification.updateMany({
    where: { recipientId: session.id, read: false, ...(ids?.length ? { id: { in: ids } } : {}) },
    data: { read: true },
  });
  revalidatePath('/');
  return { ok: true };
}

export async function deleteDocument(documentId, permanent = false) {
  const session = await getCurrentSession();
  if (!session || session.role === 'VIEWER') {
    throw new Error('Forbidden: Read-only viewers cannot delete documents.');
  }

  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc) return { ok: true };

  if (permanent) {
    if (session.role !== 'ADMIN') {
      throw new Error('Forbidden: Only HODs can permanently purge documents.');
    }

    await removeStoredFile(doc.storageKey);
    await prisma.docTask.updateMany({ where: { documentId }, data: { documentId: null, status: 'REQUIRED' } });
    await prisma.auditLog.updateMany({ where: { documentId }, data: { documentId: null } });
    await prisma.auditLog.create({
      data: {
        action: 'PERMANENT_DELETE',
        details: `Permanently purged ${doc.fileName} (${doc.docCode}) from Recently Deleted`,
        userId: session.id,
      },
    });
    await prisma.document.deleteMany({ where: { id: documentId } });
  } else {
    await prisma.document.updateMany({ where: { id: documentId }, data: { deletedAt: new Date() } });
    await prisma.auditLog.create({
      data: {
        action: 'MOVED_TO_DUSTBIN',
        details: `Moved ${doc.fileName} (${doc.docCode}) to Recently Deleted`,
        documentId,
        userId: session.id,
      },
    });
  }

  revalidatePath('/');
  return { ok: true };
}

export async function restoreDocument(documentId) {
  const session = await getCurrentSession();
  if (!session || session.role !== 'ADMIN') {
    throw new Error('Forbidden: Only HODs can restore documents from Recently Deleted.');
  }

  await prisma.document.updateMany({ where: { id: documentId }, data: { deletedAt: null } });
  await prisma.auditLog.create({
    data: {
      action: 'RESTORED',
      details: 'Restored document from Recently Deleted',
      documentId,
      userId: session.id,
    },
  });
  revalidatePath('/');
  return { ok: true };
}

export async function getInitialWorkspaceData() {
  const session = await getCurrentSession();
  if (!session) {
    return { session: null, folders: [], documents: [], tasks: [], auditLogs: [], notifications: [] };
  }

  const [folders, documents, tasks, auditLogs, notifications] = await Promise.all([
    prisma.folder.findMany({
      where: { allowedRoles: { has: session.role } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.document.findMany({
      where: { folder: { allowedRoles: { has: session.role } } },
      include: {
        folder: true,
        uploadedBy: { select: { id: true, name: true, department: true } },
        reviewedBy: { select: { name: true } },
        linkedTask: true,
      },
      orderBy: { uploadedAt: 'desc' },
    }),
    prisma.docTask.findMany({
      where: { folder: { allowedRoles: { has: session.role } } },
      include: { assignee: { select: { name: true } }, document: { select: { docCode: true } } },
      orderBy: { dueDate: 'asc' },
    }),
    session.role === 'ADMIN'
      ? prisma.auditLog.findMany({
          include: { user: { select: { name: true, department: true } } },
          orderBy: { createdAt: 'desc' },
          take: 100,
        })
      : Promise.resolve([]),
    prisma.notification.findMany({
      where: { recipientId: session.id },
      include: { actor: { select: { name: true } }, document: { select: { id: true, docCode: true } } },
      orderBy: { createdAt: 'desc' },
      take: 40,
    }),
  ]);

  return {
    session: { ...session, hodDepartment: hodDepartmentOf(session) },
    folders,
    documents: documents.map((d) => ({
      id: d.id,
      docCode: d.docCode,
      title: d.title,
      fileName: d.fileName,
      mimeType: d.mimeType,
      category: d.category,
      sizeBytes: Number(d.sizeBytes),
      version: d.version,
      status: d.status,
      department: resolveDepartment(d, d.folder),
      documentDate: d.documentDate.toISOString().split('T')[0],
      uploadedAt: d.uploadedAt.toISOString().split('T')[0],
      uploadedAtFull: d.uploadedAt.toISOString(),
      folderId: d.folderId,
      folderName: d.folder?.name || null,
      uploadedBy: d.uploadedBy.name,
      uploadedById: d.uploadedById,
      reviewedBy: d.reviewedBy?.name || null,
      reviewedAt: d.reviewedAt ? d.reviewedAt.toISOString() : null,
      reviewCategory: d.reviewCategory,
      reviewComment: d.reviewComment,
      tags: d.tags,
      deletedAt: d.deletedAt ? d.deletedAt.toISOString().split('T')[0] : null,
      linkedTaskCode: d.linkedTask?.taskCode,
    })),
    tasks: tasks.map((t) => ({
      id: t.id,
      taskCode: t.taskCode,
      title: t.title,
      requiredCategory: t.requiredCategory,
      folderId: t.folderId,
      dueDate: t.dueDate.toISOString().split('T')[0],
      status: t.status,
      assignee: t.assignee.name,
      mandatory: t.isMandatory,
      fulfilledDocCode: t.document?.docCode,
    })),
    auditLogs: auditLogs.map((log) => ({
      id: log.id,
      action: log.action,
      details: log.details,
      actor: log.user ? `${log.user.name} (${log.user.department})` : 'System',
      timestamp: log.createdAt.toISOString().replace('T', ' ').slice(0, 19),
    })),
    notifications: notifications.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      message: n.message,
      category: n.category,
      comment: n.comment,
      read: n.read,
      actor: n.actor?.name || null,
      documentId: n.document?.id || null,
      docCode: n.document?.docCode || null,
      createdAt: n.createdAt.toISOString(),
    })),
  };
}
