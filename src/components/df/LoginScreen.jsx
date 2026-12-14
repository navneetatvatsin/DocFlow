'use client';

import React, { useState } from 'react';
import { Loader2, ShieldCheck, Workflow, Smartphone, CircleAlert, Eye, EyeOff } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { Logo } from './ui';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
      <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-10 sm:px-6 lg:min-h-dvh lg:grid-cols-[1.1fr_1fr] lg:gap-16">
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
    </div>
  );
}
