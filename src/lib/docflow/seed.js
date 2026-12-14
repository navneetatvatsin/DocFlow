// DocFlow demo seed. Used by `npm run db:seed:docflow` and by the Admin
// "Reset demo data" button. Relative imports only so plain Node can run it.
import { importDynamicsProjects } from './dynamicsProjects.js';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { DEPARTMENTS, DEFAULT_WORKFLOWS, DEMO_PASSWORD } from './constants.js';
import { buildRoute, nextApprovalIndex, HOUR } from './workflow.js';

const DOMAIN = 'docflow.demo';

const USERS = [
  { id: 'df-admin', name: 'Navneet Prakash', email: `admin@${DOMAIN}`, role: 'ADMIN', department: 'Administration', title: 'DMS Administrator' },
  { id: 'df-hod-des', name: 'Ananya Iyer', email: `hod.design@${DOMAIN}`, role: 'HOD', department: 'Design & Engineering', title: 'Head of Design' },
  { id: 'df-hod-pln', name: 'Rajesh Kumar', email: `hod.planning@${DOMAIN}`, role: 'HOD', department: 'Planning', title: 'Head of Planning' },
  { id: 'df-hod-prc', name: 'Suresh Reddy', email: `hod.procurement@${DOMAIN}`, role: 'HOD', department: 'Procurement', title: 'Head of Procurement' },
  { id: 'df-hod-prd', name: 'Arjun Singh', email: `hod.production@${DOMAIN}`, role: 'HOD', department: 'Production', title: 'Head of Production' },
  { id: 'df-hod-qa', name: 'Kavita Nair', email: `hod.quality@${DOMAIN}`, role: 'HOD', department: 'Quality', title: 'Head of Quality' },
  { id: 'df-hod-saf', name: 'Mohammed Irfan', email: `hod.safety@${DOMAIN}`, role: 'HOD', department: 'Safety', title: 'Head of Safety' },
  { id: 'df-hod-log', name: 'Deepak Chauhan', email: `hod.logistics@${DOMAIN}`, role: 'HOD', department: 'Logistics', title: 'Head of Logistics' },
  { id: 'df-mem-des1', name: 'Rohit Bansal', email: `design.member@${DOMAIN}`, role: 'MEMBER', department: 'Design & Engineering', title: 'Senior Design Engineer' },
  { id: 'df-mem-des2', name: 'Sneha Kulkarni', email: `design.member2@${DOMAIN}`, role: 'MEMBER', department: 'Design & Engineering', title: 'Structural Engineer' },
  { id: 'df-mem-pln', name: 'Neha Joshi', email: `planning.member@${DOMAIN}`, role: 'MEMBER', department: 'Planning', title: 'Planning Engineer' },
  { id: 'df-mem-prc', name: 'Pooja Menon', email: `procurement.member@${DOMAIN}`, role: 'MEMBER', department: 'Procurement', title: 'Purchase Officer' },
  { id: 'df-mem-prd1', name: 'Sanjay Patil', email: `production.member@${DOMAIN}`, role: 'MEMBER', department: 'Production', title: 'Site Engineer' },
  { id: 'df-mem-prd2', name: 'Imran Shaikh', email: `production.member2@${DOMAIN}`, role: 'MEMBER', department: 'Production', title: 'Site Engineer' },
  { id: 'df-mem-qa', name: 'Farhan Qureshi', email: `quality.member@${DOMAIN}`, role: 'MEMBER', department: 'Quality', title: 'QA/QC Engineer' },
  { id: 'df-mem-saf', name: 'Lakshmi Pillai', email: `safety.member@${DOMAIN}`, role: 'MEMBER', department: 'Safety', title: 'Safety Officer' },
  { id: 'df-mem-log', name: 'Manoj Yadav', email: `logistics.member@${DOMAIN}`, role: 'MEMBER', department: 'Logistics', title: 'Logistics Coordinator' },
];

const HOD_OF = Object.fromEntries(USERS.filter((u) => u.role === 'HOD').map((u) => [u.department, u]));

