'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, ShieldCheck, Workflow, Smartphone, CircleAlert, Eye, EyeOff, KeyRound, ChevronDown } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { Logo } from './ui';
import { DEMO_LOGINS } from '@/lib/docflow/constants';

const DEMO_PASSWORD = 'demo123';
const GROUPS = [
  ['Admin', 'ADMIN'],
  ['HODs', 'HOD'],
  ['Members', 'MEMBER'],
];

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [panelOpen, setPanelOpen] = useState(true);

  useEffect(() => {
    if (window.innerWidth < 1024) setPanelOpen(false);
  }, []);

  const pick = (acc) => {
    setEmail(acc.email);
    setPassword(DEMO_PASSWORD);
    setError('');
  };

  const login = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Sign-in failed.');
      window.location.href = '/';
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-canvas">
      <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 pb-24 pt-10 sm:px-6 lg:min-h-dvh lg:grid-cols-[1.1fr_1fr] lg:gap-16">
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
        </div>

        <form onSubmit={login} className="card w-full p-6 sm:p-8">
          <h2 className="text-[18px] font-semibold text-fg">Sign in</h2>
          <p className="mt-1 text-[13px] text-muted">Use the email and password given to you by your administrator.</p>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-md border border-[rgb(var(--t-red)/0.3)] px-3 py-2 text-[13px] text-red">
              <CircleAlert className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          <label className="label mt-5" htmlFor="email">Email</label>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete="username"
            required
            autoFocus
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <label className="label mt-3" htmlFor="password">Password</label>
          <div className="relative">
            <input
              id="password"
              className="input pr-10"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              required
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-subtle hover:text-fg cursor-pointer"
              aria-label={show ? 'Hide password' : 'Show password'}
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <button type="submit" disabled={loading} className="btn-primary mt-5 w-full">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />} Sign in
          </button>
          <p className="mt-4 text-center text-[12px] text-subtle">Forgot your password? Ask your administrator to reset it.</p>
        </form>
      </div>
      <div className="fixed bottom-3 right-3 z-40 w-[calc(100vw-1.5rem)] max-w-[330px] rounded-lg border border-line bg-surface shadow-lg">
        <button
          type="button"
          onClick={() => setPanelOpen((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left"
        >
          <span className="flex items-center gap-2 text-[12.5px] font-semibold text-fg">
            <KeyRound className="h-3.5 w-3.5 text-brand" /> Demo logins · password <code className="rounded bg-canvas px-1 font-mono">{DEMO_PASSWORD}</code>
          </span>
          <ChevronDown className={`h-4 w-4 text-subtle transition-transform ${panelOpen ? '' : 'rotate-180'}`} />
        </button>
        {panelOpen && (
          <div className="max-h-[60vh] overflow-y-auto border-t border-line px-2 pb-2 pt-1">
            {GROUPS.map(([label, role]) => (
              <div key={role} className="mt-1.5">
                <div className="px-1 text-[10.5px] font-semibold uppercase tracking-wide text-subtle">{label}</div>
                {DEMO_LOGINS.filter((a) => a.role === role).map((a) => (
                  <button
                    key={a.email}
                    type="button"
                    onClick={() => pick(a)}
                    title="Click to fill email and password"
                    className={`block w-full cursor-pointer rounded px-1.5 py-1 text-left hover:bg-canvas ${email === a.email ? 'bg-canvas' : ''}`}
                  >
                    <div className="truncate font-mono text-[11.5px] text-fg">{a.email}</div>
                    <div className="truncate text-[10.5px] text-muted">{a.name} · {a.department}</div>
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
