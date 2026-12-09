'use server';

import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { getUser, loadHods, accessFor, loadPermissions, serializeDoc } from './server';
import { DEPARTMENT_NAMES, DOC_TYPES, DEMO_PASSWORD, IN_FLIGHT } from './constants';
import { buildRoute, nextApprovalIndex, HOUR } from './workflow';
import { seedDocflow } from './seed';

const MAX_FILE_BYTES = 4 * 1024 * 1024; // Vercel functions accept ~4.5 MB request bodies.
const ALERT = ['EMAIL', 'WHATSAPP'];

// Every action returns { ok: true, message } or { ok: false, error } so the UI can toast it.
function action(fn) {
  return async (...args) => {
    try {
      const user = await getUser();
      if (!user) return { ok: false, error: 'Your session has expired. Please sign in again.' };
      const result = await fn(user, ...args);
      revalidatePath('/', 'layout');
      return { ok: true, ...result };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Something went wrong.' };
    }
  };
}

async function getDoc(id) {
  const row = await prisma.document.findFirst({
    where: { id, projectId: { not: null }, deletedAt: null },
    include: { uploadedBy: { select: { id: true, name: true } }, project: { select: { code: true, name: true } } },
  });
  if (!row) throw new Error('Document not found.');
  return row;
}

function log(userId, documentId, actionName, details) {
  return prisma.auditLog.create({ data: { userId, documentId, action: actionName, details } });
}

function notify(data) {
  return prisma.notification.create({ data: { channels: [], ...data } });
}

function requireHodAtStep(user, doc) {
  const step = doc.route?.[doc.currentStep];
  if (!IN_FLIGHT.includes(doc.status) || !step) throw new Error('This document is not waiting for a decision.');
  if (user.role !== 'HOD' || user.department !== step.department) {
    throw new Error(`Only the ${step.department} HOD can act on this step.`);
  }
  return step;
}

async function readFile(formData) {
  const file = formData.get('file');
  if (!file || typeof file === 'string' || file.size === 0) return null;
  if (file.size > MAX_FILE_BYTES) throw new Error('Files must be 4 MB or smaller in this demo.');
  const buffer = Buffer.from(await file.arrayBuffer());
  return { buffer, name: file.name, type: file.type || 'application/octet-stream', size: buffer.length };
}

const categoryOf = (name) => {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf') return 'PDF';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) return 'IMAGE';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'EXCEL';
  if (['doc', 'docx'].includes(ext)) return 'WORD';
  return 'OTHER';
};

// ── Documents ─────────────────────────────────────────────────────────────

