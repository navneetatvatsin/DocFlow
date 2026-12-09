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
            Send a file to the right HOD. Get a clear yes or no.
          </h1>
          <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-muted">
            {BRAND.product} keeps every drawing, requisition, sheet and photo in one place. Send it to any department
            HOD, and only that HOD can approve or reject it.
          </p>
          <ul className="mt-7 space-y-3 text-[13.5px] text-fg">
            {[
              [Workflow, 'Upload any file and send it to the HOD who needs to sign it off'],
              [ShieldCheck, 'Get notified the moment it is approved or rejected, with the reason'],
              [Smartphone, 'Find any file in seconds by name, type, project or department'],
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
              <p className="text-[12.5px] text-muted">Click any account to sign in, or type its email and password. Password for every account: <strong className="font-mono">{DEMO_PASSWORD}</strong></p>
            </div>
            
          </div>
          {error && (
            <div className="mb-3 flex items-center gap-2 rounded-md border border-[rgb(var(--t-red)/0.3)] px-3 py-2 text-[13px] text-red">
              <CircleAlert className="h-4 w-4" /> {error}
            </div>
          )}
          {[
            ['ADMIN', 'Administrator'],
            ['HOD', 'Heads of department (approve / reject)'],
            ['MEMBER', 'Members (upload and send)'],
          ].map(([role, heading]) => (
            <div key={role} className="mb-4">
              <p className="mb-1.5 text-[12px] font-medium uppercase tracking-wide text-subtle">{heading}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {DEMO_LOGINS.filter((p) => p.role === role).map((p) => (
                  <button
                    key={p.email}
                    disabled={Boolean(loading)}
                    onClick={() => login({ email: p.email, password: DEMO_PASSWORD }, p.email)}
                    className="card group flex items-center gap-2.5 p-2.5 text-left transition-colors hover:border-brand/50 hover:bg-surface-2 cursor-pointer disabled:cursor-wait"
                  >
                    <Avatar name={p.name} size={32} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-medium text-fg">{p.name}</span>
                        <span className={`chip ${ROLE_TONE[p.role]} py-0 text-[10px]`}>{ROLE_LABEL[p.role]}</span>
                      </span>
                      {p.role !== 'ADMIN' && <span className="block truncate text-[11.5px] text-muted">{p.department}</span>}
                      <span className="block truncate font-mono text-[11px] text-subtle">{p.email} · {DEMO_PASSWORD}</span>
                    </span>
                    {loading === p.email ? (
                      <Loader2 className="h-4 w-4 animate-spin text-subtle" />
                    ) : (
                      <ArrowRight className="h-4 w-4 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="mt-4 text-[11.5px] text-subtle">
            Demo environment with sample data. No real documents are stored.
          </p>
        </div>
      </div>
    </div>
  );
}
