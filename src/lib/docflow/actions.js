'use server';

import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { getUser, loadHods, accessFor, loadPermissions, serializeDoc } from './server';
import { DEPARTMENT_NAMES, DOC_TYPES, DEMO_PASSWORD, IN_FLIGHT, TRASH_DAYS, canManageTrash } from './constants';
import { HOUR } from './workflow';
import { seedDocflow } from './seed';

const MAX_FILE_BYTES = 4 * 1024 * 1024; // Vercel functions accept ~4.5 MB request bodies.
const ALERT = ['EMAIL'];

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
    throw new Error(`Only the ${step.department} HOD can approve or reject this document.`);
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

// A document goes straight to the HOD of the department the sender picks.
// Only that HOD can approve or reject it. There is no chain.
function directRoute(department, slaHours = 48) {
  return [{ department, mode: 'APPROVAL', slaHours, state: 'current', enteredAt: new Date().toISOString(), at: null, actor: null }];
}

async function dispatchToHod(user, doc, department) {
  if (!DEPARTMENT_NAMES.includes(department)) throw new Error('Choose the department to send this to.');
  const hods = await loadHods();
  const hod = hods[department];
  if (!hod) throw new Error(`${department} has no HOD assigned yet. Ask the Admin to assign one.`);
  const now = new Date();
  const resubmit = doc.status === 'RETURNED';
  const prevDept = resubmit ? doc.route?.[0]?.department : null;
  // Every department a document has been sent to keeps view access, so a HOD who
  // rejected it can still open it after it is sent again somewhere else.
  const meta = doc.meta && typeof doc.meta === 'object' ? doc.meta : {};
  const involved = [...new Set([...(meta.involved || []), ...(doc.route || []).map((r) => r.department), department])];
  await prisma.document.update({
    where: { id: doc.id },
    data: {
      route: directRoute(department), currentStep: 0, status: 'PENDING', heldSince: now,
      dueAt: new Date(now.getTime() + 48 * HOUR), finalisedAt: null, meta: { ...meta, involved },
    },
  });
  await log(user.id, doc.id, resubmit ? 'RESUBMITTED' : 'SENT_TO_HOD', `${user.name} ${resubmit ? 'sent the revised document' : 'sent the document'} to ${department} HOD – ${hod.name}`);
  // Receiver: the HOD who must decide.
  await notify({
    type: 'ROUTED', recipientId: hod.id, actorId: user.id, documentId: doc.id, channels: ALERT,
    title: `${resubmit ? 'Sent again' : 'Needs your approval'}: ${doc.docCode}`,
    message: `${user.name} (${user.department}) ${resubmit ? 'revised and sent again' : 'sent'} “${doc.title}” to ${department} for approval.`,
  });
  // Sender: a confirmation in their own notifications.
  await notify({
    type: 'INFO_COPY', recipientId: user.id, actorId: user.id, documentId: doc.id, channels: ['EMAIL'],
    title: `Sent: ${doc.docCode}`,
    message: `You sent “${doc.title}” to ${department} HOD – ${hod.name}. You will be notified when they approve or reject it.`,
  });
  // The HOD who rejected it earlier hears that it came back, if it went to someone else.
  if (prevDept && prevDept !== department) {
    const prevHod = (await loadHods())[prevDept];
    if (prevHod) {
      await notify({
        type: 'INFO_COPY', recipientId: prevHod.id, actorId: user.id, documentId: doc.id, channels: ['EMAIL'],
        title: `Revised after your rejection: ${doc.docCode}`,
        message: `${user.name} revised “${doc.title}” and sent it to ${department} HOD – ${hod.name}. You can still view it.`,
      });
    }
  }
  return { message: `Sent to ${department} HOD – ${hod.name}. Only they can approve or reject it.`, alert: true };
}

const titleFromFile = (name) => name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();