export const createDocument = action(async (user, formData) => {
  if (user.role === 'ADMIN') throw new Error('Admins manage the system; documents are raised by department staff.');
  const docType = String(formData.get('docType'));
  if (!DOC_TYPES[docType]) throw new Error('Choose a document type.');
  const title = String(formData.get('title') || '').trim();
  if (title.length < 4) throw new Error('Give the document a clear title.');
  const projectId = String(formData.get('projectId') || '');
  const siteId = String(formData.get('siteId') || '');
  const project = await prisma.project.findUnique({ where: { id: projectId }, include: { sites: true } });
  if (!project) throw new Error('Choose a project.');
  const site = project.sites.find((s) => s.id === siteId) || project.sites[0];

  const workflow = await prisma.workflow.findUnique({ where: { docType }, include: { steps: { orderBy: { order: 'asc' } } } });
  if (!workflow?.steps.length) throw new Error('No workflow is configured for this document type. Ask the Admin.');
  const route = buildRoute(workflow.steps, user.department);

  let meta = {};
  if (docType === 'MATERIAL_REQUISITION') {
    const qty = Number(formData.get('qty'));
    meta = {
      item: String(formData.get('item') || '').trim(),
      qty,
      unit: String(formData.get('unit') || 'nos'),
      requiredDate: String(formData.get('requiredDate') || ''),
      site: `${site.name}, ${site.city}`,
      costCode: `${project.code}-MAT-${Math.floor(100 + Math.random() * 900)}`,
    };
    if (!meta.item || !qty || qty <= 0) throw new Error('Enter the item and a quantity greater than zero.');
    if (!meta.requiredDate) throw new Error('Enter the required-on-site date.');
  } else {
    meta = {
      drawingNo: '',
      revision: String(formData.get('revision') || 'A'),
      scale: String(formData.get('scale') || '1:100'),
      discipline: String(formData.get('discipline') || 'Structural'),
    };
  }

  const file = await readFile(formData);
  const count = await prisma.document.count({ where: { docType } });
  const docCode = docType === 'MATERIAL_REQUISITION'
    ? `MR-${String(160 + count).padStart(4, '0')}`
    : `DWG-${project.code}-${String(100 + count).padStart(3, '0')}`;
  if (docType === 'DESIGN_DRAWING') meta.drawingNo = docCode;

  let folder = await prisma.folder.findUnique({ where: { slug: 'docflow' } });
  if (!folder) throw new Error('Demo data is missing. Ask the Admin to reset demo data.');
  const fileName = file?.name || `${docCode}.pdf`;
  const doc = await prisma.document.create({
    data: {
      docCode,
      title: docType === 'MATERIAL_REQUISITION' ? `${docCode} ${meta.item} – ${meta.qty.toLocaleString('en-IN')} ${meta.unit}` : title,
      description: String(formData.get('description') || '').trim() || null,
      fileName,
      mimeType: file?.type || 'application/pdf',
      category: file ? categoryOf(file.name) : 'PDF',
      sizeBytes: BigInt(file?.size || 0),
      storageKey: file ? 'db' : 'docflow://placeholder',
      checksum: file ? crypto.createHash('sha256').update(file.buffer).digest('hex') : 'none',
      version: 'v1',
      status: 'DRAFT',
      documentDate: new Date(),
      folderId: folder.id,
      uploadedById: user.id,
      department: user.department,
      docType,
      projectId: project.id,
      siteId: site.id,
      route,
      currentStep: 0,
      meta,
      versions: {
        create: {
          version: 'v1',
          storageKey: file ? 'db' : 'docflow://placeholder',
          sizeBytes: BigInt(file?.size || 0),
          changeNote: 'Initial issue',
          fileName,
          mimeType: file?.type || 'application/pdf',
          data: file?.buffer || null,
          authorName: user.name,
        },
      },
    },
  });
  await log(user.id, doc.id, 'CREATED', `${user.name} created the document`);
  return { id: doc.id, message: `${docCode} saved as draft.` };
});

export const sendToHod = action(async (user, id) => {
  const doc = await getDoc(id);
  if (!['DRAFT', 'RETURNED'].includes(doc.status)) throw new Error('Only drafts or returned documents can be sent.');
  if (doc.department !== user.department) throw new Error('Only the originating department can send this document.');
  const route = doc.route;
  const step = doc.currentStep;
  route[step] = { ...route[step], state: 'current', enteredAt: new Date().toISOString(), at: null, actor: null };
  const hods = await loadHods();
  const hod = hods[route[step].department];
  const now = new Date();
  await prisma.document.update({
    where: { id },
    data: {
      route,
      status: step === 0 ? 'PENDING' : 'FORWARDED',
      heldSince: now,
      dueAt: new Date(now.getTime() + route[step].slaHours * HOUR),
    },
  });
  const resubmit = doc.status === 'RETURNED';
  await log(user.id, id, resubmit ? 'RESUBMITTED' : 'SENT_TO_HOD', `${resubmit ? 'Resubmitted' : 'Sent'} to ${route[step].department} HOD – ${hod?.name || 'unassigned'}`);
  if (hod) {
    await notify({
      type: 'ROUTED', recipientId: hod.id, actorId: user.id, documentId: id, channels: ALERT,
      title: `Awaiting your action: ${doc.docCode}`, message: `${user.name} ${resubmit ? 'resubmitted' : 'sent'} ${doc.title}.`,
    });
  }
  return { message: `Sent to ${route[step].department} HOD – ${hod?.name || 'unassigned'}`, alert: true };
});

