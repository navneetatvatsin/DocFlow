// Server-side data access for DocFlow pages. Never import from client components.
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentSession } from '@/lib/auth';
import { DEPARTMENT_NAMES, IN_FLIGHT, TRASH_DAYS, canManageTrash } from './constants';
import { isOverdue } from './workflow';

// cache(): the layout and the page share one lookup per request instead of repeating it.
export const getUser = cache(async function getUser() {
  const session = await getCurrentSession();
  if (!session?.id) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, name: true, email: true, role: true, department: true, title: true, active: true },
  });
  if (!user || !user.active || !['ADMIN', 'HOD', 'MEMBER'].includes(user.role)) return null;
  return user;
});

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect('/login');
  return user;
}

export const loadPermissions = cache(async () => {
  const rows = await prisma.deptPermission.findMany();
  const map = {};
  for (const r of rows) map[`${r.viewerDept}→${r.ownerDept}`] = r.level;
  return map;
});

/** 'EDIT' | 'VIEW' | 'NONE' for a user against a (serialized) document. */
export function accessFor(user, doc, perms) {
  if (user.role === 'ADMIN') return 'EDIT';
  if (doc.department === user.department) return 'EDIT';
  if ((doc.route || []).some((s) => s.department === user.department)) return 'VIEW';
  // Departments it was sent to before (e.g. a HOD who rejected it) and people a HOD shared it with.
  if ((doc.meta?.involved || []).includes(user.department)) return 'VIEW';
  if ((doc.meta?.sharedUsers || []).includes(user.id)) return 'VIEW';
  // Everyone can view every file; the matrix only decides who else may edit.
  return perms[`${user.department}→${doc.department}`] === 'EDIT' ? 'EDIT' : 'VIEW';
}

const iso = (d) => (d ? new Date(d).toISOString() : null);

export function serializeDoc(d) {
  return {
    id: d.id,
    docCode: d.docCode,
    title: d.title,
    description: d.description,
    fileName: d.fileName,
    sizeBytes: Number(d.sizeBytes),
    version: d.version,
    status: d.status,
    docType: d.docType,
    department: d.department,
    projectId: d.projectId,
    projectCode: d.project?.code || null,
    projectName: d.project?.name || null,
    siteId: d.siteId,
    siteName: d.site ? `${d.site.name}, ${d.site.city}` : null,
    route: d.route || [],
    currentStep: d.currentStep,
    heldSince: iso(d.heldSince),
    dueAt: iso(d.dueAt),
    finalisedAt: iso(d.finalisedAt),
    createdAt: iso(d.uploadedAt),
    updatedAt: iso(d.updatedAt),
    meta: d.meta || {},
    uploadedById: d.uploadedById,
    uploadedBy: d.uploadedBy?.name || null,
  };
}

const DOC_INCLUDE = {
  project: { select: { code: true, name: true } },
  site: { select: { name: true, city: true } },
  uploadedBy: { select: { name: true } },
};

const loadAllDocs = cache(async () => {
  const rows = await prisma.document.findMany({
    where: { projectId: { not: null }, deletedAt: null },
    include: DOC_INCLUDE,
    orderBy: { updatedAt: 'desc' },
  });
  return rows.map(serializeDoc);
});

/** All DocFlow documents, fetched once per request. Optional { projectId } filter. */
export async function loadDocs(where = {}) {
  const docs = await loadAllDocs();
  return where.projectId ? docs.filter((d) => d.projectId === where.projectId) : docs;
}

/** Who is the HOD of each department (name lookup for UI). */
export const loadHods = cache(async function loadHods() {
  const [depts, users] = await Promise.all([
    prisma.department.findMany(),
    prisma.user.findMany({ where: { role: 'HOD' }, select: { id: true, name: true, department: true } }),
  ]);
  const map = {};
  for (const d of depts) {
    const hod = users.find((u) => u.id === d.hodId) || users.find((u) => u.department === d.name);
    map[d.name] = hod ? { id: hod.id, name: hod.name } : null;
  }
  return map;
});

export function inboxFor(user, docs) {
  if (user.role === 'HOD') {
    return docs.filter((d) => IN_FLIGHT.includes(d.status) && d.route[d.currentStep]?.department === user.department);
  }
  if (user.role === 'MEMBER') {
    return docs.filter((d) => d.uploadedById === user.id && ['DRAFT', 'RETURNED'].includes(d.status));
  }
  return [];
}

