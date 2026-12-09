'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  FolderOpen,
  ShieldCheck,
  UserRound,
  CheckSquare,
  Trash2,
  Activity,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  UploadCloud,
  LayoutGrid,
  List,
  SlidersHorizontal,
  ArrowUpDown,
  ThumbsUp,
  ThumbsDown,
  Download,
  RotateCcw,
  X,
  MessageSquareWarning,
  ArrowRight,
  HardDrive,
  Lock,
  Inbox,
  Loader2,
  Check,
  Clock,
  CircleAlert,
  CircleCheck,
} from 'lucide-react';
import { CupDocAssistant } from './CupDocAssistant';
import { AuthScreen } from './AuthScreen';
import { NotificationBell, useClickOutside } from './NotificationBell';
import { ProfileSwitcher } from './ProfileSwitcher';
import { UploadModal } from './UploadModal';
import { DisapproveModal } from './DisapproveModal';
import { DocumentDrawer } from './DocumentDrawer';
import { BrandMark, FileGlyph, StatusBadge, Avatar, Toasts, FILE_META, formatBytes, formatDate, timeAgo } from './ui';
import { DEPARTMENTS, DEPARTMENT_NAMES, getDepartment } from '@/lib/departments';
import {
  registerUploadedDocument,
  deleteDocument,
  restoreDocument,
  reviewDocument,
  markNotificationsRead,
} from '@/lib/cupdoc-actions';

const MAX_FILE_SIZE_BYTES = 500 * 1024 * 1024;
const STORAGE_QUOTA = 1024 * 1024 * 1024;

const STATUS_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING_REVIEW', label: 'Pending' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Disapproved' },
];

const SORTS = [
  { key: 'uploadedAtFull:desc', label: 'Newest first' },
  { key: 'uploadedAtFull:asc', label: 'Oldest first' },
  { key: 'fileName:asc', label: 'Name A–Z' },
  { key: 'sizeBytes:desc', label: 'Largest first' },
];

/** Server actions return { ok: false, error } for expected failures. */
const unwrap = (res) => {
  if (res && res.ok === false) throw new Error(res.error);
  return res;
};

export default function CupDocApp({ initialData }) {
  const currentUser = initialData?.session || null;
  if (!currentUser) return <AuthScreen />;
  return <Workspace initialData={initialData} currentUser={currentUser} />;
}