export const finaliseStep = action(async (user, id, note) => {
  const doc = await getDoc(id);
  const step = requireHodAtStep(user, doc);
  const route = doc.route;
  const i = doc.currentStep;
  const now = new Date();
  route[i] = { ...step, state: 'done', at: now.toISOString(), actor: user.name };
  const next = nextApprovalIndex(route, i);
  const hods = await loadHods();

  // Information-only steps between here and the next approval are copied, not held.
  const infoUntil = next === -1 ? route.length : next;
  const copied = [];
  for (let k = i + 1; k < infoUntil; k += 1) {
    if (route[k].mode === 'INFO') {
      route[k] = { ...route[k], state: 'notified', enteredAt: now.toISOString(), at: now.toISOString(), actor: hods[route[k].department]?.name || null };
      copied.push(route[k].department);
    }
  }

  await log(user.id, id, 'FINALISED', `Finalised at ${step.department} by ${user.name}${note ? `: “${note}”` : ''}`);
  for (const dept of copied) {
    const hod = hods[dept];
    await log(user.id, id, 'INFO_COPY', `Copied to ${dept} for information – ${hod?.name || 'unassigned'}`);
    if (hod) await notify({ type: 'INFO_COPY', recipientId: hod.id, actorId: user.id, documentId: id, channels: ['EMAIL'], title: `For information: ${doc.docCode}`, message: `${doc.title} has been shared with ${dept} for information.` });
  }

  if (next === -1) {
    await prisma.document.update({ where: { id }, data: { route, status: 'FINALISED', finalisedAt: now, heldSince: null, dueAt: null } });
    await notify({ type: 'FINALISED', recipientId: doc.uploadedById, actorId: user.id, documentId: id, channels: ALERT, title: `Finalised: ${doc.docCode}`, message: `${doc.title} completed its workflow. Final sign-off by ${user.name}.` });
    return { message: `${doc.docCode} fully finalised. ${doc.uploadedBy.name} has been notified.`, alert: true };
  }

  route[next] = { ...route[next], state: 'current', enteredAt: now.toISOString() };
  const hod = hods[route[next].department];
  await prisma.document.update({
    where: { id },
    data: { route, currentStep: next, status: 'FORWARDED', heldSince: now, dueAt: new Date(now.getTime() + route[next].slaHours * HOUR) },
  });
  await log(user.id, id, 'AUTO_ROUTED', `Auto-routed to ${route[next].department} HOD – ${hod?.name || 'unassigned'}`);
  if (hod) {
    await notify({ type: 'ROUTED', recipientId: hod.id, actorId: user.id, documentId: id, channels: ALERT, title: `Awaiting your action: ${doc.docCode}`, message: `${doc.title} was finalised by ${step.department} and routed to you.` });
  }
  return { message: `Auto-routed to ${route[next].department} HOD – ${hod?.name || 'unassigned'}`, alert: true };
});

export const forwardDoc = action(async (user, id, department, note) => {
  const doc = await getDoc(id);
  const step = requireHodAtStep(user, doc);
  if (!DEPARTMENT_NAMES.includes(department) || department === user.department) throw new Error('Choose another department to forward to.');
  const route = doc.route;
  const i = doc.currentStep;
  const now = new Date();
  route[i] = { ...step, state: 'done', at: now.toISOString(), actor: user.name };
  route.splice(i + 1, 0, { department, mode: 'APPROVAL', slaHours: 48, state: 'current', enteredAt: now.toISOString(), at: null, actor: null, adhoc: true });
  const hods = await loadHods();
  const hod = hods[department];
  await prisma.document.update({
    where: { id },
    data: { route, currentStep: i + 1, status: 'FORWARDED', heldSince: now, dueAt: new Date(now.getTime() + 48 * HOUR) },
  });
  await log(user.id, id, 'FORWARDED', `Forwarded to ${department} HOD – ${hod?.name || 'unassigned'}${note ? `: “${note}”` : ''}`);
  if (note) await prisma.comment.create({ data: { documentId: id, authorId: user.id, body: note } });
  if (hod) await notify({ type: 'ROUTED', recipientId: hod.id, actorId: user.id, documentId: id, channels: ALERT, title: `Forwarded to you: ${doc.docCode}`, message: `${user.name} (${user.department}) forwarded ${doc.title}.` });
  return { message: `Forwarded to ${department} HOD – ${hod?.name || 'unassigned'}`, alert: true };
});

