'use client';

import React, { useState } from 'react';
import { Loader2, ArrowRight, ShieldCheck, Workflow, Smartphone, CircleAlert } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { DEMO_LOGINS, DEMO_PASSWORD, ROLE_LABEL } from '@/lib/docflow/constants';
import { Avatar, DeptTag, Logo } from './ui';

const ROLE_TONE = { ADMIN: 'tone-violet', HOD: 'tone-blue', MEMBER: 'tone-grey' };

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(null);
  const [error, setError] = useState('');

  const login = async (creds, key) => {
    setError('');
    setLoading(key);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(creds),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Sign-in failed.');
      window.location.href = '/';
    } catch (err) {
      setError(err.message);
      setLoading(null);
    }
  };

  return (
    <div className="min-h-dvh bg-canvas">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_1.35fr] lg:gap-12 lg:py-16">
        <div className="flex flex-col">
          <Logo size={36} />
          <h1 className="mt-10 text-[26px] font-semibold leading-tight tracking-tight text-fg sm:text-[30px]">
            Every drawing and requisition, routed to the right desk.
          </h1>
          <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-muted">
            {BRAND.product} replaces email chains with one place to store documents, control who sees them, and move
            them department to department automatically.
          </p>
          <ul className="mt-7 space-y-3 text-[13.5px] text-fg">
            {[
              [Workflow, 'Configurable approval chains with SLAs per step'],
              [ShieldCheck, 'Department-level access control and a full audit trail'],
              [Smartphone, 'Works on site from any phone'],
            ].map(([Icon, text]) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-surface">
                  <Icon className="h-4 w-4 text-brand" />
                </span>
                {text}
              </li>
            ))}
          </ul>

          <form
            className="card mt-8 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              login({ email, password }, 'form');
            }}
          >
            <p className="section-title">Sign in with email</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <input className="input" type="email" required placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />
              <input className="input" type="password" required placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} aria-label="Password" />
            </div>
            <button type="submit" disabled={Boolean(loading)} className="btn-secondary mt-3 w-full sm:w-auto">
              {loading === 'form' && <Loader2 className="h-4 w-4 animate-spin" />} Sign in
            </button>
          </form>
        </div>

        <div>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="section-title text-[15px]">Demo: log in as…</p>
              <p className="text-[12.5px] text-muted">One click. Switch roles any time from the user menu.</p>
            </div>
            <span className="hidden text-[11.5px] text-subtle sm:block">Password for all: {DEMO_PASSWORD}</span>
          </div>
          {error && (
            <div className="mb-3 flex items-center gap-2 rounded-md border border-[rgb(var(--t-red)/0.3)] px-3 py-2 text-[13px] text-red">
              <CircleAlert className="h-4 w-4" /> {error}
            </div>
          )}
          <div className="grid gap-2.5 sm:grid-cols-2">
            {DEMO_LOGINS.map((p) => (
              <button
                key={p.email}
                disabled={Boolean(loading)}
                onClick={() => login({ email: p.email, password: DEMO_PASSWORD }, p.email)}
                className="card group flex items-center gap-3 p-3 text-left transition-colors hover:border-brand/50 hover:bg-surface-2 cursor-pointer disabled:cursor-wait"
              >
                <Avatar name={p.name} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[13.5px] font-medium text-fg">{p.name}</span>
                    <span className={`chip ${ROLE_TONE[p.role]} py-0 text-[10.5px]`}>{ROLE_LABEL[p.role]}</span>
                  </span>
                  <span className="mt-0.5 block">
                    {p.role === 'ADMIN' ? <span className="text-[12.5px] text-muted">Administration</span> : <DeptTag name={p.department} />}
                  </span>
                  <span className="block truncate text-[11.5px] text-subtle">{p.blurb}</span>
                </span>
                {loading === p.email ? (
                  <Loader2 className="h-4 w-4 animate-spin text-subtle" />
                ) : (
                  <ArrowRight className="h-4 w-4 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
                )}
              </button>
            ))}
          </div>
          <p className="mt-4 text-[11.5px] text-subtle">
            {BRAND.company} · Demo environment with sample data. No real documents are stored.
          </p>
        </div>
      </div>
    </div>
  );
}