const PROJECTS = [
  {
    code: 'KMSP',
    name: 'Kolkata Metro Station Package',
    client: 'Metro Rail Authority (Kolkata)',
    location: 'Kolkata, West Bengal',
    value: '₹ 1,240 Cr',
    progress: 62,
    status: 'On track',
    description: 'Civil, architectural and MEP works for two elevated stations and the connecting viaduct.',
    start: '2025-04-01',
    end: '2027-09-30',
    sites: [
      { name: 'Head Office', city: 'Mumbai', state: 'Maharashtra', kind: 'HEAD_OFFICE' },
      { name: 'Sealdah Station Site', city: 'Kolkata', state: 'West Bengal', kind: 'SITE' },
    ],
  },
  {
    code: 'PWB',
    name: 'Pune Warehouse Build',
    client: 'Northstar Logistics Parks',
    location: 'Chakan, Pune',
    value: '₹ 310 Cr',
    progress: 38,
    status: 'At risk',
    description: 'Grade-A warehousing: 4.2 lakh sq ft PEB structure, mezzanine racking and 42 dock bays.',
    start: '2025-11-15',
    end: '2027-03-31',
    sites: [
      { name: 'Head Office', city: 'Mumbai', state: 'Maharashtra', kind: 'HEAD_OFFICE' },
      { name: 'Chakan MIDC Site', city: 'Pune', state: 'Maharashtra', kind: 'SITE' },
    ],
  },
  {
    code: 'BBF',
    name: 'Bhubaneswar Flyover',
    client: 'Odisha Urban Infrastructure Board',
    location: 'Bhubaneswar, Odisha',
    value: '₹ 455 Cr',
    progress: 81,
    status: 'On track',
    description: '2.8 km six-lane elevated corridor with 64 spans, two ramps and at-grade junction improvements.',
    start: '2024-08-01',
    end: '2026-12-31',
    sites: [
      { name: 'Regional Office', city: 'Kolkata', state: 'West Bengal', kind: 'HEAD_OFFICE' },
      { name: 'Rasulgarh Junction Site', city: 'Bhubaneswar', state: 'Odisha', kind: 'SITE' },
    ],
  },
];

// [project, title, outcome, ageHours, extras]
// outcome: draft | pending | at:<step> | final | returned:<step>
// For in-flight docs, ageHours = how long it has been held at the current step.
const DRAWINGS = [
  ['KMSP', 'GA Drawing – Platform Level Rev B', 'at:1', 30, { versions: 2 }],
  ['KMSP', 'Structural Layout – Concourse Slab Rev C', 'at:2', 70, { versions: 3, overdue: true }],
  ['KMSP', 'Escalator Pit Detail Rev A', 'pending', 6, {}],
  ['KMSP', 'MEP Coordination – Concourse Level Rev B', 'returned:2', 40, { versions: 2, comment: 'Chilled water line clashes with the cable tray at grid C/7. Please re-route and resubmit.' }],
  ['KMSP', 'Viaduct Expansion Joint Detail Rev A', 'final', 120, { versions: 2 }],
  ['KMSP', 'Fire Escape Staircase GA Rev A', 'at:3', 20, {}],
  ['KMSP', 'Roof Canopy Steel Shop Drawing Rev C', 'final', 260, { versions: 3 }],
  ['PWB', 'Rack Layout – Mezzanine Level Rev B', 'at:1', 62, { versions: 2, overdue: true }],
  ['PWB', 'Foundation Plan – Grid A to F Rev D', 'final', 40, { versions: 3 }],
  ['PWB', 'Dock Leveller Pit Detail Rev B', 'at:2', 18, {}],
  ['PWB', 'PEB Anchor Bolt Layout Rev A', 'draft', 4, {}],
  ['PWB', 'Drainage Plan – Yard Area Rev A', 'returned:1', 90, { comment: 'Invert levels do not match the approved site grading plan. Revise per Planning comments.' }],
  ['BBF', 'Pier Reinforcement Detail P14–P18 Rev A', 'at:3', 75, { versions: 2, overdue: true }],
  ['BBF', 'Bearing Schedule – Span 6 Rev B', 'final', 60, { versions: 2 }],
  ['BBF', 'Crash Barrier Layout – Ramp 2 Rev A', 'pending', 54, { overdue: true }],
  ['BBF', 'Earthing Layout – Lighting Poles Rev A', 'final', 300, {}],
  ['BBF', 'Pile Cap Detail PC-22 Rev B', 'at:1', 12, { versions: 2 }],
  ['BBF', 'Deck Slab Pour Sequence Rev A', 'draft', 26, {}],
];