export const returnDoc = action(async (user, id, comment) => {
  const doc = await getDoc(id);
  const step = requireHodAtStep(user, doc);
  const text = String(comment || '').trim();
  if (text.length < 10) throw new Error('Explain what needs to change (at least 10 characters).');
  const route = doc.route;
  const i = doc.currentStep;
  route[i] = { ...step, state: 'returned', at: new Date().toISOString(), actor: user.name };
  await prisma.document.update({ where: { id }, data: { route, status: 'RETURNED', heldSince: null, dueAt: null } });
  await prisma.comment.create({ data: { documentId: id, authorId: user.id, body: text } });
  await log(user.id, id, 'RETURNED', `Returned to ${doc.uploadedBy.name} by ${user.name} (${step.department} HOD): “${text}”`);
  await notify({ type: 'RETURNED', recipientId: doc.uploadedById, actorId: user.id, documentId: id, channels: ALERT, comment: text, title: `Returned: ${doc.title}`, message: `${user.name} (${step.department} HOD) returned ${doc.docCode}: ${text}` });
  return { message: `Returned to ${doc.uploadedBy.name} with your comments`, alert: true };
});

export const uploadVersion = action(async (user, formData) => {
  const id = String(formData.get('documentId'));
  const doc = await getDoc(id);
  const perms = await loadPermissions();
  if (accessFor(user, serializeDoc(doc), perms) !== 'EDIT' || user.role === 'ADMIN') throw new Error('Only the originating department can upload new versions.');
  if (doc.status === 'FINALISED') throw new Error('Finalised documents are locked. Raise a new revision instead.');
  const file = await readFile(formData);
  const note = String(formData.get('note') || '').trim() || 'Revised';
  const count = await prisma.documentVersion.count({ where: { documentId: id } });
  const version = `v${count + 1}`;
  await prisma.documentVersion.create({
    data: {
      documentId: id,
      version,
      storageKey: file ? 'db' : 'docflow://placeholder',
      sizeBytes: BigInt(file?.size || Number(doc.sizeBytes) + 24000),
      changeNote: note,
      fileName: file?.name || doc.fileName,
      mimeType: file?.type || doc.mimeType,
      data: file?.buffer || null,
      authorName: user.name,
    },
  });
  await prisma.document.update({ where: { id }, data: { version, ...(file ? { fileName: file.name, mimeType: file.type, sizeBytes: BigInt(file.size) } : {}) } });
  await log(user.id, id, 'VERSION_UPLOADED', `Uploaded ${version} – ${note}`);
  return { message: `${version} uploaded.` };
});

export const restoreVersion = action(async (user, id, versionId) => {
  const doc = await getDoc(id);
  const perms = await loadPermissions();
  if (accessFor(user, serializeDoc(doc), perms) !== 'EDIT' || user.role === 'ADMIN') throw new Error('Only the originating department can restore versions.');
  if (doc.status === 'FINALISED') throw new Error('Finalised documents are locked.');
  const old = await prisma.documentVersion.findFirst({ where: { id: versionId, documentId: id } });
  if (!old) throw new Error('Version not found.');
  const count = await prisma.documentVersion.count({ where: { documentId: id } });
  const version = `v${count + 1}`;
  await prisma.documentVersion.create({
    data: {
      documentId: id, version, storageKey: old.storageKey, sizeBytes: old.sizeBytes, changeNote: `Restored from ${old.version}`,
      fileName: old.fileName, mimeType: old.mimeType, data: old.data, authorName: user.name,
    },
  });
  await prisma.document.update({ where: { id }, data: { version } });
  await log(user.id, id, 'RESTORED', `Restored ${old.version} as ${version}`);
  return { message: `${old.version} restored as ${version}.` };
});

export const addComment = action(async (user, id, body) => {
  const text = String(body || '').trim();
  if (!text) throw new Error('Write a comment first.');
  await getDoc(id);
  const people = await prisma.user.findMany({ where: { role: { in: ['ADMIN', 'HOD', 'MEMBER'] } }, select: { id: true, name: true } });
  const mentioned = people.filter((p) => p.id !== user.id && text.includes(`@${p.name}`));
  await prisma.comment.create({ data: { documentId: id, authorId: user.id, body: text, mentions: mentioned.map((m) => m.id) } });
  await log(user.id, id, 'COMMENTED', `${user.name} commented${mentioned.length ? ` and mentioned ${mentioned.map((m) => m.name).join(', ')}` : ''}`);
  const doc = await prisma.document.findUnique({ where: { id }, select: { docCode: true } });
  for (const m of mentioned) {
    await notify({ type: 'MENTION', recipientId: m.id, actorId: user.id, documentId: id, channels: ['EMAIL'], title: `${user.name} mentioned you on ${doc.docCode}`, message: text.slice(0, 240) });
  }
  return { message: mentioned.length ? `Comment posted. ${mentioned.map((m) => m.name).join(', ')} notified.` : 'Comment posted.' };
});