export const createDocument = action(async (user, formData) => {
  if (user.role === 'ADMIN') throw new Error('Admins manage the system; documents are uploaded by department staff.');
  const docType = DOC_TYPES[String(formData.get('docType'))] ? String(formData.get('docType')) : 'GENERAL';
  const projectId = String(formData.get('projectId') || '');
  const siteId = String(formData.get('siteId') || '');
  const project = await prisma.project.findUnique({ where: { id: projectId }, include: { sites: true } });
  if (!project) throw new Error('Choose a project.');
  const site = project.sites.find((s) => s.id === siteId) || project.sites[0];
  const file = await readFile(formData);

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
  } else if (docType === 'DESIGN_DRAWING') {
    meta = {
      drawingNo: '',
      revision: String(formData.get('revision') || 'A'),
      scale: String(formData.get('scale') || '1:100'),
      discipline: String(formData.get('discipline') || 'Structural'),
    };
  }

  // Title is optional: fall back to the file name, then to the item for requisitions.
  let title = String(formData.get('title') || '').trim();
  if (!title && file) title = titleFromFile(file.name);
  if (!title && docType === 'MATERIAL_REQUISITION') title = `${meta.item} – ${meta.qty.toLocaleString('en-IN')} ${meta.unit}`;
  if (!title) throw new Error('Attach a file or type a title.');

  // Next free number: counting alone can collide after documents are deleted.
  const makeCode = (n) =>
    docType === 'MATERIAL_REQUISITION'
      ? `MR-${String(160 + n).padStart(4, '0')}`
      : `${docType === 'DESIGN_DRAWING' ? 'DWG' : 'DOC'}-${project.code}-${String(100 + n).padStart(3, '0')}`;
  let n = await prisma.document.count({ where: { docType } });
  let docCode = makeCode(n);
  while (await prisma.document.findUnique({ where: { docCode }, select: { id: true } })) docCode = makeCode(++n);
  if (docType === 'DESIGN_DRAWING') meta.drawingNo = docCode;
  if (docType === 'MATERIAL_REQUISITION' && !String(formData.get('title') || '').trim()) title = `${docCode} ${title}`;

  const folder = await prisma.folder.findUnique({ where: { slug: 'docflow' } });
  if (!folder) throw new Error('Demo data is missing. Ask the Admin to reset demo data.');
  const fileName = file?.name || `${docCode}.pdf`;
  const target = String(formData.get('sendTo') || '');
  const doc = await prisma.document.create({
    data: {
      docCode,
      title,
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
      route: DEPARTMENT_NAMES.includes(target) ? [{ department: target, mode: 'APPROVAL', slaHours: 48, state: 'upcoming', enteredAt: null, at: null, actor: null }] : [],
      currentStep: 0,
      meta,
      versions: {
        create: {
          version: 'v1',
          storageKey: file ? 'db' : 'docflow://placeholder',
          sizeBytes: BigInt(file?.size || 0),
          changeNote: 'Initial upload',
          fileName,
          mimeType: file?.type || 'application/pdf',
          data: file?.buffer || null,
          authorName: user.name,
        },
      },
    },
  });
  await log(user.id, doc.id, 'CREATED', `${user.name} uploaded ${fileName}`);
  if (String(formData.get('send')) === '1') {
    const res = await dispatchToHod(user, { ...doc, status: 'DRAFT' }, target);
    return { id: doc.id, ...res };
  }
  return { id: doc.id, message: `${docCode} saved as draft.` };
});

export const sendToHod = action(async (user, id, department) => {
  const doc = await getDoc(id);
  if (!['DRAFT', 'RETURNED'].includes(doc.status)) throw new Error('This document has already been sent.');
  if (doc.uploadedById !== user.id && doc.department !== user.department) throw new Error('Only the uploader’s department can send this document.');
  return dispatchToHod(user, doc, department || doc.route?.[0]?.department);
});

