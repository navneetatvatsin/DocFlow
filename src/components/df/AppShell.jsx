'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  LayoutDashboard,
  Inbox,
  FolderTree,
  Building2,
  Settings2,
  Search,
  Bell,
  Moon,
  Sun,
  Menu,
  X,
  Plus,
  LogOut,
  Mail,
  ChevronDown,
  Files,
  Trash2,
} from 'lucide-react';
import { BRAND } from '@/config/brand';
import { ROLE_LABEL } from '@/lib/docflow/constants';
import { markNotificationsRead } from '@/lib/docflow/actions';
import { Avatar, Logo, ToastProvider, timeAgo, useAction, useToast } from './ui';
import FileAssistant from './FileAssistant';

function useClickOutside(ref, onOutside, active) {
  useEffect(() => {
    if (!active) return undefined;
    const handler = (e) => ref.current && !ref.current.contains(e.target) && onOutside();
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [ref, onOutside, active]);
}

export default function AppShell({ user, shell, children }) {
  return (
    <ToastProvider>
      <Shell user={user} shell={shell}>
        {children}
      </Shell>
      <FileAssistant />
    </ToastProvider>
  );
}

/** Checks for new notifications every 15 s, pops them up and refreshes the page data. */
function useLiveNotifications() {
  const toast = useToast();
  const router = useRouter();
  const since = useRef(new Date().toISOString());
  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/df/notifications?since=${encodeURIComponent(since.current)}`, { cache: 'no-store' });
        if (!res.ok || stopped) return;
        const data = await res.json();
        since.current = data.now;
        if (data.fresh?.length) {
          data.fresh
            .slice()
            .reverse()
            .forEach((n) => toast({ type: n.type === 'RETURNED' ? 'error' : 'success', text: `${n.title} – ${n.message}` }));
          router.refresh();
        }
      } catch {}
    };
    const timer = setInterval(tick, 15000);
    const onVisible = () => !document.hidden && tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [toast, router]);
}

function Shell({ user, shell, children }) {
  useLiveNotifications();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => setMobileOpen(false), [pathname]);

  const nav = [
    { href: '/', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/inbox', label: 'My Inbox', icon: Inbox, count: shell.inboxCount, alert: shell.overdueCount > 0 },
    ...(user.role !== 'ADMIN' ? [{ href: '/my-documents', label: 'My documents', icon: Files }] : []),
    { href: '/documents', label: 'All documents', icon: FolderTree },
    { href: '/projects', label: 'Projects', icon: Building2 },
    { href: '/deleted', label: 'Recently deleted', icon: Trash2 },
    ...(user.role === 'ADMIN' ? [{ href: '/admin', label: 'Admin', icon: Settings2 }] : []),
  ];
  const isActive = (href) => (href === '/' ? pathname === '/' : href === '/documents' ? pathname === '/documents' || (pathname.startsWith('/documents/') && !pathname.startsWith('/documents/new')) : pathname.startsWith(href));

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center border-b border-line px-4">
        <Logo />
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
        {nav.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch
              className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13.5px] transition-colors ${
                active ? 'bg-brand-soft font-medium text-brand' : 'text-muted hover:bg-surface-2 hover:text-fg'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1">{item.label}</span>
              {item.count > 0 && (
                <span className={`num rounded-full px-1.5 text-[11px] font-semibold ${item.alert ? 'tone-red' : 'tone-blue'}`}>{item.count}</span>
              )}
            </Link>
          );
        })}
        {user.role !== 'ADMIN' && (
          <div className="px-1 pt-4">
            <Link href="/documents/new" className="btn-primary w-full">
              <Plus className="h-4 w-4" /> New document
            </Link>
          </div>
        )}
      </nav>
      <div className="border-t border-line px-4 py-3">
        <p className="text-[11px] text-subtle">Demo environment · data resets on request</p>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas">
      <aside className="hidden w-[232px] shrink-0 border-r border-line bg-surface lg:block">{sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-black/40 animate-fade-in" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[260px] border-r border-line bg-surface shadow-pop animate-slide-in-left">
            <button onClick={() => setMobileOpen(false)} className="btn-ghost absolute right-2 top-3 p-1.5" aria-label="Close menu">
              <X className="h-4 w-4" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-surface px-3 sm:gap-3 sm:px-5">
          <button onClick={() => setMobileOpen(true)} className="btn-ghost p-2 lg:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <Suspense fallback={<div className="h-9 max-w-md flex-1" />}>
            <GlobalSearch />
          </Suspense>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <NotificationBell notifications={shell.notifications} />
            <UserMenu user={user} />
          </div>
        </header>
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1400px] px-3 py-5 sm:px-6 sm:py-6">{children}</div>
        </main>
      </div>
    </div>
  );
}

function GlobalSearch() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const ref = useRef(null);
  useEffect(() => {
    const onKey = (e) => {
      if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <form
      className="relative min-w-0 max-w-md flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/documents${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
      }}
    >
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
      <input
        ref={ref}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search documents, MR numbers, projects…"
        className="input h-9 bg-surface-2 py-1.5 pl-8 pr-10"
      />
      <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-line px-1.5 font-mono text-[10px] text-subtle sm:block">/</kbd>
    </form>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains('dark')), []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('df.theme', next ? 'dark' : 'light');
    } catch {}
  };
  return (
    <button onClick={toggle} className="btn-ghost p-2" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
      {dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
}

function NotificationBell({ notifications }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const router = useRouter();
  const { run } = useAction();
  useClickOutside(ref, () => setOpen(false), open);
  const unread = notifications.filter((n) => !n.read);

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((v) => !v)} className="btn-ghost relative p-2" aria-label={`Notifications (${unread.length} unread)`}>
        <Bell className="h-[18px] w-[18px]" />
        {unread.length > 0 && (
          <span className="num absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[rgb(var(--t-red))] px-1 text-[10px] font-semibold text-white">
            {unread.length > 9 ? '9+' : unread.length}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed inset-x-2 top-14 z-50 rounded-lg border border-line bg-surface shadow-pop animate-rise-in sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-[380px]">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <p className="section-title">Notifications</p>
            {unread.length > 0 && (
              <button onClick={() => run(() => markNotificationsRead(null), { silent: true })} className="text-[12px] font-medium text-brand hover:underline cursor-pointer">
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="px-4 py-10 text-center text-[13px] text-muted">You&apos;re all caught up.</p>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    setOpen(false);
                    if (!n.read) run(() => markNotificationsRead([n.id]), { silent: true });
                    if (n.documentId) router.push(n.type === 'ACCESS_REQUEST' ? '/admin?tab=requests' : `/documents/${n.documentId}`);
                  }}
                  className={`flex w-full gap-3 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-surface-2 cursor-pointer ${n.read ? '' : 'bg-brand-soft/40'}`}
                >
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-brand'}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium text-fg">{n.title}</span>
                    <span className="mt-0.5 line-clamp-2 block text-[12.5px] text-muted">{n.message}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-subtle">
                      <span suppressHydrationWarning>{timeAgo(n.createdAt)}</span>
                      {n.channels?.includes('EMAIL') && (
                        <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> Email sent</span>
                      )}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function UserMenu({ user }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false), open);
  const signOut = async (to = '/login') => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = to;
  };
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-surface-2 cursor-pointer">
        <Avatar name={user.name} size={30} />
        <span className="hidden text-left leading-tight md:block">
          <span className="block text-[13px] font-medium text-fg">{user.name}</span>
          <span className="block text-[11px] text-subtle">
            {ROLE_LABEL[user.role]}
            {user.role !== 'ADMIN' && ` · ${user.department}`}
          </span>
        </span>
        <ChevronDown className="hidden h-3.5 w-3.5 text-subtle md:block" />
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-60 rounded-lg border border-line bg-surface py-1 shadow-pop animate-rise-in">
          <div className="border-b border-line px-3.5 py-2.5">
            <p className="text-[13px] font-medium text-fg">{user.name}</p>
            <p className="text-[12px] text-muted">{user.title || ROLE_LABEL[user.role]}</p>
            <p className="truncate text-[11.5px] text-subtle">{user.email}</p>
          </div>
          <button onClick={() => signOut('/login')} className="flex w-full items-center gap-2 px-3.5 py-2 text-[13px] text-fg hover:bg-surface-2 cursor-pointer">
            <LogOut className="h-4 w-4 text-subtle" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
