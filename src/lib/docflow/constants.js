// Shared by server and client. Keep this file free of server-only imports.

export const DEPARTMENTS = [
  { name: 'Design & Engineering', code: 'DES', color: '#2563eb' },
  { name: 'Planning', code: 'PLN', color: '#7c3aed' },
  { name: 'Procurement', code: 'PRC', color: '#0891b2' },
  { name: 'Production', code: 'PRD', color: '#ea580c' },
  { name: 'Quality', code: 'QA', color: '#16a34a' },
  { name: 'Safety', code: 'SAF', color: '#dc2626' },
  { name: 'Logistics', code: 'LOG', color: '#ca8a04' },
];

export const DEPARTMENT_NAMES = DEPARTMENTS.map((d) => d.name);
export const deptMeta = (name) => DEPARTMENTS.find((d) => d.name === name) || { name, code: '—', color: '#64748b' };

export const DOC_TYPES = {
  DESIGN_DRAWING: { label: 'Design Drawing', short: 'DWG', prefix: 'DWG' },
  MATERIAL_REQUISITION: { label: 'Material Requisition', short: 'MR', prefix: 'MR' },
};

export const DEFAULT_WORKFLOWS = {
  DESIGN_DRAWING: [
    { department: 'Design & Engineering', slaHours: 48, mode: 'APPROVAL' },
    { department: 'Planning', slaHours: 48, mode: 'APPROVAL' },
    { department: 'Quality', slaHours: 48, mode: 'APPROVAL' },
    { department: 'Production', slaHours: 48, mode: 'APPROVAL' },
  ],
  MATERIAL_REQUISITION: [
    { department: 'Production', slaHours: 24, mode: 'APPROVAL' },
    { department: 'Planning', slaHours: 48, mode: 'APPROVAL' },
    { department: 'Procurement', slaHours: 48, mode: 'APPROVAL' },
    { department: 'Logistics', slaHours: 48, mode: 'APPROVAL' },
    { department: 'Safety', slaHours: 48, mode: 'INFO' },
  ],
};

// Status colours follow the brief: Draft grey, Pending amber, Finalised green,
// Forwarded blue, Returned red.
export const STATUS = {
  DRAFT: { label: 'Draft', tone: 'grey' },
  PENDING: { label: 'Pending', tone: 'amber' },
  FORWARDED: { label: 'Forwarded', tone: 'blue' },
  FINALISED: { label: 'Finalised', tone: 'green' },
  RETURNED: { label: 'Returned', tone: 'red' },
};
export const STATUS_KEYS = Object.keys(STATUS);
export const IN_FLIGHT = ['PENDING', 'FORWARDED'];

export const ROLE_LABEL = { ADMIN: 'Admin', HOD: 'HOD', MEMBER: 'Member' };

export const DEMO_PASSWORD = 'demo123';

// One-click "Login as…" cards. These accounts are created by the seed.
export const DEMO_LOGINS = [
  { email: 'admin@apexinfra.example', name: 'Vikram Malhotra', role: 'ADMIN', department: 'Administration', blurb: 'Users, permissions & workflows' },
  { email: 'hod.design@apexinfra.example', name: 'Ananya Iyer', role: 'HOD', department: 'Design & Engineering', blurb: 'Finalises drawings' },
  { email: 'hod.planning@apexinfra.example', name: 'Rajesh Kumar', role: 'HOD', department: 'Planning', blurb: 'Second step on every chain' },
  { email: 'hod.production@apexinfra.example', name: 'Arjun Singh', role: 'HOD', department: 'Production', blurb: 'Raises material requisitions' },
  { email: 'hod.procurement@apexinfra.example', name: 'Suresh Reddy', role: 'HOD', department: 'Procurement', blurb: 'Approves purchases' },
  { email: 'hod.quality@apexinfra.example', name: 'Kavita Nair', role: 'HOD', department: 'Quality', blurb: 'Quality gate on drawings' },
  { email: 'design.member@apexinfra.example', name: 'Rohit Bansal', role: 'MEMBER', department: 'Design & Engineering', blurb: 'Uploads & revises drawings' },
  { email: 'procurement.member@apexinfra.example', name: 'Pooja Menon', role: 'MEMBER', department: 'Procurement', blurb: 'Limited to own department' },
  { email: 'production.member@apexinfra.example', name: 'Sanjay Patil', role: 'MEMBER', department: 'Production', blurb: 'Site engineer, Pune' },
];