export const requestAccess = action(async (user, id, reason) => {
  const doc = await getDoc(id);
  const existing = await prisma.accessRequest.findFirst({ where: { documentId: id, requesterId: user.id, status: 'PENDING' } });
  if (existing) return { message: 'Your request is already with the Admin.' };
  await prisma.accessRequest.create({ data: { documentId: id, requesterId: user.id, reason: String(reason || '').trim() || null } });
  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', active: true }, select: { id: true, name: true } });
  for (const a of admins) {
    await notify({ type: 'ACCESS_REQUEST', recipientId: a.id, actorId: user.id, documentId: id, channels: ['EMAIL'], title: 'Access request', message: `${user.name} (${user.department}) requested access to ${doc.docCode}.` });
  }
  await log(user.id, id, 'ACCESS_REQUESTED', `${user.name} (${user.department}) requested access`);
  return { message: `Request sent to Admin${admins[0] ? ` – ${admins[0].name}` : ''}`, alert: true };
});

// ── Notifications ─────────────────────────────────────────────────────────

export const markNotificationsRead = action(async (user, ids) => {
  await prisma.notification.updateMany({
    where: { recipientId: user.id, read: false, ...(ids?.length ? { id: { in: ids } } : {}) },
    data: { read: true },
  });
  return {};
});

// ── Admin ─────────────────────────────────────────────────────────────────

function requireAdmin(user) {
  if (user.role !== 'ADMIN') throw new Error('Only the Admin can do this.');
}

export const resolveAccessRequest = action(async (user, requestId, approve) => {
  requireAdmin(user);
  const req = await prisma.accessRequest.findUnique({ where: { id: requestId }, include: { requester: true, document: true } });
  if (!req || req.status !== 'PENDING') throw new Error('This request was already handled.');
  await prisma.accessRequest.update({ where: { id: requestId }, data: { status: approve ? 'APPROVED' : 'REJECTED', resolvedAt: new Date() } });
  if (approve) {
    await prisma.deptPermission.upsert({
      where: { viewerDept_ownerDept: { viewerDept: req.requester.department, ownerDept: req.document.department } },
      update: { level: 'VIEW' },
      create: { viewerDept: req.requester.department, ownerDept: req.document.department, level: 'VIEW' },
    });
  }
  await notify({
    type: 'ACCESS_GRANTED', recipientId: req.requesterId, actorId: user.id, documentId: req.documentId, channels: ['EMAIL'],
    title: approve ? `Access granted: ${req.document.docCode}` : `Access declined: ${req.document.docCode}`,
    message: approve ? `${req.requester.department} can now view ${req.document.department} documents.` : `${user.name} declined your request.`,
  });
  await log(user.id, req.documentId, approve ? 'ACCESS_GRANTED' : 'ACCESS_DECLINED', `${approve ? 'Granted' : 'Declined'} access for ${req.requester.name}`);
  return { message: approve ? `${req.requester.department} → ${req.document.department}: view access granted.` : 'Request declined.' };
});

