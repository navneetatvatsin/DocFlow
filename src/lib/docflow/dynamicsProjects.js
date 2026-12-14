// Projects (Jobs) exported from Microsoft Dynamics 365 Business Central (OData "Job_List").
// Imported into DocFlow as projects. Field names are kept as Business Central sends them.
export const DYNAMICS_PROJECTS = [
  { No: 'J00010', Description: '', Bill_to_Customer_No: '', Status: 'Open', Person_Responsible: '', Search_Description: '', Project_Manager: '' },
  { No: 'J00020', Description: 'John Haddock Insurance Co.', Bill_to_Customer_No: '30000', Status: 'Open', Person_Responsible: '', Search_Description: 'JOHN HADDOCK INSURANCE CO.', Project_Manager: '' },
  { No: 'J00030', Description: 'Bluepeak Office Fit-Out', Bill_to_Customer_No: 'C00420', Status: 'Open', Person_Responsible: 'R0020', Search_Description: 'BLUEPEAK OFFICE FIT-OUT', Project_Manager: '' },
  { No: 'JOB00010', Description: 'Reception area remodel', Bill_to_Customer_No: '30000', Status: 'Open', Person_Responsible: 'LINA', Search_Description: 'RECEPTION AREA REMODEL', Project_Manager: '' },
  { No: 'JOB00020', Description: 'Decorate Conference Room', Bill_to_Customer_No: 'C00070', Status: 'Open', Person_Responsible: 'LINA', Search_Description: 'DECORATE CONFERENCE ROOM', Project_Manager: '' },
  { No: 'JOB00030', Description: 'New Office Furniture', Bill_to_Customer_No: '20000', Status: 'Open', Person_Responsible: 'KATHERINE', Search_Description: 'NEW OFFICE FURNITURE', Project_Manager: '' },
  { No: 'P00001', Description: 'GYM  remodeling', Bill_to_Customer_No: '30000', Status: 'Open', Person_Responsible: 'LINA', Search_Description: 'GYM  REMODELING', Project_Manager: '' },
  { No: 'P00002', Description: 'Fitness Center Making ', Bill_to_Customer_No: '30000', Status: 'Open', Person_Responsible: 'LINA', Search_Description: 'FITNESS CENTER MAKING', Project_Manager: '' },
  { No: 'SOFTWARE WEB DESIGN', Description: 'Software Web Design ', Bill_to_Customer_No: '20000', Status: 'Quote', Person_Responsible: '', Search_Description: 'SOFTWARE WEB DESIGN', Project_Manager: '' },
];

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

/** Map one Business Central job to DocFlow project fields. */
export function mapDynamicsProject(j) {
  const name = clean(j.Description) || clean(j.No);
  const details = [
    'Imported from Microsoft Dynamics 365 Business Central.',
    j.Bill_to_Customer_No && `Bill-to customer ${clean(j.Bill_to_Customer_No)}.`,
    j.Person_Responsible && `Person responsible: ${clean(j.Person_Responsible)}.`,
    j.Project_Manager && `Project manager: ${clean(j.Project_Manager)}.`,
  ].filter(Boolean);
  return {
    code: clean(j.No),
    name,
    client: j.Bill_to_Customer_No ? `Customer ${clean(j.Bill_to_Customer_No)}` : 'Not set in Business Central',
    location: 'Business Central',
    value: null,
    description: details.join(' '),
    progress: 0,
    status: clean(j.Status) || 'Open',
  };
}

/**
 * Create or update the Business Central projects. Existing documents are untouched.
 * New projects get a Head Office site and every HOD and member as a team member.
 */
export async function importDynamicsProjects(prisma, jobs = DYNAMICS_PROJECTS) {
  const people = await prisma.user.findMany({ where: { role: { in: ['HOD', 'MEMBER'] }, active: true }, select: { id: true, title: true } });
  const start = new Date();
  const end = new Date(start.getTime() + 365 * 24 * 3600 * 1000);
  let created = 0;
  let updated = 0;
  for (const job of jobs) {
    const data = mapDynamicsProject(job);
    if (!data.code) continue;
    const existing = await prisma.project.findUnique({ where: { code: data.code } });
    if (existing) {
      await prisma.project.update({ where: { id: existing.id }, data: { name: data.name, client: data.client, description: data.description, status: data.status } });
      updated += 1;
    } else {
      await prisma.project.create({
        data: {
          ...data,
          startDate: start,
          endDate: end,
          sites: { create: [{ name: 'Head Office', city: 'Head Office', state: '', kind: 'HEAD_OFFICE' }] },
          members: { create: people.map((p) => ({ userId: p.id, roleOnProject: p.title })) },
        },
      });
      created += 1;
    }
  }
  return { created, updated };
}