export const finaliseStep = action(async (user, id, note) => {
  const doc = await getDoc(id);
  const step = requireHodAtStep(user, doc);
  const now = new Date();
  const route = [{ ...step, state: 'done', at: now.toISOString(), actor: user.name }];
  await prisma.document.update({ where: { id }, data: { route, currentStep: 0, status: 'FINALISED', finalisedAt: now, heldSince: null, dueAt: null } });
  await log(user.id, id, 'FINALISED', `Approved by ${user.name} (${step.department} HOD)${note ? `: “${note}”` : ''}`);
  await notify({
    type: 'FINALISED', recipientId: doc.uploadedById, actorId: user.id, documentId: id, channels: ALERT,
    title: `Approved: ${doc.docCode}`, message: `${user.name} (${step.department} HOD) approved “${doc.title}”.`,
  });
  return { message: `Approved. ${doc.uploadedBy.name} has been notified.`, alert: true };
});

// After approval, a HOD can share the document with other HODs and members, view only.
export const shareDocument = action(async (user, id, userIds, note) => {
  const doc = await getDoc(id);
  if (user.role !== 'HOD') throw new Error('Only a HOD can share documents.');
  if (doc.status !== 'FINALISED') throw new Error('A document can be shared only after it is approved.');
  const ids = [...new Set((Array.isArray(userIds) ? userIds : []).map(String))];
  if (!ids.length) throw new Error('Choose at least one person to share with.');
  const people = await prisma.user.findMany({ where: { id: { in: ids }, role: { in: ['HOD', 'MEMBER'] }, active: true }, select: { id: true, name: true, department: true } });
  if (!people.length) throw new Error('Choose at least one person to share with.');
  const meta = doc.meta && typeof doc.meta === 'object' ? doc.meta : {};
  const sharedUsers = [...new Set([...(meta.sharedUsers || []), ...people.map((p) => p.id)])];
  await prisma.document.update({ where: { id }, data: { meta: { ...meta, sharedUsers } } });
  const text = String(note || '').trim();
  for (const p of people) {
    await notify({
      type: 'INFO_COPY', recipientId: p.id, actorId: user.id, documentId: id, channels: ALERT,
      title: `Shared with you: ${doc.docCode}`,
      message: `${user.name} (${user.department} HOD) shared the approved document “${doc.title}” with you (view only).${text ? ` Note: ${text}` : ''}`,
    });
  }
  const names = people.map((p) => p.name).join(', ');
  await log(user.id, id, 'SHARED', `${user.name} shared the approved document with ${names} (view only)${text ? `: “${text}”` : ''}`);
  return { message: `Shared with ${people.length} ${people.length === 1 ? 'person' : 'people'} (view only). They have been notified.`, alert: true };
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
  if (text.length < 3) throw new Error('Write a short reason for rejecting.');
  const route = doc.route;
  const i = doc.currentStep;
  route[i] = { ...step, state: 'returned', at: new Date().toISOString(), actor: user.name };
  await prisma.document.update({ where: { id }, data: { route, status: 'RETURNED', heldSince: null, dueAt: null } });
  await prisma.comment.create({ data: { documentId: id, authorId: user.id, body: text } });
  await log(user.id, id, 'RETURNED', `Rejected by ${user.name} (${step.department} HOD): “${text}”`);
  await notify({ type: 'RETURNED', recipientId: doc.uploadedById, actorId: user.id, documentId: id, channels: ALERT, comment: text, title: `Rejected: ${doc.docCode}`, message: `${user.name} (${step.department} HOD) rejected “${doc.title}”: ${text}` });
  return { message: `Rejected. ${doc.uploadedBy.name} has been notified with your reason.`, alert: true };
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
  // A rejected (or draft) document can go straight back to a HOD with the new version.
  const sendTo = String(formData.get('sendTo') || '');
  if (sendTo && ['RETURNED', 'DRAFT'].includes(doc.status)) {
    const fresh = await getDoc(id);
    const res = await dispatchToHod(user, fresh, sendTo);
    return { ...res, message: `${version} uploaded. ${res.message}` };
  }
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
  // New people join every project so they can upload to any of them.
  const projects = await prisma.project.findMany({ select: { id: true } });
  if (projects.length) await prisma.projectMember.createMany({ data: projects.map((p) => ({ projectId: p.id, userId: created.id, roleOnProject: created.title })), skipDuplicates: true });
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
  if (!['VIEW', 'EDIT'].includes(level)) throw new Error('Invalid access level.');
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
  return { message: `Demo data reset: ${documents} documents, 12 projects (incl. 9 from Business Central).` };
});

