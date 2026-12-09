import { NextResponse } from 'next/server';
import { getUser, loadDocs, loadPermissions, accessFor } from '@/lib/docflow/server';
import { DEPARTMENTS, FILE_KINDS, STATUS, fileKind } from '@/lib/docflow/constants';
import { isOverdue } from '@/lib/docflow/workflow';

export const dynamic = 'force-dynamic';

// Plain-language file finder. Understands file types, status, department,
// project, dates and "my"; everything else is matched against names.
const KIND_WORDS = {
  PDF: ['pdf', 'pdfs'],
  EXCEL: ['excel', 'xls', 'xlsx', 'csv', 'sheet', 'sheets', 'spreadsheet', 'spreadsheets'],
  WORD: ['word', 'doc', 'docx', 'docs'],
  IMAGE: ['image', 'images', 'photo', 'photos', 'picture', 'pictures', 'jpg', 'jpeg', 'png', 'pic', 'pics'],
  CAD: ['cad', 'dwg', 'dxf', 'autocad'],
  SLIDES: ['ppt', 'pptx', 'powerpoint', 'presentation', 'slides'],
  ARCHIVE: ['zip', 'rar', 'archive'],
};
const STATUS_WORDS = {
  PENDING: ['pending', 'waiting', 'awaiting', 'sent'],
  FINALISED: ['approved', 'approve', 'accepted', 'signed'],
  RETURNED: ['rejected', 'reject', 'returned', 'declined', 'dismissed'],
  DRAFT: ['draft', 'drafts', 'unsent'],
};
const DEPT_WORDS = {
  'Design & Engineering': ['design', 'engineering', 'des'],
  Planning: ['planning', 'pln'],
  Procurement: ['procurement', 'purchase', 'purchasing', 'prc'],
  Production: ['production', 'prd'],
  Quality: ['quality', 'qa', 'qc'],
  Safety: ['safety', 'hse', 'saf'],
  Logistics: ['logistics', 'log', 'transport'],
};
const PROJECT_WORDS = { KMSP: ['kolkata', 'metro', 'kmsp', 'sealdah'], PWB: ['pune', 'warehouse', 'pwb', 'chakan'], BBF: ['bhubaneswar', 'flyover', 'bbf', 'rasulgarh'] };
const TYPE_WORDS = { DESIGN_DRAWING: ['drawing', 'drawings', 'dwgs'], MATERIAL_REQUISITION: ['requisition', 'requisitions', 'mr', 'mrs', 'material', 'materials'] };
const STOP = new Set('a an the of for from to in on at by with and or all any show me find get list give file files document documents doc which that is are was were please can you i want need my mine where what last this week today yesterday month recent latest new sent overdue late'.split(' '));

const findKey = (map, word) => Object.keys(map).find((k) => map[k].includes(word));

export async function GET(req) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 });
  const q = (new URL(req.url).searchParams.get('q') || '').toLowerCase().slice(0, 200);
  const words = q.replace(/[^a-z0-9&\-\s]/g, ' ').split(/\s+/).filter(Boolean);

  const f = { kinds: new Set(), statuses: new Set(), depts: new Set(), projects: new Set(), types: new Set(), overdue: false, mine: false, since: null };
  const free = [];
  const now = Date.now();
  if (/\btoday\b/.test(q)) f.since = now - 24 * 3600e3;
  else if (/\byesterday\b/.test(q)) f.since = now - 48 * 3600e3;
  else if (/\b(this|last|past) week\b|\brecent\b|\blatest\b/.test(q)) f.since = now - 7 * 24 * 3600e3;
  else if (/\b(this|last|past) month\b/.test(q)) f.since = now - 31 * 24 * 3600e3;
  if (/\b(overdue|late|delayed)\b/.test(q)) f.overdue = true;
  if (/\b(my|mine|i uploaded|i sent)\b/.test(q)) f.mine = true;

  for (const w of words) {
    let k;
    if ((k = findKey(KIND_WORDS, w))) f.kinds.add(k);
    else if ((k = findKey(STATUS_WORDS, w)) && w !== 'sent') f.statuses.add(k);
    else if ((k = findKey(DEPT_WORDS, w))) f.depts.add(k);
    else if ((k = findKey(PROJECT_WORDS, w))) f.projects.add(k);
    else if ((k = findKey(TYPE_WORDS, w))) f.types.add(k);
    else if (!STOP.has(w) && w.length > 1) free.push(w);
  }

  const [docs, perms] = await Promise.all([loadDocs(), loadPermissions()]);
  const scored = [];
  for (const d of docs) {
    if (f.kinds.size && !f.kinds.has(fileKind(d.fileName))) continue;
    if (f.statuses.size && !f.statuses.has(d.status === 'FORWARDED' ? 'PENDING' : d.status)) continue;
    // A department matches who uploaded it or who it was sent to.
    if (f.depts.size && !f.depts.has(d.department) && !f.depts.has(d.route?.[0]?.department)) continue;
    if (f.projects.size && !f.projects.has(d.projectCode)) continue;
    if (f.types.size && !f.types.has(d.docType)) continue;
    if (f.overdue && !isOverdue(d)) continue;
    if (f.mine && d.uploadedById !== user.id) continue;
    if (f.since && new Date(d.updatedAt).getTime() < f.since) continue;
    const hay = [d.title, d.docCode, d.fileName, d.uploadedBy, d.meta?.item, d.siteName, d.projectName].join(' ').toLowerCase();
    const hits = free.filter((w) => hay.includes(w)).length;
    if (free.length && hits === 0) continue;
    const locked = accessFor(user, d, perms) === 'NONE';
    scored.push({ d, locked, score: hits * 10 + (locked ? 0 : 5) + new Date(d.updatedAt).getTime() / 1e13 });
  }
  scored.sort((a, b) => b.score - a.score);

  const understood = [
    f.kinds.size && [...f.kinds].map((k) => FILE_KINDS[k].label).join('/') + ' files',
    f.statuses.size && [...f.statuses].map((s) => STATUS[s].label.toLowerCase()).join('/'),
    f.overdue && 'overdue',
    f.depts.size && [...f.depts].map((n) => DEPARTMENTS.find((x) => x.name === n)?.name).join('/'),
    f.projects.size && [...f.projects].join('/'),
    f.mine && 'uploaded by you',
    f.since && 'recent',
    free.length && `matching “${free.join(' ')}”`,
  ].filter(Boolean);

  return NextResponse.json({
    total: scored.length,
    understood,
    results: scored.slice(0, 8).map(({ d, locked }) => ({
      locked,
      id: d.id,
      title: d.title,
      docCode: d.docCode,
      fileName: d.fileName,
      status: d.status,
      department: d.department,
      sentTo: d.route?.[0]?.department || null,
      projectCode: d.projectCode,
      updatedAt: d.updatedAt,
    })),
  });
}