const MRS = [
  ['KMSP', 'MR-0142', 'Cement OPC 53', 500, 'bags', 'at:2', 20, {}],
  ['KMSP', 'MR-0143', 'TMT Bars Fe500D 16mm', 42, 'MT', 'at:3', 56, { overdue: true }],
  ['KMSP', 'MR-0144', 'Ready-Mix Concrete M40', 180, 'm³', 'final', 30, {}],
  ['KMSP', 'MR-0145', 'Structural Steel ISMB 300', 18, 'MT', 'returned:2', 30, { comment: 'Quantity exceeds the approved BOQ by 4 MT. Attach the revised BBS before resubmitting.' }],
  ['KMSP', 'MR-0146', 'Elastomeric Bearings 400x400', 24, 'nos', 'pending', 3, {}],
  ['KMSP', 'MR-0147', 'Shuttering Plywood 12mm', 600, 'sheets', 'final', 150, {}],
  ['PWB', 'MR-0148', 'Full-body Safety Harness', 80, 'nos', 'at:1', 50, { overdue: true }],
  ['PWB', 'MR-0149', 'PEB Purlins Z-200', 36, 'MT', 'at:2', 8, {}],
  ['PWB', 'MR-0150', 'Fly Ash Bricks', 40000, 'nos', 'final', 200, {}],
  ['PWB', 'MR-0151', 'Waterproofing Membrane 4mm', 2400, 'm²', 'at:3', 14, {}],
  ['PWB', 'MR-0152', 'Galvanised Pipe 50mm', 300, 'm', 'draft', 5, {}],
  ['PWB', 'MR-0153', 'Dock Shelters', 42, 'nos', 'returned:1', 70, { comment: 'Hold until dock leveller drawing is finalised. Planning will release the requirement date.' }],
  ['BBF', 'MR-0154', 'Bitumen VG-30', 25, 'MT', 'at:3', 30, {}],
  ['BBF', 'MR-0155', 'Precast Kerb Stones', 1200, 'nos', 'final', 90, {}],
  ['BBF', 'MR-0156', 'Pot-PTFE Bearings', 16, 'nos', 'at:1', 4, {}],
  ['BBF', 'MR-0157', 'High-mast Lighting Poles 20m', 12, 'nos', 'final', 20, {}],
  ['BBF', 'MR-0158', 'Cement PPC', 900, 'bags', 'pending', 30, { overdue: true }],
  ['BBF', 'MR-0159', 'Thermoplastic Road Marking Paint', 6, 'MT', 'at:2', 22, {}],
];

// [project, title, ext, creatorId, sendTo, outcome, ageHours, extras]
const GENERAL_DOCS = [
  ['KMSP', 'Site progress photos – Week 48', 'jpg', 'df-mem-prd1', 'Planning', 'final', 50, {}],
  ['KMSP', 'BOQ Civil Works Rev 3', 'xlsx', 'df-mem-pln', 'Procurement', 'pending', 10, {}],
  ['PWB', 'Vendor comparison – PEB structure', 'xlsx', 'df-mem-prc', 'Procurement', 'pending', 58, { overdue: true }],
  ['PWB', 'Minutes of site meeting 02 Dec', 'docx', 'df-mem-pln', 'Planning', 'final', 100, {}],
  ['BBF', 'Concrete cube test results – Span 6', 'xlsx', 'df-mem-qa', 'Quality', 'pending', 20, {}],
  ['BBF', 'Safety audit report – November', 'pdf', 'df-mem-saf', 'Safety', 'returned', 30, { comment: 'Add the photos of the near-miss at Ramp 2 and resubmit.' }],
  ['PWB', 'Dock area site photo', 'png', 'df-mem-prd2', 'Production', 'draft', 3, {}],
  ['KMSP', 'Method statement – Viaduct launching', 'docx', 'df-mem-des2', 'Design & Engineering', 'final', 180, {}],
  ['BBF', 'Material dispatch schedule – December', 'xlsx', 'df-mem-log', 'Logistics', 'pending', 6, {}],
  ['KMSP', 'Electrical single line diagram', 'dwg', 'df-mem-des1', 'Quality', 'pending', 30, {}],
];

