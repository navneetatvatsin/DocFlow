// Single source of truth for the 10 department vaults and their HODs.
// Shared by server actions, the seed script and the client UI.

export const DEPARTMENTS = [
  { name: 'IT & Compliance', code: 'ITC', hod: 'Navneet Prakash', hodId: 'usr-admin', hodEmail: 'admin@cupdoc.in' },
  { name: 'Finance & Operations', code: 'FIN', hod: 'Meera Krishnan', hodId: 'usr-hod-fin', hodEmail: 'hod.finance@cupdoc.in' },
  { name: 'Human Resources', code: 'HR', hod: 'Ananya Deshmukh', hodId: 'usr-hod-hr', hodEmail: 'hod.hr@cupdoc.in' },
  { name: 'Legal & Governance', code: 'LEG', hod: 'Vikramaditya Rao', hodId: 'usr-hod-legal', hodEmail: 'hod.legal@cupdoc.in' },
  { name: 'Engineering & R&D', code: 'ENG', hod: 'Siddharth Menon', hodId: 'usr-hod-eng', hodEmail: 'hod.eng@cupdoc.in' },
  { name: 'Procurement & Supply Chain', code: 'PRC', hod: 'Rajesh Verma', hodId: 'usr-hod-proc', hodEmail: 'hod.procurement@cupdoc.in' },
  { name: 'Sales & Enterprise Growth', code: 'SLS', hod: 'Priya Sharma', hodId: 'usr-hod-sales', hodEmail: 'hod.sales@cupdoc.in' },
  { name: 'Marketing & Brand Comms', code: 'MKT', hod: 'Rohan Kulkarni', hodId: 'usr-hod-mkt', hodEmail: 'hod.marketing@cupdoc.in' },
  { name: 'Quality Assurance & Audit', code: 'QA', hod: 'Neha Gupta', hodId: 'usr-hod-qa', hodEmail: 'hod.qa@cupdoc.in' },
  { name: 'Customer Success & Support', code: 'CS', hod: 'Amit Joshi', hodId: 'usr-hod-cs', hodEmail: 'hod.cs@cupdoc.in' },
];

export const DEPARTMENT_NAMES = DEPARTMENTS.map((d) => d.name);

export const HOD_DEMO_PASSWORD = 'hod123';

export const DISAPPROVAL_CATEGORIES = [
  'Incomplete Data',
  'Compliance Breach',
  'Invalid Authorization',
  'Incorrect Format / Template',
  'Outdated Version',
  'Wrong Department Vault',
  'Other',
];

export const MIN_DISAPPROVAL_COMMENT = 15;

export const departmentSlug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

export const getDepartment = (name) => DEPARTMENTS.find((d) => d.name === name) || null;
