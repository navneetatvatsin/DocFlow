import { PrismaClient } from '@prisma/client';
import { DEPARTMENTS, DEPARTMENT_NAMES, HOD_DEMO_PASSWORD, departmentSlug } from '../src/lib/departments.js';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding CupDoc: 10 department vaults + HODs...');

  // ── 10 HODs (role ADMIN, scoped to their department) ─────────────────────
  for (const dept of DEPARTMENTS) {
    await prisma.user.upsert({
      where: { email: dept.hodEmail },
      update: { role: 'ADMIN', department: dept.name, name: dept.hod },
      create: {
        id: dept.hodId,
        name: dept.hod,
        email: dept.hodEmail,
        passwordHash: dept.hodId === 'usr-admin' ? 'admin123' : HOD_DEMO_PASSWORD,
        role: 'ADMIN',
        department: dept.name,
      },
    });
  }

  // ── Staff ────────────────────────────────────────────────────────────────
  const employee = await prisma.user.upsert({
    where: { email: 'employee@cupdoc.in' },
    update: {},
    create: {
      id: 'usr-emp',
      name: 'Aarav Sharma',
      email: 'employee@cupdoc.in',
      passwordHash: 'emp123',
      role: 'EMPLOYEE',
      department: 'Finance & Operations',
    },
  });

  await prisma.user.upsert({
    where: { email: 'viewer@cupdoc.in' },
    update: {},
    create: {
      id: 'usr-viewer',
      name: 'Priya Nair',
      email: 'viewer@cupdoc.in',
      passwordHash: 'view123',
      role: 'VIEWER',
      department: 'General Staff',
    },
  });

  // ── 10 department vault folders (open to every role) ────────────────────
  const folderByDept = {};
  for (const dept of DEPARTMENTS) {
    const slug = departmentSlug(dept.name);
    folderByDept[dept.name] = await prisma.folder.upsert({
      where: { slug },
      update: { allowedRoles: ['ADMIN', 'EMPLOYEE', 'VIEWER'] },
      create: {
        name: dept.name,
        slug,
        allowedTypes: ['PDF', 'EXCEL', 'PPT', 'WORD', 'IMAGE', 'ARCHIVE', 'OTHER'],
        allowedRoles: ['ADMIN', 'EMPLOYEE', 'VIEWER'],
      },
    });
  }

  // ── Sample documents awaiting review across several vaults ──────────────
  const samples = [
    { code: 'CUP-2026-0201', file: 'Vendor_Onboarding_Checklist.pdf', cat: 'PDF', mime: 'application/pdf', dept: 'Procurement & Supply Chain', size: 812000 },
    { code: 'CUP-2026-0202', file: 'Q4_Campaign_Brief.pptx', cat: 'PPT', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', dept: 'Marketing & Brand Comms', size: 5240000 },
    { code: 'CUP-2026-0203', file: 'Leave_Policy_Revision_2027.docx', cat: 'WORD', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', dept: 'Human Resources', size: 214000 },
    { code: 'CUP-2026-0204', file: 'Access_Review_Nov.xlsx', cat: 'EXCEL', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', dept: 'IT & Compliance', size: 96000 },
    { code: 'CUP-2026-0205', file: 'NDA_Template_v3.pdf', cat: 'PDF', mime: 'application/pdf', dept: 'Legal & Governance', size: 388000 },
  ];

  for (const s of samples) {
    await prisma.document.upsert({
      where: { docCode: s.code },
      update: {},
      create: {
        docCode: s.code,
        title: s.file,
        fileName: s.file,
        mimeType: s.mime,
        category: s.cat,
        sizeBytes: BigInt(s.size),
        storageKey: `uploads/${s.file}`,
        checksum: `sha256-seed-${s.code}`,
        status: 'PENDING_REVIEW',
        department: s.dept,
        tags: [`dept:${s.dept}`],
        documentDate: new Date('2026-12-01'),
        folderId: folderByDept[s.dept].id,
        uploadedById: employee.id,
      },
    });
  }

  // ── Compliance tasks ─────────────────────────────────────────────────────
  const tasks = [
    { code: 'TSK-301', title: 'Annual Information Statement (AIS) & Form 26AS Reconciliation (PDF)', cat: 'PDF', status: 'REQUIRED', due: '2026-12-10' },
    { code: 'TSK-302', title: 'Annual Income Tax Computation & Advance Tax Challan Sheet (Excel)', cat: 'EXCEL', status: 'OVERDUE', due: '2026-12-01' },
  ];
  for (const t of tasks) {
    await prisma.docTask.upsert({
      where: { taskCode: t.code },
      update: {},
      create: {
        taskCode: t.code,
        title: t.title,
        requiredCategory: t.cat,
        isMandatory: true,
        status: t.status,
        dueDate: new Date(t.due),
        folderId: folderByDept['Finance & Operations'].id,
        assigneeId: employee.id,
      },
    });
  }

  // ── Backfill department on any legacy documents ──────────────────────────
  const legacy = await prisma.document.findMany({
    where: { department: null },
    include: { folder: true, uploadedBy: { select: { department: true } } },
  });
  for (const doc of legacy) {
    const tag = (doc.tags || []).find((t) => t.startsWith('dept:'))?.replace('dept:', '');
    const dept = [tag, doc.folder?.name, doc.uploadedBy?.department].find((d) => DEPARTMENT_NAMES.includes(d));
    if (dept) {
      await prisma.document.update({ where: { id: doc.id }, data: { department: dept } });
    }
  }
  console.log(`Backfilled department on ${legacy.length} legacy document(s).`);

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