// ── Projects (Admin) ────────────────────────────────────────────────────────

const PROJECT_STATUSES = ['On track', 'At risk', 'Delayed', 'Open', 'Quote', 'On hold', 'Completed'];

function projectFields(input) {
  const name = String(input.name || '').trim();
  const client = String(input.client || '').trim();
  const location = String(input.location || '').trim();
  if (name.length < 3) throw new Error('Enter the project name.');
  if (!client) throw new Error('Enter the client name.');
  if (!location) throw new Error('Enter the location.');
  const startDate = input.startDate ? new Date(input.startDate) : new Date();
  const endDate = input.endDate ? new Date(input.endDate) : new Date(startDate.getTime() + 365 * 24 * HOUR);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) throw new Error('Enter valid dates.');
  if (endDate < startDate) throw new Error('Target date must be after the start date.');
  const progress = Math.max(0, Math.min(100, Math.round(Number(input.progress) || 0)));
  const status = PROJECT_STATUSES.includes(input.status) ? input.status : 'On track';
  return {
    name,
    client,
    location,
    value: String(input.value || '').trim() || null,
    description: String(input.description || '').trim() || null,
    status,
    progress,
    startDate,
    endDate,
  };
}

export const createProject = action(async (user, input) => {
  requireAdmin(user);
  const data = projectFields(input);
  let code = String(input.code || '').trim().toUpperCase();
  if (!code) {
    let n = (await prisma.project.count({ where: { code: { startsWith: 'PRJ-' } } })) + 1;
    do {
      code = `PRJ-${String(n++).padStart(4, '0')}`;
    } while (await prisma.project.findUnique({ where: { code } }));
  }
  if (await prisma.project.findUnique({ where: { code } })) throw new Error(`Project code ${code} is already used.`);
  const people = await prisma.user.findMany({ where: { role: { in: ['HOD', 'MEMBER'] }, active: true }, select: { id: true, title: true } });
  const created = await prisma.project.create({
    data: {
      ...data,
      code,
      sites: { create: [{ name: 'Head Office', city: data.location, state: String(input.state || '').trim(), kind: 'HEAD_OFFICE' }] },
      members: { create: people.map((p) => ({ userId: p.id, roleOnProject: p.title })) },
    },
  });
  await prisma.auditLog.create({ data: { userId: user.id, action: 'ADMIN_PROJECT', details: `${user.name} created project ${code} – ${data.name}` } });
  return { message: `Project ${code} created. Everyone can now upload documents to it.`, id: created.id };
});

export const updateProject = action(async (user, id, input) => {
  requireAdmin(user);
  const existing = await prisma.project.findUnique({ where: { id } });
  if (!existing) throw new Error('Project not found.');
  const data = projectFields(input);
  await prisma.project.update({ where: { id }, data });
  await prisma.auditLog.create({ data: { userId: user.id, action: 'ADMIN_PROJECT', details: `${user.name} updated project ${existing.code}` } });
  return { message: `${existing.code} updated.` };
});

export const addSite = action(async (user, projectId, input) => {
  requireAdmin(user);
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) throw new Error('Project not found.');
  const name = String(input.name || '').trim();
  const city = String(input.city || '').trim();
  if (name.length < 2) throw new Error('Enter the site name.');
  if (!city) throw new Error('Enter the city.');
  await prisma.site.create({
    data: { projectId, name, city, state: String(input.state || '').trim(), kind: input.kind === 'HEAD_OFFICE' ? 'HEAD_OFFICE' : 'SITE' },
  });
  await prisma.auditLog.create({ data: { userId: user.id, action: 'ADMIN_PROJECT', details: `${user.name} added site ${name} to ${project.code}` } });
  return { message: `Site ${name} added to ${project.code}.` };
});