export async function getShellData(user) {
  const [notifications, docs, pendingRequests] = await Promise.all([
    prisma.notification.findMany({
      where: { recipientId: user.id },
      include: { actor: { select: { name: true } }, document: { select: { id: true, docCode: true } } },
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
    loadDocs(),
    user.role === 'ADMIN' ? prisma.accessRequest.count({ where: { status: 'PENDING' } }) : Promise.resolve(0),
  ]);
  const inbox = inboxFor(user, docs);
  return {
    notifications: notifications.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      message: n.message,
      read: n.read,
      channels: n.channels,
      actor: n.actor?.name || null,
      documentId: n.document?.id || null,
      docCode: n.document?.docCode || null,
      createdAt: iso(n.createdAt),
    })),
    inboxCount: inbox.length + pendingRequests,
    overdueCount: inbox.filter((d) => isOverdue(d)).length,
  };
}

export async function loadActivity(take = 14, where = {}) {
  const logs = await prisma.auditLog.findMany({
    where: { OR: [{ document: { projectId: { not: null } } }, { action: { startsWith: 'ADMIN_' } }], ...where },
    include: { user: { select: { name: true, department: true } }, document: { select: { id: true, docCode: true, title: true } } },
    orderBy: { createdAt: 'desc' },
    take,
  });
  return logs.map((l) => ({
    id: l.id,
    action: l.action,
    details: l.details,
    actor: l.user?.name || 'System',
    actorDept: l.user?.department || null,
    documentId: l.document?.id || null,
    docCode: l.document?.docCode || null,
    docTitle: l.document?.title || null,
    createdAt: iso(l.createdAt),
  }));
}

export async function getDocumentPageData(user, id) {
  const row = await prisma.document.findFirst({
    where: { id, projectId: { not: null } },
    include: {
      ...DOC_INCLUDE,
      versions: { orderBy: { createdAt: 'desc' }, select: { id: true, version: true, changeNote: true, fileName: true, mimeType: true, sizeBytes: true, authorName: true, createdAt: true, storageKey: true } },
      comments: { include: { author: { select: { name: true, department: true } } }, orderBy: { createdAt: 'asc' } },
      auditLogs: { include: { user: { select: { name: true, department: true } } }, orderBy: { createdAt: 'desc' } },
    },
  });
  if (!row) return null;
  const doc = serializeDoc(row);
  const [perms, hods, people] = await Promise.all([
    loadPermissions(),
    loadHods(),
    prisma.user.findMany({
      where: { role: { in: ['ADMIN', 'HOD', 'MEMBER'] }, active: true },
      select: { id: true, name: true, department: true, role: true },
      orderBy: { name: 'asc' },
    }),
  ]);
  const access = accessFor(user, doc, perms);
  const base = { doc, access, hods };
  if (access === 'NONE') {
    const pending = await prisma.accessRequest.findFirst({ where: { documentId: id, requesterId: user.id, status: 'PENDING' } });
    return { ...base, requestPending: Boolean(pending) };
  }

  // Record the view in the audit trail (at most once an hour per user).
  const recent = row.auditLogs.find((l) => l.userId === user.id && l.action === 'VIEWED' && Date.now() - l.createdAt.getTime() < 3600 * 1000);
  if (!recent) {
    // Written after the response is sent, so the page doesn't wait on it.
    after(() => prisma.auditLog.create({ data: { action: 'VIEWED', details: `${user.name} viewed the document`, userId: user.id, documentId: id } }).catch(() => {}));
  }

  return {
    ...base,
    versions: row.versions.map((v) => ({
      id: v.id,
      version: v.version,
      changeNote: v.changeNote,
      fileName: v.fileName,
      mimeType: v.mimeType,
      sizeBytes: Number(v.sizeBytes),
      authorName: v.authorName,
      hasFile: v.storageKey === 'db',
      createdAt: iso(v.createdAt),
    })),
    comments: row.comments.map((c) => ({ id: c.id, body: c.body, author: c.author.name, authorDept: c.author.department, createdAt: iso(c.createdAt) })),
    audit: [
      ...(recent ? [] : [{ id: 'now', action: 'VIEWED', details: `${user.name} viewed the document`, actor: user.name, actorDept: user.department, createdAt: new Date().toISOString() }]),
      ...row.auditLogs.map((l) => ({ id: l.id, action: l.action, details: l.details, actor: l.user?.name || 'System', actorDept: l.user?.department || null, createdAt: iso(l.createdAt) })),
    ],
    people,
    departments: DEPARTMENT_NAMES,
  };
}