const MIME = {
  pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  dwg: 'application/acad',
};
const CATEGORY = { pdf: 'PDF', jpg: 'IMAGE', png: 'IMAGE', xlsx: 'EXCEL', docx: 'WORD', dwg: 'OTHER' };
const DRAWING_TARGETS = ['Design & Engineering', 'Planning', 'Quality', 'Production', 'Design & Engineering', 'Planning'];
const MR_TARGETS = ['Production', 'Procurement', 'Planning', 'Logistics', 'Procurement', 'Safety'];

const CHANGE_NOTES = [
  'Initial issue for review',
  'Revised dimensions per site survey',
  'Incorporated Planning comments; updated title block',
];

const COMMENT_LINES = [
  ['df-hod-pln', 'Sequencing looks fine. @Kavita Nair can you check the cover requirements before this reaches you?', ['df-hod-qa']],
  ['df-mem-des1', 'Uploaded the revised sheet. @Rajesh Kumar the changes are clouded on the drawing.', ['df-hod-pln']],
  ['df-hod-prd', '@Sanjay Patil please confirm the site can receive this in the requested window.', ['df-mem-prd1']],
  ['df-hod-prc', 'Two vendors quoted. @Arjun Singh is partial delivery acceptable?', ['df-hod-prd']],
];

// Deterministic PRNG so every reset produces the same demo.
function rng(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const id = () => crypto.randomUUID();

/** Simulate a document's journey and return its fields plus audit events. */
function simulate({ route, outcome, ageHours, overdue, creator, rand, now }) {
  const events = [];
  const durations = route.map(() => 6 + Math.floor(rand() * 34));
  let kind = outcome;
  let target = 0;
  if (outcome.startsWith('at:')) { kind = 'at'; target = Number(outcome.split(':')[1]); }
  if (outcome.startsWith('returned:')) { kind = 'returned'; target = Number(outcome.split(':')[1]); }
  if (outcome === 'pending') { kind = 'at'; target = 0; }

  // Build a forward timeline starting at t=0, then shift it so it ends at the right moment.
  let t = 0;
  const marks = { created: 0 };
  t += 2 * HOUR;
  marks.submitted = t;
  const stepTimes = [];
  const lastIndex = kind === 'final' ? route.length - 1 : target;
  for (let i = 0; i <= lastIndex; i += 1) {
    const entered = t;
    const leaves = route[i].mode === 'INFO' ? entered : entered + durations[i] * HOUR;
    stepTimes.push({ entered, leaves });
    if (i < lastIndex || kind === 'final' || kind === 'returned') t = leaves;
  }

  let anchor; // the moment that should land at `now - ageHours`
  if (kind === 'draft') anchor = marks.created;
  else if (kind === 'at') anchor = stepTimes[target].entered;
  else anchor = stepTimes[lastIndex].leaves; // final / returned
  const shift = now - ageHours * HOUR - anchor;
  const T = (x) => new Date(x + shift);

  const r = route.map((s) => ({ ...s }));
  let status = 'DRAFT';
  let currentStep = 0;
  let heldSince = null;
  let dueAt = null;
  let finalisedAt = null;

  events.push({ at: T(marks.created), userId: creator.id, action: 'CREATED', details: `${creator.name} created the document` });
  if (kind === 'draft') return { route: r, status, currentStep, heldSince, dueAt, finalisedAt, events, createdAt: T(marks.created) };

  events.push({ at: T(marks.submitted), userId: creator.id, action: 'SENT_TO_HOD', details: `${creator.name} sent the document to ${route[0].department} HOD – ${HOD_OF[route[0].department].name}` });

  for (let i = 0; i <= lastIndex; i += 1) {
    const step = r[i];
    const hod = HOD_OF[step.department];
    step.enteredAt = T(stepTimes[i].entered).toISOString();
    if (step.mode === 'INFO') {
      step.state = 'notified';
      step.at = step.enteredAt;
      step.actor = hod.name;
      events.push({ at: T(stepTimes[i].entered), userId: hod.id, action: 'INFO_COPY', details: `Copied to ${step.department} for information – ${hod.name}` });
      continue;
    }
    const isCurrent = i === lastIndex && kind === 'at';
    const isReturn = i === lastIndex && kind === 'returned';
    if (isCurrent) {
      step.state = 'current';
      events.push({ at: T(stepTimes[i].entered + 3 * HOUR), userId: hod.id, action: 'VIEWED', details: `${hod.name} viewed the document` });
      continue;
    }
    events.push({ at: T(stepTimes[i].entered + 2 * HOUR), userId: hod.id, action: 'VIEWED', details: `${hod.name} viewed the document` });
    if (isReturn) {
      step.state = 'returned';
      step.at = T(stepTimes[i].leaves).toISOString();
      step.actor = hod.name;
      events.push({ at: T(stepTimes[i].leaves), userId: hod.id, action: 'RETURNED', details: `Rejected by ${hod.name} (${step.department} HOD)` });
      continue;
    }
    step.state = 'done';
    step.at = T(stepTimes[i].leaves).toISOString();
    step.actor = hod.name;
    events.push({ at: T(stepTimes[i].leaves), userId: hod.id, action: 'FINALISED', details: `Approved by ${hod.name} (${step.department} HOD)` });
    const next = nextApprovalIndex(r, i);
    if (next !== -1) {
      const nextHod = HOD_OF[r[next].department];
      events.push({ at: T(stepTimes[i].leaves + 60 * 1000), userId: hod.id, action: 'AUTO_ROUTED', details: `Auto-routed to ${r[next].department} HOD – ${nextHod.name}` });
    }
  }

  if (kind === 'at') {
    status = target === 0 ? 'PENDING' : 'FORWARDED';
    currentStep = target;
    heldSince = T(stepTimes[target].entered);
    const sla = r[target].slaHours;
    dueAt = new Date(heldSince.getTime() + sla * HOUR);
    // Make sure the overdue flag in the seed matches what the UI computes.
    if (overdue && dueAt.getTime() > now) dueAt = new Date(now - 4 * HOUR);
    if (!overdue && dueAt.getTime() < now) dueAt = new Date(now + 6 * HOUR);
  } else if (kind === 'returned') {
    status = 'RETURNED';
    currentStep = target;
  } else if (kind === 'final') {
    status = 'FINALISED';
    currentStep = r.length - 1;
    // Any trailing INFO steps were notified at finalisation.
    finalisedAt = T(stepTimes[lastIndex].leaves);
  }
  return { route: r, status, currentStep, heldSince, dueAt, finalisedAt, events, createdAt: T(marks.created) };
}

export async function seedDocflow(prisma, { log = () => {} } = {}) {
  const now = Date.now();
  const rand = rng(20261209);
  const userIds = USERS.map((u) => u.id);

  log('Clearing previous DocFlow demo data…');
  await prisma.auditLog.deleteMany({ where: { OR: [{ userId: { in: userIds } }, { document: { projectId: { not: null } } }] } });
  await prisma.notification.deleteMany({ where: { OR: [{ recipientId: { in: userIds } }, { actorId: { in: userIds } }] } });
  await prisma.document.deleteMany({ where: { OR: [{ projectId: { not: null } }, { uploadedById: { in: userIds } }] } });
  await prisma.project.deleteMany({});
  await prisma.workflow.deleteMany({});
  await prisma.deptPermission.deleteMany({});
  await prisma.department.deleteMany({});

  log('Users…');
  const passwordHash = bcrypt.hashSync(DEMO_PASSWORD, 8);
  for (const u of USERS) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: { name: u.name, email: u.email, role: u.role, department: u.department, title: u.title, passwordHash, active: true },
      create: { ...u, passwordHash },
    });
  }

  log('Departments, workflows, permissions…');
  await prisma.department.createMany({
    data: DEPARTMENTS.map((d) => ({ name: d.name, code: d.code, hodId: HOD_OF[d.name]?.id || null })),
  });
  const workflowSteps = {};
  for (const [docType, steps] of Object.entries(DEFAULT_WORKFLOWS)) {
    await prisma.workflow.create({
      data: {
        docType,
        name: docType === 'DESIGN_DRAWING' ? 'Design Drawing approval' : 'Material Requisition approval',
        updatedBy: 'System default',
        steps: { create: steps.map((s, i) => ({ ...s, order: i })) },
      },
    });
    workflowSteps[docType] = steps;
  }
  const VIEW_GRANTS = {
    Planning: DEPARTMENTS.map((d) => d.name),
    Production: ['Design & Engineering'],
    Quality: ['Design & Engineering', 'Production'],
    Safety: ['Production', 'Logistics'],
    Logistics: ['Procurement'],
    Procurement: ['Production'],
  };
  const perms = [];
  for (const viewer of DEPARTMENTS) {
    for (const owner of DEPARTMENTS) {
      if (viewer.name === owner.name) continue;
      const level = (VIEW_GRANTS[viewer.name] || []).includes(owner.name) ? 'VIEW' : 'NONE';
      perms.push({ viewerDept: viewer.name, ownerDept: owner.name, level });
    }
  }
  await prisma.deptPermission.createMany({ data: perms });

  log('Projects & sites…');
  let folder = await prisma.folder.findUnique({ where: { slug: 'docflow' } });
  if (!folder) {
    folder = await prisma.folder.create({
      data: {
        name: 'DocFlow',
        slug: 'docflow',
        allowedTypes: ['PDF', 'EXCEL', 'PPT', 'WORD', 'IMAGE', 'ARCHIVE', 'OTHER'],
        allowedRoles: ['ADMIN', 'HOD', 'MEMBER', 'EMPLOYEE', 'VIEWER'],
      },
    });
  }
  const projects = {};
  for (const p of PROJECTS) {
    const created = await prisma.project.create({
      data: {
        code: p.code,
        name: p.name,
        client: p.client,
        location: p.location,
        value: p.value,
        description: p.description,
        progress: p.progress,
        status: p.status,
        startDate: new Date(p.start),
        endDate: new Date(p.end),
        sites: { create: p.sites },
        members: {
          create: USERS.filter((u) => u.role !== 'ADMIN').map((u) => ({ userId: u.id, roleOnProject: u.title })),
        },
      },
      include: { sites: true },
    });
    projects[p.code] = created;
  }

  log('Documents…');
  const docs = [];
  const versions = [];
  const audit = [];
  const comments = [];
  const notifications = [];
  let dwgCounter = 11;

  const addDoc = ({ projectCode, docType, title, docCode, outcome, ageHours, extras, creator, meta, fileBase, sendTo, ext = 'pdf' }) => {
    const project = projects[projectCode];
    const site = project.sites.find((s) => s.kind === 'SITE');
    const route = [{ department: sendTo, mode: 'APPROVAL', slaHours: 48, state: 'upcoming', enteredAt: null, at: null, actor: null }];
    if (outcome.startsWith('at:')) outcome = 'pending';
    if (outcome.startsWith('returned')) outcome = 'returned:0';
    const sim = simulate({ route, outcome, ageHours, overdue: extras.overdue, creator, rand, now });
    // Stable ids keep links and bookmarks working after a demo reset.
    const docId = `doc-${docCode.toLowerCase()}`;
    const nVersions = extras.versions || 1;
    const fileName = `${fileBase}.${ext}`;
    const size = 180000 + Math.floor(rand() * 3800000);

    docs.push({
      id: docId,
      docCode,
      title,
      fileName,
      mimeType: MIME[ext],
      category: CATEGORY[ext],
      sizeBytes: BigInt(size),
      storageKey: 'docflow://placeholder',
      checksum: `seed-${docCode}`,
      version: `v${nVersions}`,
      status: sim.status,
      tags: [],
      documentDate: sim.createdAt,
      uploadedAt: sim.createdAt,
      folderId: folder.id,
      uploadedById: creator.id,
      department: creator.department,
      docType,
      projectId: project.id,
      siteId: site.id,
      route: sim.route,
      currentStep: sim.currentStep,
      heldSince: sim.heldSince,
      dueAt: sim.dueAt,
      finalisedAt: sim.finalisedAt,
      meta: meta || null,
      description: docType === 'DESIGN_DRAWING'
        ? `${title} for ${project.name}. Issued for review and construction.`
        : docType === 'MATERIAL_REQUISITION'
          ? `Material requisition for ${project.name}, ${site.name}.`
          : null,
    });

    for (let v = 1; v <= nVersions; v += 1) {
      versions.push({
        id: id(),
        documentId: docId,
        version: `v${v}`,
        storageKey: 'docflow://placeholder',
        sizeBytes: BigInt(size - (nVersions - v) * 41000),
        changeNote: CHANGE_NOTES[v - 1],
        fileName: v === nVersions ? fileName : `${fileBase}_v${v}.${ext}`,
        mimeType: MIME[ext],
        authorName: creator.name,
        createdAt: new Date(sim.createdAt.getTime() + (v - 1) * 20 * 60 * 1000),
      });
      if (v > 1) {
        audit.push({ id: id(), documentId: docId, userId: creator.id, action: 'VERSION_UPLOADED', details: `Uploaded v${v} – ${CHANGE_NOTES[v - 1]}`, createdAt: new Date(sim.createdAt.getTime() + (v - 1) * 20 * 60 * 1000) });
      }
    }

    for (const e of sim.events) {
      audit.push({ id: id(), documentId: docId, userId: e.userId, action: e.action, details: e.details, createdAt: e.at });
    }

    // Returned items carry the HOD's reason as a comment and a notification to the uploader.
    if (sim.status === 'RETURNED' && extras.comment) {
      const step = sim.route[sim.currentStep];
      const hod = HOD_OF[step.department];
      const at = new Date(step.at);
      comments.push({ id: id(), documentId: docId, authorId: hod.id, body: extras.comment, mentions: [], createdAt: at });
      audit.find((a) => a.documentId === docId && a.action === 'RETURNED').details += `: “${extras.comment}”`;
      notifications.push({
        id: id(), type: 'RETURNED', recipientId: creator.id, actorId: hod.id, documentId: docId,
        title: `Rejected: ${docCode}`, message: `${hod.name} (${step.department} HOD) rejected “${title}”: ${extras.comment}`,
        comment: extras.comment, channels: ['EMAIL'], read: false, createdAt: at,
      });
    }

    // Whoever holds an in-flight document was notified when it arrived.
    if (['PENDING', 'FORWARDED'].includes(sim.status)) {
      const step = sim.route[sim.currentStep];
      const hod = HOD_OF[step.department];
      notifications.push({
        id: id(), type: 'ROUTED', recipientId: hod.id, actorId: creator.id, documentId: docId,
        title: `Needs your approval: ${docCode}`, message: `${creator.name} (${creator.department}) sent “${title}” to ${step.department} for approval.`,
        channels: ['EMAIL'], read: ageHours > 40, createdAt: new Date(step.enteredAt),
      });
    }
    if (sim.status === 'FINALISED') {
      notifications.push({
        id: id(), type: 'FINALISED', recipientId: creator.id, documentId: docId,
        title: `Approved: ${docCode}`, message: `${HOD_OF[sim.route[0].department].name} (${sim.route[0].department} HOD) approved “${title}”.`,
        channels: ['EMAIL'], read: true, createdAt: sim.finalisedAt,
      });
    }

    // A few documents get a discussion thread with @mentions.
    if (rand() < 0.35 && sim.status !== 'DRAFT') {
      const [authorId, body, mentions] = COMMENT_LINES[Math.floor(rand() * COMMENT_LINES.length)];
      const at = new Date(sim.createdAt.getTime() + 5 * HOUR);
      comments.push({ id: id(), documentId: docId, authorId, body, mentions, createdAt: at });
      audit.push({ id: id(), documentId: docId, userId: authorId, action: 'COMMENTED', details: 'Added a comment', createdAt: at });
      for (const m of mentions) {
        notifications.push({
          id: id(), type: 'MENTION', recipientId: m, actorId: authorId, documentId: docId,
          title: `You were mentioned on ${docCode}`, message: body, channels: ['EMAIL'], read: true, createdAt: at,
        });
      }
    }
  };

  DRAWINGS.forEach(([projectCode, title, outcome, ageHours, extras], i) => {
    const creator = USERS.find((u) => u.id === (i % 3 === 2 ? 'df-mem-des2' : 'df-mem-des1'));
    const docCode = `DWG-${projectCode}-${String(dwgCounter++).padStart(3, '0')}`;
    addDoc({
      projectCode, docType: 'DESIGN_DRAWING', title, docCode, outcome, ageHours, extras, creator, sendTo: DRAWING_TARGETS[i % DRAWING_TARGETS.length],
      fileBase: `${docCode}_${title.split('–')[0].trim().replace(/[^A-Za-z0-9]+/g, '_')}`,
      meta: { drawingNo: docCode, revision: (title.match(/Rev ([A-Z])/) || [])[1] || 'A', scale: ['1:50', '1:100', '1:20'][i % 3], discipline: ['Architectural', 'Structural', 'MEP'][i % 3] },
    });
  });

  MRS.forEach(([projectCode, mrNo, item, qty, unit, outcome, ageHours, extras], i) => {
    const creator = USERS.find((u) => u.id === (i % 2 ? 'df-mem-prd2' : 'df-mem-prd1'));
    const project = projects[projectCode];
    const site = project.sites.find((s) => s.kind === 'SITE');
    const requiredDate = new Date(now + (5 + Math.floor(rand() * 25)) * 24 * HOUR).toISOString().slice(0, 10);
    addDoc({
      projectCode, docType: 'MATERIAL_REQUISITION',
      title: `${mrNo} ${item} – ${qty.toLocaleString('en-IN')} ${unit}`,
      docCode: mrNo, outcome, ageHours, extras, creator, sendTo: MR_TARGETS[i % MR_TARGETS.length],
      fileBase: `${mrNo}_${item.replace(/[^A-Za-z0-9]+/g, '_')}`,
      meta: { item, qty, unit, requiredDate, site: `${site.name}, ${site.city}`, costCode: `${projectCode}-MAT-${100 + i}` },
    });
  });

  GENERAL_DOCS.forEach(([projectCode, title, ext, creatorId, sendTo, outcome, ageHours, extras], i) => {
    const creator = USERS.find((u) => u.id === creatorId);
    const docCode = `DOC-${projectCode}-${String(101 + i).padStart(3, '0')}`;
    addDoc({
      projectCode, docType: 'GENERAL', title, docCode, outcome, ageHours, extras, creator, sendTo, ext,
      fileBase: title.replace(/[^A-Za-z0-9]+/g, '_').replace(/_+$/, ''), meta: {},
    });
  });

  // A pending access request so the admin has something to act on.
  const restrictedDoc = docs.find((d) => d.docType === 'DESIGN_DRAWING' && d.status === 'FINALISED');

  await prisma.document.createMany({ data: docs });
  await prisma.documentVersion.createMany({ data: versions });
  await prisma.comment.createMany({ data: comments });
  await prisma.auditLog.createMany({ data: audit });
  if (restrictedDoc) {
    await prisma.accessRequest.create({
      data: { documentId: restrictedDoc.id, requesterId: 'df-mem-prc', reason: 'Need the drawing to raise the fabrication PO.', createdAt: new Date(now - 5 * HOUR) },
    });
    notifications.push({
      id: id(), type: 'ACCESS_REQUEST', recipientId: 'df-admin', actorId: 'df-mem-prc', documentId: restrictedDoc.id,
      title: 'Access request', message: `Pooja Menon (Procurement) requested access to ${restrictedDoc.docCode}.`,
      channels: ['EMAIL'], read: false, createdAt: new Date(now - 5 * HOUR),
    });
  }
  await prisma.notification.createMany({ data: notifications });

  // Projects exported from Microsoft Dynamics 365 Business Central.
  await importDynamicsProjects(prisma);

  log(`Seeded ${docs.length} documents, ${versions.length} versions, ${audit.length} audit events.`);
  return { documents: docs.length };
}