export const saveWorkflow = action(async (user, docType, steps) => {
  requireAdmin(user);
  if (!DOC_TYPES[docType]) throw new Error('Unknown document type.');
  if (!Array.isArray(steps) || steps.length < 1) throw new Error('A workflow needs at least one step.');
  if (!steps.some((s) => s.mode === 'APPROVAL')) throw new Error('At least one step must require approval.');
  for (const s of steps) {
    if (!DEPARTMENT_NAMES.includes(s.department)) throw new Error(`Unknown department: ${s.department}`);
    const sla = Number(s.slaHours);
    if (!Number.isFinite(sla) || sla < 1 || sla > 720) throw new Error('SLA must be between 1 and 720 hours.');
  }
  const wf = await prisma.workflow.findUnique({ where: { docType } });
  await prisma.$transaction([
    prisma.workflowStep.deleteMany({ where: { workflowId: wf.id } }),
    prisma.workflowStep.createMany({
      data: steps.map((s, i) => ({ workflowId: wf.id, order: i, department: s.department, slaHours: Number(s.slaHours), mode: s.mode === 'INFO' ? 'INFO' : 'APPROVAL' })),
    }),
    prisma.workflow.update({ where: { id: wf.id }, data: { updatedBy: user.name } }),
  ]);
  await prisma.auditLog.create({ data: { userId: user.id, action: 'ADMIN_WORKFLOW', details: `${user.name} updated the ${DOC_TYPES[docType].label} workflow: ${steps.map((s) => s.department).join(' → ')}` } });
  return { message: `${DOC_TYPES[docType].label} workflow saved. New documents follow it immediately.` };
});

export const createUser = action(async (user, input) => {
  requireAdmin(user);
  const name = String(input.name || '').trim();
  const email = String(input.email || '').trim().toLowerCase();
  if (name.length < 3) throw new Error('Enter the full name.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Enter a valid email.');
  if (!DEPARTMENT_NAMES.includes(input.department)) throw new Error('Choose a department.');
  if (!['HOD', 'MEMBER'].includes(input.role)) throw new Error('Choose HOD or Member.');
  if (await prisma.user.findUnique({ where: { email } })) throw new Error('A user with that email already exists.');
  const created = await prisma.user.create({
    data: { name, email, role: input.role, department: input.department, title: String(input.title || '').trim() || null, passwordHash: bcrypt.hashSync(DEMO_PASSWORD, 8) },
  });
  if (input.role === 'HOD') await makeHod(created.id, input.department);
  await prisma.auditLog.create({ data: { userId: user.id, action: 'ADMIN_USER', details: `${user.name} added ${name} as ${input.role === 'HOD' ? 'HOD' : 'Member'} of ${input.department}` } });
  return { message: `${name} added. Temporary password: ${DEMO_PASSWORD}` };
});

async function makeHod(userId, department) {
  // One HOD per department: the previous HOD becomes a Member.
  await prisma.user.updateMany({ where: { role: 'HOD', department, id: { not: userId } }, data: { role: 'MEMBER' } });
  await prisma.user.update({ where: { id: userId }, data: { role: 'HOD', department } });
  await prisma.department.update({ where: { name: department }, data: { hodId: userId } });
}

export const updateUser = action(async (user, id, input) => {
  requireAdmin(user);
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target || target.role === 'ADMIN') throw new Error('That user cannot be edited here.');
  const department = DEPARTMENT_NAMES.includes(input.department) ? input.department : target.department;
  if (input.role === 'HOD') {
    await makeHod(id, department);
  } else {
    await prisma.user.update({ where: { id }, data: { role: 'MEMBER', department } });
    await prisma.department.updateMany({ where: { hodId: id }, data: { hodId: null } });
  }
  if (typeof input.active === 'boolean') await prisma.user.update({ where: { id }, data: { active: input.active } });
  await prisma.auditLog.create({ data: { userId: user.id, action: 'ADMIN_USER', details: `${user.name} set ${target.name} to ${input.role === 'HOD' ? 'HOD' : 'Member'} of ${department}` } });
  return { message: `${target.name} updated.` };
});

export const setPermission = action(async (user, viewerDept, ownerDept, level) => {
  requireAdmin(user);
  if (!DEPARTMENT_NAMES.includes(viewerDept) || !DEPARTMENT_NAMES.includes(ownerDept) || viewerDept === ownerDept) throw new Error('Invalid departments.');
  if (!['NONE', 'VIEW', 'EDIT'].includes(level)) throw new Error('Invalid access level.');
  await prisma.deptPermission.upsert({
    where: { viewerDept_ownerDept: { viewerDept, ownerDept } },
    update: { level },
    create: { viewerDept, ownerDept, level },
  });
  return { message: `${viewerDept} → ${ownerDept} documents: ${level.toLowerCase()}` };
});

export const resetDemoData = action(async (user) => {
  requireAdmin(user);
  const { documents } = await seedDocflow(prisma);
  return { message: `Demo data reset: ${documents} documents across 3 projects.` };
});