export const getProjects = cache(async function getProjects() {
  const projects = await prisma.project.findMany({
    include: { sites: true, members: { include: { user: { select: { id: true, name: true, department: true, title: true, role: true } } } } },
    orderBy: { code: 'asc' },
  });
  return projects.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    client: p.client,
    location: p.location,
    value: p.value,
    description: p.description,
    progress: p.progress,
    status: p.status,
    startDate: iso(p.startDate),
    endDate: iso(p.endDate),
    sites: p.sites.map((s) => ({ id: s.id, name: s.name, city: s.city, state: s.state, kind: s.kind })),
    members: p.members.map((m) => ({ ...m.user, roleOnProject: m.roleOnProject })),
  }));
});

export async function getAdminData() {
  const [workflows, users, perms, requests, departments] = await Promise.all([
    prisma.workflow.findMany({ include: { steps: { orderBy: { order: 'asc' } } } }),
    prisma.user.findMany({
      where: { role: { in: ['ADMIN', 'HOD', 'MEMBER'] } },
      select: { id: true, name: true, email: true, role: true, department: true, title: true, active: true, createdAt: true },
      orderBy: [{ department: 'asc' }, { role: 'asc' }, { name: 'asc' }],
    }),
    prisma.deptPermission.findMany(),
    prisma.accessRequest.findMany({
      include: { requester: { select: { name: true, department: true } }, document: { select: { id: true, docCode: true, title: true, department: true } } },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    prisma.department.findMany({ orderBy: { name: 'asc' } }),
  ]);
  return {
    workflows: workflows.map((w) => ({
      id: w.id,
      docType: w.docType,
      name: w.name,
      updatedBy: w.updatedBy,
      updatedAt: iso(w.updatedAt),
      steps: w.steps.map((s) => ({ id: s.id, department: s.department, slaHours: s.slaHours, mode: s.mode })),
    })),
    users: users.map((u) => ({ ...u, createdAt: iso(u.createdAt) })),
    permissions: perms.map((p) => ({ viewerDept: p.viewerDept, ownerDept: p.ownerDept, level: p.level })),
    requests: requests.map((r) => ({
      id: r.id,
      status: r.status,
      reason: r.reason,
      requester: r.requester.name,
      requesterDept: r.requester.department,
      documentId: r.document.id,
      docCode: r.document.docCode,
      docTitle: r.document.title,
      docDept: r.document.department,
      createdAt: iso(r.createdAt),
    })),
    departments: departments.map((d) => ({ name: d.name, code: d.code, hodId: d.hodId })),
  };
}

/** Recently deleted documents this user may see. Items older than TRASH_DAYS are removed for good. */
export async function loadDeleted(user) {
  const cutoff = new Date(Date.now() - TRASH_DAYS * 24 * 3600 * 1000);
  const rows = await prisma.document.findMany({
    where: { projectId: { not: null }, deletedAt: { not: null } },
    include: { ...DOC_INCLUDE, versions: { select: { id: true, data: false }, orderBy: { createdAt: 'desc' }, take: 1 } },
    orderBy: { deletedAt: 'desc' },
  });
  const expired = rows.filter((r) => r.deletedAt < cutoff).map((r) => r.id);
  if (expired.length) {
    after(() =>
      prisma.$transaction([
        prisma.notification.deleteMany({ where: { documentId: { in: expired } } }),
        prisma.auditLog.deleteMany({ where: { documentId: { in: expired } } }),
        prisma.docTask.deleteMany({ where: { documentId: { in: expired } } }),
        prisma.document.deleteMany({ where: { id: { in: expired } } }),
      ])
    );
  }
  return rows
    .filter((r) => r.deletedAt >= cutoff)
    .map((r) => ({ ...serializeDoc(r), deletedAt: iso(r.deletedAt), latestVersionId: r.versions[0]?.id || null }))
    .map((d) => ({ ...d, canManage: canManageTrash(user, d) }))
    .filter((d) => d.canManage || d.uploadedById === user.id);
}