function Workspace({ initialData, currentUser }) {
  const router = useRouter();
  const folders = initialData.folders || [];
  const documents = initialData.documents || [];
  const tasks = initialData.tasks || [];
  const auditLogs = initialData.auditLogs || [];
  const notifications = initialData.notifications || [];

  const hodDept = currentUser.hodDepartment;
  const isAdmin = currentUser.role === 'ADMIN';
  const canUpload = currentUser.role === 'ADMIN' || currentUser.role === 'EMPLOYEE';

  // ── UI state ────────────────────────────────────────────────────────────
  const [collapsed, setCollapsed] = useState(false);
  const [layout, setLayout] = useState('table');
  const [view, setView] = useState(hodDept ? 'REVIEW' : 'ALL');
  const [deptFilter, setDeptFilter] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [uploadedFrom, setUploadedFrom] = useState('');
  const [uploadedTo, setUploadedTo] = useState('');
  const [sort, setSort] = useState(SORTS[0].key);
  const [selectedIds, setSelectedIds] = useState([]);
  const [inspectedId, setInspectedId] = useState(null);
  const [disapproveId, setDisapproveId] = useState(null);
  const [upload, setUpload] = useState({ open: false, files: null, department: '', task: null });
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const searchRef = useRef(null);
  const [today, setToday] = useState('');

  useEffect(() => {
    setToday(new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
    // Press "/" anywhere to jump to search.
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) && !e.target?.isContentEditable) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setCollapsed(localStorage.getItem('cupdoc.sidebar') === 'collapsed');
    setLayout(localStorage.getItem('cupdoc.layout') || 'table');
  }, []);
  useEffect(() => localStorage.setItem('cupdoc.sidebar', collapsed ? 'collapsed' : 'open'), [collapsed]);
  useEffect(() => localStorage.setItem('cupdoc.layout', layout), [layout]);

  const toast = useCallback((text, type = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-3), { id, text, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);

  // ── Derived data ────────────────────────────────────────────────────────
  const activeDocs = useMemo(() => documents.filter((d) => !d.deletedAt), [documents]);
  const deletedDocs = useMemo(() => documents.filter((d) => d.deletedAt), [documents]);
  const reviewQueue = useMemo(
    () => (hodDept ? activeDocs.filter((d) => d.department === hodDept && d.status === 'PENDING_REVIEW') : []),
    [activeDocs, hodDept]
  );
  const myDocs = useMemo(() => activeDocs.filter((d) => d.uploadedById === currentUser.id), [activeDocs, currentUser.id]);
  const myRejected = useMemo(() => myDocs.filter((d) => d.status === 'REJECTED'), [myDocs]);
  const unreadRejections = useMemo(
    () => notifications.filter((n) => !n.read && n.type === 'DOC_REJECTED'),
    [notifications]
  );
  const pendingByDept = useMemo(() => {
    const map = {};
    for (const d of activeDocs) if (d.status === 'PENDING_REVIEW') map[d.department] = (map[d.department] || 0) + 1;
    return map;
  }, [activeDocs]);
  const storageUsed = useMemo(() => activeDocs.reduce((a, d) => a + d.sizeBytes, 0), [activeDocs]);
  const incompleteTasks = tasks.filter((t) => t.status !== 'COMPLETED').length;

  const reviewState = useCallback(
    (doc) => {
      const dept = getDepartment(doc.department);
      const owner = dept ? `${dept.hod} (HOD, ${dept.name})` : 'the department HOD';
      if (doc.deletedAt) return { canReview: false, reason: 'Restore this document before reviewing it.' };
      if (!hodDept) return { canReview: false, reason: `Only ${owner} can approve or disapprove this document.` };
      if (doc.department !== hodDept)
        return {
          canReview: false,
          reason: `This is in the ${doc.department || 'unassigned'} vault. You review ${hodDept} only. ${owner} decides this one.`,
        };
      if (doc.status !== 'PENDING_REVIEW') return { canReview: false, reason: 'Already decided.' };
      return { canReview: true, reason: '' };
    },
    [hodDept]
  );

  const baseDocs =
    view === 'REVIEW' ? reviewQueue : view === 'MINE' ? myDocs : view === 'DELETED' ? deletedDocs : activeDocs;

  const scopedDocs = useMemo(
    () => (deptFilter && view !== 'REVIEW' ? baseDocs.filter((d) => d.department === deptFilter) : baseDocs),
    [baseDocs, deptFilter, view]
  );

  const visibleDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const [field, dir] = sort.split(':');
    return scopedDocs
      .filter((d) => (statusFilter === 'ALL' || view === 'REVIEW' ? true : d.status === statusFilter))
      .filter((d) => (categories.length ? categories.includes(d.category) : true))
      .filter((d) => (uploadedFrom ? d.uploadedAt >= uploadedFrom : true))
      .filter((d) => (uploadedTo ? d.uploadedAt <= uploadedTo : true))
      .filter((d) =>
        !q
          ? true
          : [d.fileName, d.docCode, d.uploadedBy, d.department || ''].some((v) => v.toLowerCase().includes(q))
      )
      .sort((a, b) => {
        const x = a[field] ?? '';
        const y = b[field] ?? '';
        const cmp = typeof x === 'number' ? x - y : String(x).localeCompare(String(y));
        return dir === 'asc' ? cmp : -cmp;
      });
  }, [scopedDocs, statusFilter, categories, uploadedFrom, uploadedTo, search, sort, view]);

  const stats = useMemo(
    () => ({
      total: scopedDocs.length,
      pending: scopedDocs.filter((d) => d.status === 'PENDING_REVIEW').length,
      approved: scopedDocs.filter((d) => d.status === 'APPROVED').length,
      rejected: scopedDocs.filter((d) => d.status === 'REJECTED').length,
    }),
    [scopedDocs]
  );

  const inspectedDoc = documents.find((d) => d.id === inspectedId) || null;
  const disapproveDoc = documents.find((d) => d.id === disapproveId) || null;
  const activeFilterCount = categories.length + (uploadedFrom ? 1 : 0) + (uploadedTo ? 1 : 0);

  // Drop selection entries that are no longer visible
  useEffect(() => {
    setSelectedIds((ids) => {
      const next = ids.filter((id) => visibleDocs.some((d) => d.id === id));
      return next.length === ids.length ? ids : next;
    });
  }, [visibleDocs]);

  // ── Navigation ──────────────────────────────────────────────────────────
  const go = (nextView, opts = {}) => {
    setView(nextView);
    setDeptFilter(opts.dept ?? null);
    setStatusFilter(opts.status ?? 'ALL');
    setSelectedIds([]);
  };

  // ── Actions ─────────────────────────────────────────────────────────────
  const openUpload = (opts = {}) => {
    if (!canUpload) return;
    const fallbackDept = deptFilter || (DEPARTMENT_NAMES.includes(currentUser.department) ? currentUser.department : '');
    setUpload({ open: true, files: opts.files || null, department: opts.department ?? fallbackDept, task: opts.task || null });
  };

  const handleUpload = async (files, department, taskId, onProgress) => {
    let done = 0;
    for (const file of files) {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `Failed to upload ${file.name}`);
      unwrap(
        await registerUploadedDocument({
          fileName: json.fileName,
          mimeType: json.mimeType,
          category: json.category,
          sizeBytes: json.sizeBytes,
          storageKey: json.storageKey,
          checksum: json.checksum,
          targetDepartment: department,
          taskId: done === 0 && taskId ? taskId : undefined,
        })
      );
      done += 1;
      onProgress(done);
    }
    const hod = getDepartment(department)?.hod;
    toast(
      `${done === 1 ? `"${files[0].name}"` : `${done} files`} submitted to ${department}. Waiting for ${hod}'s review.`
    );
    if (view === 'REVIEW' && department !== hodDept) go('MINE');
    router.refresh();
  };

  const approve = async (doc) => {
    setBusyId(doc.id);
    try {
      unwrap(await reviewDocument(doc.id, { decision: 'APPROVED' }));
      toast(`Approved ${doc.docCode}. ${doc.uploadedBy} has been notified.`);
      router.refresh();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const submitDisapproval = async (payload) => {
    const doc = disapproveDoc;
    unwrap(await reviewDocument(doc.id, payload));
    setDisapproveId(null);
    toast(`Disapproved ${doc.docCode}. ${doc.uploadedBy} has been notified with your feedback.`);
    router.refresh();
  };

  const runBulk = async (ids, fn, successText) => {
    setBulkBusy(true);
    try {
      for (const id of ids) await fn(id);
      setSelectedIds([]);
      if (ids.includes(inspectedId)) setInspectedId(null);
      toast(successText(ids.length));
      router.refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setBulkBusy(false);
    }
  };
  const moveToDeleted = (ids) => runBulk(ids, (id) => deleteDocument(id, false), (n) => `Moved ${n} item(s) to Recently Deleted.`);
  const restore = (ids) => runBulk(ids, (id) => restoreDocument(id), (n) => `Restored ${n} document(s).`);
  const purge = (ids) => runBulk(ids, (id) => deleteDocument(id, true), (n) => `Permanently deleted ${n} item(s).`);

  const markRead = async (ids) => {
    await markNotificationsRead(ids);
    router.refresh();
  };

  const openDocById = (id) => {
    const doc = documents.find((d) => d.id === id);
    if (!doc) return toast('That document is no longer available.', 'error');
    setInspectedId(id);
  };

  const switchProfile = async (email, password) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast(data.error || 'Could not switch profile.', 'error');
      return false;
    }
    window.location.reload();
    return true;
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.reload();
  };

  // ── Page meta ───────────────────────────────────────────────────────────
  const pageMeta = {
    ALL: {
      title: deptFilter || 'All documents',
      subtitle: deptFilter
        ? `Department vault · reviewed only by ${getDepartment(deptFilter)?.hod}`
        : 'Every document across the 10 department vaults.',
    },
    REVIEW: { title: 'Review queue', subtitle: `Documents waiting for your decision as HOD of ${hodDept}.` },
    MINE: { title: 'My uploads', subtitle: 'Track the review status of everything you have submitted.' },
    DELETED: {
      title: 'Recently deleted',
      subtitle: isAdmin ? 'Restore documents or delete them permanently.' : 'Only a HOD can restore or permanently delete these.',
    },
    TASKS: { title: 'Compliance tasks', subtitle: 'Required deliverables and their due dates.' },
    AUDIT: { title: 'Audit trail', subtitle: 'Uploads, reviews, deletions and restores, newest first.' },
  }[view];

  const isDocView = ['ALL', 'REVIEW', 'MINE', 'DELETED'].includes(view);
  const showBanner = !bannerDismissed && (unreadRejections.length > 0 || myRejected.length > 0);
  const latestRejection = unreadRejections[0] || null;
  const selectable = view === 'DELETED' ? isAdmin : canUpload && view !== 'REVIEW';

  // ── Drag & drop anywhere ────────────────────────────────────────────────
  const dragProps = canUpload
    ? {
        onDragEnter: (e) => {
          if (!e.dataTransfer?.types?.includes('Files') || upload.open) return;
          dragDepth.current += 1;
          setDragging(true);
        },
        onDragOver: (e) => e.preventDefault(),
        onDragLeave: () => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragging(false);
        },
        onDrop: (e) => {
          e.preventDefault();
          dragDepth.current = 0;
          setDragging(false);
          if (!upload.open && e.dataTransfer.files?.length) openUpload({ files: e.dataTransfer.files });
        },
      }
    : {};

  return (
    <div className="flex h-screen overflow-hidden bg-stone-50" {...dragProps}>
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center bg-stone-900/30 backdrop-blur-[2px] animate-fade-in">
          <div className="rounded-md border-2 border-dashed border-stone-400 bg-paper px-12 py-9 text-center shadow-panel">
            <UploadCloud className="mx-auto mb-2 h-7 w-7 text-stone-500" />
            <p className="font-heading text-[15px] font-semibold text-stone-900">Drop to submit for review</p>
            <p className="mt-1 text-xs text-stone-500">You&apos;ll choose the department vault next.</p>
          </div>
        </div>
      )}

      {/* ── Sidebar ─────────────────────────────────────────────────────── */}
      <aside
        className={`flex shrink-0 flex-col border-r border-stone-200 bg-[#f1ede4] transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[68px]' : 'w-[264px]'
        }`}
      >
        <div className={`flex h-16 items-center border-b border-stone-300/60 ${collapsed ? 'justify-center' : 'gap-2.5 px-5'}`}>
          <BrandMark size="sm" />
          {!collapsed && (
            <p className="text-[16px] font-semibold leading-none tracking-tight text-ink">CupDoc</p>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4">
          <div className="space-y-0.5">
            {hodDept && (
              <NavItem
                icon={ShieldCheck}
                label="Review queue"
                count={reviewQueue.length}
                countTone="amber"
                active={view === 'REVIEW'}
                collapsed={collapsed}
                onClick={() => go('REVIEW')}
              />
            )}
            <NavItem
              icon={FolderOpen}
              label="All documents"
              count={activeDocs.length}
              active={view === 'ALL' && !deptFilter}
              collapsed={collapsed}
              onClick={() => go('ALL')}
            />
            {canUpload && (
              <NavItem
                icon={UserRound}
                label="My uploads"
                count={myRejected.length || null}
                countTone="rose"
                active={view === 'MINE'}
                collapsed={collapsed}
                onClick={() => go('MINE')}
              />
            )}
            <NavItem
              icon={CheckSquare}
              label="Compliance tasks"
              count={incompleteTasks || null}
              active={view === 'TASKS'}
              collapsed={collapsed}
              onClick={() => go('TASKS')}
            />
            <NavItem
              icon={Trash2}
              label="Recently deleted"
              count={deletedDocs.length || null}
              active={view === 'DELETED'}
              collapsed={collapsed}
              onClick={() => go('DELETED')}
            />
            {isAdmin && (
              <NavItem
                icon={Activity}
                label="Audit trail"
                active={view === 'AUDIT'}
                collapsed={collapsed}
                onClick={() => go('AUDIT')}
              />
            )}
          </div>

          <div className="mt-6">
            {!collapsed ? (
              <p className="eyebrow mb-2 px-2.5">Department vaults</p>
            ) : (
              <div className="mx-auto mb-2 h-px w-6 bg-stone-300" />
            )}
            <div className="space-y-0.5">
              {DEPARTMENTS.map((d) => {
                const active = view === 'ALL' && deptFilter === d.name;
                const pending = pendingByDept[d.name] || 0;
                const mine = hodDept === d.name;
                return (
                  <button
                    key={d.name}
                    onClick={() => go('ALL', { dept: d.name })}
                    title={collapsed ? `${d.name} · HOD ${d.hod}` : `HOD: ${d.hod}`}
                    className={`group relative flex w-full items-center rounded-[4px] text-left transition-colors duration-150 cursor-pointer ${
                      collapsed ? 'justify-center py-1.5' : 'gap-2.5 px-2.5 py-[5px]'
                    } ${active ? 'bg-white text-ink shadow-soft' : 'text-stone-600 hover:text-ink'}`}
                  >
                    {active && !collapsed && <span className="absolute -left-3 bottom-1 top-1 w-[2px] rounded-r bg-accent-700" />}
                    <span className={`num w-8 shrink-0 font-mono text-[10px] ${active || mine ? 'text-accent-700' : 'text-stone-400'}`}>
                      {d.code}
                    </span>
                    {!collapsed && (
                      <>
                        <span className={`min-w-0 flex-1 truncate text-[13px] ${active ? 'font-medium' : ''}`}>
                          {d.name}
                          {mine && <span className="ml-1 text-[11px] text-accent-700">· yours</span>}
                        </span>
                        {pending > 0 && (
                          <span className="num text-[11px] text-[#9a6418]" title={`${pending} pending review`}>
                            {pending}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        <div className="border-t border-stone-300/60 p-3">
          {!collapsed ? (
            <div className="px-2.5 py-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-600">Storage</span>
                <span className="num text-stone-500">{Math.round((storageUsed / STORAGE_QUOTA) * 100)}%</span>
              </div>
              <div className="mt-1.5 h-[3px] overflow-hidden bg-stone-300/70">
                <div
                  className="h-full bg-ink transition-[width] duration-500"
                  style={{ width: `${Math.min(100, (storageUsed / STORAGE_QUOTA) * 100)}%` }}
                />
              </div>
              <p className="num mt-1.5 text-[11px] text-stone-500">
                {formatBytes(storageUsed)} of {formatBytes(STORAGE_QUOTA)}
              </p>
            </div>
          ) : null}
          <button
            onClick={() => setCollapsed((c) => !c)}
            className={`btn-ghost mt-2 w-full text-xs ${collapsed ? 'px-0' : 'justify-start'}`}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            {!collapsed && 'Collapse'}
          </button>
        </div>
      </aside>

      {/* ── Main column ─────────────────────────────────────────────────── */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-4 border-b border-stone-200 bg-paper px-8">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, CUP-ID, uploader or vault…"
              ref={searchRef}
              className="input border-stone-200 bg-white pl-9 pr-9"
            />
            {!search && (
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-stone-300 px-1.5 font-mono text-[10px] text-stone-400">
                /
              </kbd>
            )}
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2.5">
            {canUpload ? (
              <button className="btn-primary" onClick={() => openUpload()}>
                <UploadCloud className="h-4 w-4" /> Upload
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-stone-100 px-2.5 py-1.5 text-xs font-medium text-stone-600">
                <Lock className="h-3.5 w-3.5" /> Read-only
              </span>
            )}
            <NotificationBell notifications={notifications} onOpenDoc={openDocById} onMarkRead={markRead} />
            <ProfileSwitcher currentUser={currentUser} onSwitch={switchProfile} onLogout={logout} />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1320px] space-y-6 px-8 py-8">
            {/* Action-required banner for uploaders with disapproved docs */}
            {showBanner && (
              <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-gradient-to-r from-rose-50 to-white p-4 animate-rise-in">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
                  <MessageSquareWarning className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-rose-900">
                    Action required: {myRejected.length || unreadRejections.length} of your document
                    {(myRejected.length || unreadRejections.length) > 1 ? 's were' : ' was'} disapproved
                  </p>
                  {latestRejection ? (
                    <p className="mt-0.5 truncate text-xs text-rose-800/80">
                      Latest: <span className="font-medium">{latestRejection.title.replace('Disapproved: ', '')}</span>
                      {latestRejection.category && <> · {latestRejection.category}</>}
                      {latestRejection.comment && <> · “{latestRejection.comment}”</>}
                    </p>
                  ) : (
                    <p className="mt-0.5 text-xs text-rose-800/80">Read the HOD feedback, fix the issue and resubmit.</p>
                  )}
                </div>
                <button
                  className="btn bg-rose-600 px-3 py-1.5 text-xs text-white hover:bg-rose-700"
                  onClick={() => {
                    go('MINE', { status: 'REJECTED' });
                    if (unreadRejections.length) markRead(unreadRejections.map((n) => n.id));
                  }}
                >
                  View feedback <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setBannerDismissed(true)}
                  className="rounded p-1 text-rose-400 hover:text-rose-700 cursor-pointer"
                  aria-label="Dismiss"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Page header */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[12px] text-stone-500">{today}</p>
                <h1 className="mt-0.5 text-[22px] font-semibold leading-tight tracking-tight text-ink">
                  {pageMeta.title}
                </h1>
                <p className="mt-1 max-w-xl text-[13px] text-stone-600">{pageMeta.subtitle}</p>
              </div>
              {deptFilter && view === 'ALL' && canUpload && (
                <button className="btn-outline" onClick={() => openUpload({ department: deptFilter })}>
                  <UploadCloud className="h-4 w-4" /> Submit to this vault
                </button>
              )}
            </div>

            {isDocView && view !== 'DELETED' && view !== 'REVIEW' && (
              <div className="grid grid-cols-2 border-y border-stone-300 lg:grid-cols-4 lg:divide-x lg:divide-stone-300">
                <StatCard label="Documents" value={stats.total} active={statusFilter === 'ALL'} onClick={() => setStatusFilter('ALL')} />
                <StatCard label="Pending review" value={stats.pending} tone="amber" active={statusFilter === 'PENDING_REVIEW'} onClick={() => setStatusFilter('PENDING_REVIEW')} />
                <StatCard label="Approved" value={stats.approved} tone="emerald" active={statusFilter === 'APPROVED'} onClick={() => setStatusFilter('APPROVED')} />
                <StatCard label="Disapproved" value={stats.rejected} tone="rose" active={statusFilter === 'REJECTED'} onClick={() => setStatusFilter('REJECTED')} />
              </div>
            )}

            {isDocView && (
              <>
                {/* Toolbar */}
                <div className="flex flex-wrap items-center gap-2">
                  {view !== 'REVIEW' && (
                    <div className="mr-2 inline-flex gap-4 text-[13px]">
                      {STATUS_TABS.map((t) => (
                        <button
                          key={t.key}
                          onClick={() => setStatusFilter(t.key)}
                          className={`border-b-2 pb-1 transition-colors duration-150 cursor-pointer ${
                            statusFilter === t.key
                              ? 'border-ink font-medium text-ink'
                              : 'border-transparent text-stone-500 hover:text-ink'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <FilterPopover
                    count={activeFilterCount}
                    categories={categories}
                    setCategories={setCategories}
                    uploadedFrom={uploadedFrom}
                    setUploadedFrom={setUploadedFrom}
                    uploadedTo={uploadedTo}
                    setUploadedTo={setUploadedTo}
                  />

                  {deptFilter && view !== 'REVIEW' && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white py-1 pl-2.5 pr-1 text-xs font-medium text-stone-700 shadow-soft">
                      {deptFilter}
                      <button onClick={() => setDeptFilter(null)} className="rounded p-0.5 text-stone-400 hover:text-stone-700 cursor-pointer" aria-label="Clear vault filter">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  )}

                  <div className="ml-auto flex items-center gap-2">
                    <span className="num text-xs text-stone-500">
                      {visibleDocs.length} of {scopedDocs.length}
                    </span>
                    <label className="relative">
                      <ArrowUpDown className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                      <select
                        value={sort}
                        onChange={(e) => setSort(e.target.value)}
                        className="cursor-pointer appearance-none rounded-lg border border-stone-200 bg-white py-1.5 pl-8 pr-3 text-xs font-medium text-stone-700 shadow-soft focus:outline-none"
                      >
                        {SORTS.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="inline-flex rounded-lg border border-stone-200 bg-white p-0.5 shadow-soft">
                      {[
                        ['table', List, 'Table view'],
                        ['grid', LayoutGrid, 'Grid view'],
                      ].map(([key, Icon, label]) => (
                        <button
                          key={key}
                          onClick={() => setLayout(key)}
                          aria-label={label}
                          title={label}
                          className={`rounded-md p-1.5 transition-colors duration-150 cursor-pointer ${
                            layout === key ? 'bg-stone-200 text-ink' : 'text-stone-500 hover:text-ink'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {visibleDocs.length === 0 ? (
                  <EmptyState view={view} hasFilters={Boolean(search || activeFilterCount || statusFilter !== 'ALL')} canUpload={canUpload} onUpload={() => openUpload()} />
                ) : layout === 'grid' ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {visibleDocs.map((doc) => (
                      <DocCard
                        key={doc.id}
                        doc={doc}
                        me={currentUser.id}
                        review={reviewState(doc)}
                        busy={busyId === doc.id}
                        onOpen={() => setInspectedId(doc.id)}
                        onApprove={() => approve(doc)}
                        onDisapprove={() => setDisapproveId(doc.id)}
                      />
                    ))}
                  </div>
                ) : (
                  <DocTable
                    docs={visibleDocs}
                    me={currentUser.id}
                    view={view}
                    selectable={selectable}
                    selectedIds={selectedIds}
                    setSelectedIds={setSelectedIds}
                    inspectedId={inspectedId}
                    reviewState={reviewState}
                    busyId={busyId}
                    onOpen={(d) => setInspectedId(d.id)}
                    onApprove={approve}
                    onDisapprove={(d) => setDisapproveId(d.id)}
                  />
                )}
              </>
            )}

            {view === 'TASKS' && (
              <TasksTable
                tasks={tasks}
                folders={folders}
                canUpload={canUpload}
                onFulfil={(task) => {
                  const folderName = folders.find((f) => f.id === task.folderId)?.name;
                  openUpload({ task, department: DEPARTMENT_NAMES.includes(folderName) ? folderName : 'Finance & Operations' });
                }}
              />
            )}

            {view === 'AUDIT' && isAdmin && <AuditTable logs={auditLogs} />}
          </div>
        </main>
      </div>

      {/* Bulk action bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-md border border-stone-800 bg-ink py-2 pl-4 pr-2 text-paper shadow-panel animate-rise-in">
          <span className="num text-[13px] font-medium">{selectedIds.length} selected</span>
          <span className="h-4 w-px bg-white/20" />
          {view === 'DELETED' ? (
            <>
              <button className="btn px-2.5 py-1.5 text-xs text-white hover:bg-white/10" disabled={bulkBusy} onClick={() => restore(selectedIds)}>
                <RotateCcw className="h-3.5 w-3.5" /> Restore
              </button>
              <button className="btn bg-rose-600 px-2.5 py-1.5 text-xs text-white hover:bg-rose-500" disabled={bulkBusy} onClick={() => purge(selectedIds)}>
                <Trash2 className="h-3.5 w-3.5" /> Delete forever
              </button>
            </>
          ) : (
            <button className="btn px-2.5 py-1.5 text-xs text-white hover:bg-white/10" disabled={bulkBusy} onClick={() => moveToDeleted(selectedIds)}>
              {bulkBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Move to Recently deleted
            </button>
          )}
          <button onClick={() => setSelectedIds([])} className="rounded p-1.5 text-white/60 hover:bg-white/10 hover:text-white cursor-pointer" aria-label="Clear selection">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <DocumentDrawer
        doc={inspectedDoc}
        currentUser={currentUser}
        review={inspectedDoc ? reviewState(inspectedDoc) : { canReview: false }}
        busy={Boolean(inspectedDoc && busyId === inspectedDoc.id) || bulkBusy}
        canMoveToDustbin={canUpload}
        isAdmin={isAdmin}
        onClose={() => setInspectedId(null)}
        onApprove={approve}
        onDisapprove={(d) => setDisapproveId(d.id)}
        onDelete={moveToDeleted}
        onRestore={restore}
        onPurge={purge}
        onResubmit={
          canUpload
            ? (d) => {
                setInspectedId(null);
                openUpload({ department: d.department });
              }
            : null
        }
      />

      <DisapproveModal doc={disapproveDoc} onClose={() => setDisapproveId(null)} onSubmit={submitDisapproval} />

      <UploadModal
        open={upload.open}
        initialFiles={upload.files}
        defaultDepartment={upload.department}
        task={upload.task}
        maxBytes={MAX_FILE_SIZE_BYTES}
        onClose={() => setUpload((u) => ({ ...u, open: false }))}
        onUpload={handleUpload}
      />

      <Toasts toasts={toasts} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />

      <CupDocAssistant
        key={currentUser.id}
        documents={activeDocs}
        tasks={tasks}
        folders={folders}
        currentUser={currentUser}
        onOpenDoc={(doc) => setInspectedId(doc.id)}
      />
    </div>
  );
}

// ── Pieces ────────────────────────────────────────────────────────────────

function NavItem({ icon: Icon, label, count, countTone = 'slate', active, collapsed, onClick }) {
  const tones = { slate: 'text-stone-400', amber: 'text-[#9a6418]', rose: 'text-[#9a3b2e]' };
  return (
    <button
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={`relative flex w-full items-center rounded-[4px] text-[13.5px] transition-colors duration-150 cursor-pointer ${
        collapsed ? 'justify-center py-2' : 'gap-2.5 px-2.5 py-1.5'
      } ${active ? 'bg-white font-medium text-ink shadow-soft' : 'text-stone-600 hover:text-ink'}`}
    >
      {active && !collapsed && <span className="absolute -left-3 bottom-1 top-1 w-[2px] rounded-r bg-accent-700" />}
      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-accent-700' : 'text-stone-400'}`} strokeWidth={1.75} />
      {!collapsed && <span className="flex-1 truncate text-left">{label}</span>}
      {count != null && count !== 0 &&
        (collapsed ? (
          <span className={`absolute right-2 top-1.5 h-1.5 w-1.5 rounded-full ${countTone === 'slate' ? 'bg-stone-400' : countTone === 'amber' ? 'bg-amber-600' : 'bg-rose-700'}`} />
        ) : (
          <span className={`num text-[12px] ${tones[countTone]}`}>{count}</span>
        ))}
    </button>
  );
}

function StatCard({ label, value, tone = 'slate', active, onClick }) {
  const ink = { slate: 'text-ink', amber: 'text-[#9a6418]', emerald: 'text-accent-700', rose: 'text-[#9a3b2e]' }[tone];
  return (
    <button
      onClick={onClick}
      className={`group relative px-5 py-3.5 text-left transition-colors duration-150 cursor-pointer ${
        active ? 'bg-white' : 'hover:bg-white/60'
      }`}
    >
      {active && <span className="absolute inset-x-0 -bottom-px h-[2px] bg-ink" />}
      <p className="text-[13px] text-stone-600">{label}</p>
      <p className={`num mt-1 text-[24px] font-semibold leading-none tracking-tight ${ink}`}>{value}</p>
    </button>
  );
}

function FilterPopover({ count, categories, setCategories, uploadedFrom, setUploadedFrom, uploadedTo, setUploadedTo }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false), open);
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className={`btn-outline px-2.5 py-1.5 text-xs ${open ? 'border-stone-300 bg-stone-50' : ''}`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
        {count > 0 && (
          <span className="num text-[11px] text-accent-700">({count})</span>
        )}
      </button>
      {open && (
        <div className="absolute left-0 top-10 z-30 w-[300px] rounded-xl border border-stone-200 bg-white p-4 shadow-panel animate-drop-in">
          <p className="eyebrow mb-2">Format</p>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(FILE_META).map(([key, meta]) => {
              const active = categories.includes(key);
              const Icon = meta.icon;
              return (
                <button
                  key={key}
                  onClick={() => setCategories((prev) => (active ? prev.filter((c) => c !== key) : [...prev, key]))}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                    active ? 'border-ink bg-ink text-paper' : 'border-stone-300 text-stone-600 hover:border-stone-400'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  {meta.label}
                </button>
              );
            })}
          </div>
          <p className="eyebrow mb-2 mt-4">Upload date</p>
          <div className="grid grid-cols-2 gap-2">
            <input type="date" value={uploadedFrom} onChange={(e) => setUploadedFrom(e.target.value)} className="input px-2 py-1.5 text-xs" aria-label="From" />
            <input type="date" value={uploadedTo} onChange={(e) => setUploadedTo(e.target.value)} className="input px-2 py-1.5 text-xs" aria-label="To" />
          </div>
          {count > 0 && (
            <button
              onClick={() => {
                setCategories([]);
                setUploadedFrom('');
                setUploadedTo('');
              }}
              className="mt-4 text-xs font-medium text-stone-500 hover:text-stone-900 cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ReviewButtons({ doc, review, busy, onApprove, onDisapprove, size = 'sm' }) {
  if (doc.status !== 'PENDING_REVIEW' || doc.deletedAt) return null;
  if (!review.canReview) {
    return (
      <span title={review.reason} className="inline-flex items-center gap-1 text-[11px] text-stone-400">
        <Lock className="h-3 w-3" /> HOD only
      </span>
    );
  }
  const pad = size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-xs';
  return (
    <div className="inline-flex items-center gap-1.5">
      <button className={`btn-approve ${pad}`} disabled={busy} onClick={onApprove}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ThumbsUp className="h-3.5 w-3.5" />} Approve
      </button>
      <button className={`btn-reject ${pad}`} disabled={busy} onClick={onDisapprove}>
        <ThumbsDown className="h-3.5 w-3.5" /> Disapprove
      </button>
    </div>
  );
}

function DocTable({ docs, me, view, selectable, selectedIds, setSelectedIds, inspectedId, reviewState, busyId, onOpen, onApprove, onDisapprove }) {
  const allSelected = docs.length > 0 && docs.every((d) => selectedIds.includes(d.id));
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left">
          <thead>
            <tr className="border-b border-stone-300 text-[12px] text-stone-500">
              {selectable && (
                <th className="w-10 py-2.5 pl-4">
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 cursor-pointer rounded border-stone-300 accent-stone-900"
                    checked={allSelected}
                    onChange={(e) => setSelectedIds(e.target.checked ? docs.map((d) => d.id) : [])}
                    aria-label="Select all"
                  />
                </th>
              )}
              <th className="py-2.5 pl-4 pr-3 font-medium">Document</th>
              <th className="px-3 py-2.5 font-medium">Vault</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
              <th className="px-3 py-2.5 font-medium">Uploaded by</th>
              <th className="px-3 py-2.5 text-right font-medium">{view === 'DELETED' ? 'Deleted' : 'Uploaded'}</th>
              <th className="px-3 py-2.5 text-right font-medium">Size</th>
              <th className="py-2.5 pl-3 pr-4 text-right font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {docs.map((doc) => {
              const selected = selectedIds.includes(doc.id);
              const review = reviewState(doc);
              const dept = getDepartment(doc.department);
              return (
                <tr
                  key={doc.id}
                  onClick={() => onOpen(doc)}
                  className={`group cursor-pointer text-[13px] transition-colors duration-100 ${
                    selected ? 'bg-accent-50' : inspectedId === doc.id ? 'bg-[#faf8f3]' : 'hover:bg-[#faf8f3]'
                  }`}
                >
                  {selectable && (
                    <td className="py-3 pl-4" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 cursor-pointer rounded border-stone-300 accent-stone-900"
                        checked={selected}
                        onChange={(e) =>
                          setSelectedIds((prev) => (e.target.checked ? [...prev, doc.id] : prev.filter((id) => id !== doc.id)))
                        }
                        aria-label={`Select ${doc.fileName}`}
                      />
                    </td>
                  )}
                  <td className="py-3 pl-4 pr-3">
                    <div className="flex items-center gap-3">
                      <FileGlyph category={doc.category} />
                      <div className="min-w-0">
                        <p className="max-w-[320px] truncate font-medium text-stone-900">{doc.fileName}</p>
                        <p className="num font-mono text-[11px] text-stone-500">{doc.docCode}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 text-stone-700" title={dept ? `HOD: ${dept.hod}` : undefined}>
                      <span className="num rounded bg-stone-100 px-1 py-px font-mono text-[10px] font-medium text-stone-500">{dept?.code || '—'}</span>
                      <span className="max-w-[160px] truncate">{doc.department || 'Unassigned'}</span>
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col items-start gap-0.5">
                      <StatusBadge status={doc.status} />
                      {doc.status === 'REJECTED' && doc.reviewCategory && (
                        <span className="max-w-[160px] truncate text-[11px] text-rose-700/80">{doc.reviewCategory}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className="inline-flex items-center gap-2 text-stone-700">
                      <Avatar name={doc.uploadedBy} size="sm" />
                      <span className="max-w-[130px] truncate">
                        {doc.uploadedBy}
                        {doc.uploadedById === me && <span className="text-stone-400"> (you)</span>}
                      </span>
                    </span>
                  </td>
                  <td className="num px-3 py-3 text-right text-stone-600">
                    {view === 'DELETED' ? doc.deletedAt : formatDate(doc.uploadedAtFull || doc.uploadedAt)}
                  </td>
                  <td className="num px-3 py-3 text-right text-stone-500">{formatBytes(doc.sizeBytes)}</td>
                  <td className="py-3 pl-3 pr-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1.5">
                      <ReviewButtons
                        doc={doc}
                        review={review}
                        busy={busyId === doc.id}
                        onApprove={() => onApprove(doc)}
                        onDisapprove={() => onDisapprove(doc)}
                      />
                      {!doc.deletedAt && (
                        <a
                          href={`/api/files/${doc.id}`}
                          className="rounded-md p-1.5 text-stone-400 opacity-0 transition-opacity duration-150 hover:bg-stone-100 hover:text-stone-700 group-hover:opacity-100 focus:opacity-100"
                          aria-label={`Download ${doc.fileName}`}
                          title="Download"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DocCard({ doc, me, review, busy, onOpen, onApprove, onDisapprove }) {
  const dept = getDepartment(doc.department);
  return (
    <div
      onClick={onOpen}
      className="card group flex cursor-pointer flex-col p-4 transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:border-stone-300 hover:shadow-lift"
    >
      <div className="flex items-start justify-between gap-2">
        <FileGlyph category={doc.category} size="lg" />
        <StatusBadge status={doc.status} />
      </div>
      <p className="mt-3 line-clamp-2 break-words text-[13px] font-medium leading-snug text-stone-900">{doc.fileName}</p>
      <p className="num mt-0.5 font-mono text-[11px] text-stone-500">{doc.docCode}</p>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-stone-600">
        <span className="num rounded bg-stone-100 px-1 py-px font-mono text-[10px] font-medium text-stone-500">{dept?.code || '—'}</span>
        <span className="truncate">{doc.department || 'Unassigned'}</span>
      </p>
      {doc.status === 'REJECTED' && doc.reviewComment && (
        <p className="mt-2 line-clamp-2 rounded-lg bg-rose-50 px-2 py-1.5 text-[11px] leading-snug text-rose-800">
          <span className="font-semibold">{doc.reviewCategory}:</span> {doc.reviewComment}
        </p>
      )}
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-stone-100 pt-3 text-xs text-stone-500">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Avatar name={doc.uploadedBy} size="sm" />
          <span className="truncate">{doc.uploadedById === me ? 'You' : doc.uploadedBy}</span>
        </span>
        <span className="num shrink-0">
          {timeAgo(doc.uploadedAtFull)} · {formatBytes(doc.sizeBytes)}
        </span>
      </div>
      {review.canReview && (
        <div className="mt-3 flex gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button className="btn-approve flex-1 py-1.5 text-xs" disabled={busy} onClick={onApprove}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ThumbsUp className="h-3.5 w-3.5" />} Approve
          </button>
          <button className="btn-reject flex-1 py-1.5 text-xs" disabled={busy} onClick={onDisapprove}>
            <ThumbsDown className="h-3.5 w-3.5" /> Disapprove
          </button>
        </div>
      )}
    </div>
  );
}

function EmptyState({ view, hasFilters, canUpload, onUpload }) {
  const copy = hasFilters
    ? { icon: Search, title: 'No matching documents', body: 'Try a different search or clear your filters.' }
    : view === 'REVIEW'
      ? { icon: Check, title: 'You’re all caught up', body: 'Nothing is waiting for your review right now.' }
      : view === 'DELETED'
        ? { icon: Trash2, title: 'Nothing here', body: 'Deleted documents will show up here.' }
        : view === 'MINE'
          ? { icon: Inbox, title: 'No uploads yet', body: 'Submit a document to any department vault to start a review.' }
          : { icon: Inbox, title: 'This vault is empty', body: 'Be the first to submit a document here.' };
  const Icon = copy.icon;
  return (
    <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
      <Icon className="h-6 w-6 text-stone-300" strokeWidth={1.5} />
      <p className="mt-3 text-[15px] font-semibold text-ink">{copy.title}</p>
      <p className="mt-1 max-w-xs text-[13px] text-stone-500">{copy.body}</p>
      {canUpload && !hasFilters && (view === 'MINE' || view === 'ALL') && (
        <button className="btn-primary mt-4" onClick={onUpload}>
          <UploadCloud className="h-4 w-4" /> Upload document
        </button>
      )}
    </div>
  );
}

function TasksTable({ tasks, folders, canUpload, onFulfil }) {
  if (!tasks.length) {
    return (
      <div className="card px-6 py-16 text-center text-sm text-stone-500">No compliance tasks are assigned.</div>
    );
  }
  const statusChip = (t) =>
    t.status === 'COMPLETED' ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200/70">
        <CircleCheck className="h-3 w-3" /> Fulfilled {t.fulfilledDocCode && `· ${t.fulfilledDocCode}`}
      </span>
    ) : t.status === 'OVERDUE' ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800 ring-1 ring-inset ring-rose-200/70">
        <CircleAlert className="h-3 w-3" /> Overdue
      </span>
    ) : t.status === 'IN_REVIEW' ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200/70">
        <Clock className="h-3 w-3" /> With HOD
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700 ring-1 ring-inset ring-stone-200">
        <Clock className="h-3 w-3" /> Required
      </span>
    );
  return (
    <div className="card overflow-hidden">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-stone-300 text-[12px] text-stone-500">
            <th className="py-2.5 pl-4 pr-3 font-medium">Task</th>
            <th className="px-3 py-2.5 font-medium">Folder</th>
            <th className="px-3 py-2.5 font-medium">Due</th>
            <th className="px-3 py-2.5 font-medium">Status</th>
            <th className="py-2.5 pl-3 pr-4" />
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100 text-[13px]">
          {tasks.map((t) => (
            <tr key={t.id} className="hover:bg-stone-50/80">
              <td className="py-3 pl-4 pr-3">
                <p className="font-medium text-stone-900">{t.title}</p>
                <p className="num mt-0.5 font-mono text-[11px] text-stone-500">
                  {t.taskCode} · {t.requiredCategory} · {t.assignee}
                </p>
              </td>
              <td className="px-3 py-3 text-stone-600">{folders.find((f) => f.id === t.folderId)?.name || '—'}</td>
              <td className="num px-3 py-3 text-stone-600">{formatDate(t.dueDate)}</td>
              <td className="px-3 py-3">{statusChip(t)}</td>
              <td className="py-3 pl-3 pr-4 text-right">
                {canUpload && (t.status === 'REQUIRED' || t.status === 'OVERDUE') && (
                  <button className="btn-outline px-2.5 py-1.5 text-xs" onClick={() => onFulfil(t)}>
                    <UploadCloud className="h-3.5 w-3.5" /> Fulfil
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const ACTION_TONES = {
  HOD_APPROVED: 'bg-emerald-50 text-emerald-800 ring-emerald-200/70',
  HOD_DISAPPROVED: 'bg-rose-50 text-rose-800 ring-rose-200/70',
  UPLOAD: 'bg-accent-50 text-accent-800 ring-accent-200/70',
  PERMANENT_DELETE: 'bg-rose-50 text-rose-800 ring-rose-200/70',
  MOVED_TO_DUSTBIN: 'bg-stone-100 text-stone-700 ring-stone-200',
};

function AuditTable({ logs }) {
  return (
    <div className="card overflow-hidden">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-stone-300 text-[12px] text-stone-500">
            <th className="py-2.5 pl-4 pr-3 font-medium">When</th>
            <th className="px-3 py-2.5 font-medium">Action</th>
            <th className="px-3 py-2.5 font-medium">By</th>
            <th className="py-2.5 pl-3 pr-4 font-medium">Details</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100 text-[13px]">
          {logs.map((log) => (
            <tr key={log.id} className="align-top hover:bg-stone-50/80">
              <td className="num whitespace-nowrap py-3 pl-4 pr-3 font-mono text-[11px] text-stone-500">{log.timestamp}</td>
              <td className="px-3 py-3">
                <span
                  className={`whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ring-1 ring-inset ${
                    ACTION_TONES[log.action] || 'bg-stone-100 text-stone-700 ring-stone-200'
                  }`}
                >
                  {log.action}
                </span>
              </td>
              <td className="whitespace-nowrap px-3 py-3 text-stone-700">{log.actor}</td>
              <td className="py-3 pl-3 pr-4 text-stone-600">{log.details}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
