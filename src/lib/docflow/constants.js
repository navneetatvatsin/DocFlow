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
  GENERAL: { label: 'Document', short: 'DOC', prefix: 'DOC' },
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

// Draft grey, Pending amber, Approved green, Rejected red.
// FORWARDED is kept only so older rows still render.
export const STATUS = {
  DRAFT: { label: 'Draft', tone: 'grey' },
  PENDING: { label: 'Pending', tone: 'amber' },
  FINALISED: { label: 'Approved', tone: 'green' },
  RETURNED: { label: 'Rejected', tone: 'red' },
  FORWARDED: { label: 'Pending', tone: 'amber' },
};
export const STATUS_KEYS = ['DRAFT', 'PENDING', 'FINALISED', 'RETURNED'];

// File kinds for filtering, worked out from the file extension.
export const FILE_KINDS = {
  PDF: { label: 'PDF', ext: ['pdf'] },
  EXCEL: { label: 'Excel', ext: ['xls', 'xlsx', 'xlsm', 'csv', 'ods'] },
  WORD: { label: 'Word', ext: ['doc', 'docx', 'odt', 'rtf', 'txt'] },
  IMAGE: { label: 'Image', ext: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'heic', 'tif', 'tiff'] },
  CAD: { label: 'CAD', ext: ['dwg', 'dxf', 'rvt', 'ifc', 'skp'] },
  SLIDES: { label: 'PowerPoint', ext: ['ppt', 'pptx', 'odp'] },
  ARCHIVE: { label: 'Zip', ext: ['zip', 'rar', '7z'] },
};
export function fileKind(fileName = '') {
  const ext = String(fileName).split('.').pop().toLowerCase();
  for (const [k, v] of Object.entries(FILE_KINDS)) if (v.ext.includes(ext)) return k;
  return 'OTHER';
}
export const fileExt = (fileName = '') => (String(fileName).includes('.') ? String(fileName).split('.').pop().toUpperCase() : 'FILE');
export const IN_FLIGHT = ['PENDING', 'FORWARDED'];
/** Deleted documents stay in Recently deleted for this many days. */
export const TRASH_DAYS = 30;

/** Who may delete / restore a document: Admin, the person who uploaded it, or a HOD whose department it was sent to or that owns it. */
export function canManageTrash(user, doc) {
  if (user.role === 'ADMIN') return true;
  if (doc.uploadedById === user.id) return true;
  if (user.role !== 'HOD') return false;
  const meta = doc.meta && typeof doc.meta === 'object' ? doc.meta : {};
  return user.department === doc.route?.[0]?.department || user.department === doc.department || (meta.involved || []).includes(user.department);
}

export const ROLE_LABEL = { ADMIN: 'Admin', HOD: 'HOD', MEMBER: 'Member' };

export const DEMO_PASSWORD = 'demo123';

// One-click "Login as…" cards. These accounts are created by the seed.
// Every demo account. All use DEMO_PASSWORD. Shown on the login screen.
export const DEMO_LOGINS = [
  { email: 'admin@docflow.demo', name: 'Navneet Prakash', role: 'ADMIN', department: 'Administration' },
  { email: 'hod.design@docflow.demo', name: 'Ananya Iyer', role: 'HOD', department: 'Design & Engineering' },
  { email: 'hod.planning@docflow.demo', name: 'Rajesh Kumar', role: 'HOD', department: 'Planning' },
  { email: 'hod.procurement@docflow.demo', name: 'Suresh Reddy', role: 'HOD', department: 'Procurement' },
  { email: 'hod.production@docflow.demo', name: 'Arjun Singh', role: 'HOD', department: 'Production' },
  { email: 'hod.quality@docflow.demo', name: 'Kavita Nair', role: 'HOD', department: 'Quality' },
  { email: 'hod.safety@docflow.demo', name: 'Mohammed Irfan', role: 'HOD', department: 'Safety' },
  { email: 'hod.logistics@docflow.demo', name: 'Deepak Chauhan', role: 'HOD', department: 'Logistics' },
  { email: 'design.member@docflow.demo', name: 'Rohit Bansal', role: 'MEMBER', department: 'Design & Engineering' },
  { email: 'design.member2@docflow.demo', name: 'Sneha Kulkarni', role: 'MEMBER', department: 'Design & Engineering' },
  { email: 'planning.member@docflow.demo', name: 'Neha Joshi', role: 'MEMBER', department: 'Planning' },
  { email: 'procurement.member@docflow.demo', name: 'Pooja Menon', role: 'MEMBER', department: 'Procurement' },
  { email: 'production.member@docflow.demo', name: 'Sanjay Patil', role: 'MEMBER', department: 'Production' },
  { email: 'production.member2@docflow.demo', name: 'Imran Shaikh', role: 'MEMBER', department: 'Production' },
  { email: 'quality.member@docflow.demo', name: 'Farhan Qureshi', role: 'MEMBER', department: 'Quality' },
  { email: 'safety.member@docflow.demo', name: 'Lakshmi Pillai', role: 'MEMBER', department: 'Safety' },
  { email: 'logistics.member@docflow.demo', name: 'Manoj Yadav', role: 'MEMBER', department: 'Logistics' },
];
