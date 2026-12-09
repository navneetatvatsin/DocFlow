import { DEPARTMENTS, HOD_DEMO_PASSWORD } from '@/lib/departments';

// Demo accounts created by prisma/seed.mjs. Used by the login screen and the profile switcher.
export const DEMO_PROFILES = [
  {
    name: 'Aarav Sharma',
    email: 'employee@cupdoc.in',
    password: 'emp123',
    role: 'EMPLOYEE',
    subtitle: 'Staff · Finance & Operations · can upload',
  },
  {
    name: 'Priya Nair',
    email: 'viewer@cupdoc.in',
    password: 'view123',
    role: 'VIEWER',
    subtitle: 'Staff · Read-only',
  },
  ...DEPARTMENTS.map((d) => ({
    name: d.hod,
    email: d.hodEmail,
    password: d.hodId === 'usr-admin' ? 'admin123' : HOD_DEMO_PASSWORD,
    role: 'ADMIN',
    subtitle: `HOD · ${d.name}`,
  })),
];