// ── Delete / Recently deleted ──────────────────────────────────────────────


export const deleteDocument = action(async (user, id) => {
  const doc = await getDoc(id);
  if (!canManageTrash(user, doc)) {
    throw new Error(user.role === 'HOD' ? 'You can delete only documents sent to or owned by your department.' : 'You can delete only documents you uploaded.');
  }
  const meta = doc.meta && typeof doc.meta === 'object' ? doc.meta : {};
  await prisma.document.update({
    where: { id },
    data: { deletedAt: new Date(), meta: { ...meta, deleted: { byId: user.id, byName: user.name, byDept: user.department, status: doc.status } } },
  });
  if (doc.uploadedById !== user.id) {
    await notify({
      type: 'INFO_COPY', recipientId: doc.uploadedById, actorId: user.id, documentId: id, channels: ALERT,
      title: `Deleted: ${doc.docCode}`,
      message: `${user.name} (${user.department}${user.role === 'HOD' ? ' HOD' : ''}) moved “${doc.title}” to Recently deleted. It can be restored for ${TRASH_DAYS} days.`,
    });
  }
  // If the uploader withdraws a document still waiting for a decision, tell the HOD it was sent to.
  const step = doc.route?.[doc.currentStep];
  if (IN_FLIGHT.includes(doc.status) && step?.department && !(user.role === 'HOD' && user.department === step.department)) {
    const hods = await loadHods();
    const hod = hods[step.department];
    if (hod && hod.id !== user.id) {
      await notify({
        type: 'INFO_COPY', recipientId: hod.id, actorId: user.id, documentId: id, channels: ALERT,
        title: `Withdrawn: ${doc.docCode}`,
        message: `${user.name} (${user.department}) deleted “${doc.title}”, so it no longer needs your approval.`,
      });
    }
  }
  await log(user.id, id, 'DELETED', `${user.name} moved the document to Recently deleted`);
  return { message: `${doc.docCode} moved to Recently deleted. You can restore it for ${TRASH_DAYS} days.` };
});

async function getDeletedDoc(id) {
  const row = await prisma.document.findFirst({
    where: { id, deletedAt: { not: null } },
    include: { uploadedBy: { select: { id: true, name: true } } },
  });
  if (!row) throw new Error('That document is no longer in Recently deleted.');
  return row;
}

export const restoreDocument = action(async (user, id) => {
  const doc = await getDeletedDoc(id);
  if (!canManageTrash(user, doc)) throw new Error('Only the HOD who manages this document can restore it.');
  await prisma.document.update({ where: { id }, data: { deletedAt: null } });
  if (doc.uploadedById !== user.id) {
    await notify({
      type: 'INFO_COPY', recipientId: doc.uploadedById, actorId: user.id, documentId: id, channels: ALERT,
      title: `Restored: ${doc.docCode}`, message: `${user.name} restored “${doc.title}”.`,
    });
  }
  await log(user.id, id, 'RESTORED', `${user.name} restored the document from Recently deleted`);
  return { message: `${doc.docCode} restored.` };
});

async function purgeDocuments(ids) {
  if (!ids.length) return 0;
  const [, , , d] = await prisma.$transaction([
    prisma.notification.deleteMany({ where: { documentId: { in: ids } } }),
    prisma.auditLog.deleteMany({ where: { documentId: { in: ids } } }),
    prisma.docTask.deleteMany({ where: { documentId: { in: ids } } }),
    prisma.document.deleteMany({ where: { id: { in: ids }, deletedAt: { not: null } } }),
  ]);
  return d.count;
}

export const deleteForever = action(async (user, id) => {
  const doc = await getDeletedDoc(id);
  if (!canManageTrash(user, doc)) throw new Error('Only the HOD who manages this document can delete it permanently.');
  await purgeDocuments([id]);
  await prisma.auditLog.create({ data: { userId: user.id, action: 'ADMIN_PURGE', details: `${user.name} permanently deleted ${doc.docCode} – ${doc.title}` } });
  return { message: `${doc.docCode} deleted permanently.` };
});
