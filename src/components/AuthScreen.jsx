'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogIn, UserPlus, Loader2, CircleAlert } from 'lucide-react';
import { Avatar, BrandMark } from './ui';
import { DEMO_PROFILES } from './demoProfiles';
import { DEPARTMENT_NAMES } from '@/lib/departments';

export function AuthScreen() {
  const router = useRouter();
  const [mode, setMode] = useState('LOGIN');
  const [email, setEmail] = useState('employee@cupdoc.in');
  const [password, setPassword] = useState('emp123');
  const [reg, setReg] = useState({ name: '', email: '', password: '', department: DEPARTMENT_NAMES[0], role: 'EMPLOYEE' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(null);

  const login = async (e, p) => {
    e?.preventDefault();
    setError('');
    setLoading(p?.email || 'form');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: p?.email || email, password: p?.password || password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed.');
      router.refresh();
    } catch (err) {
      setError(err.message || 'Network or database connection error.');
      setLoading(null);
    }
  };

  const register = async (e) => {
    e.preventDefault();
    setError('');
    setLoading('form');
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...reg, autoLogin: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed.');
      router.refresh();
    } catch (err) {
      setError(err.message || 'Registration failed.');
      setLoading(null);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden border-r border-stone-300/70 bg-[#efeae0] p-12 text-ink lg:flex lg:flex-col lg:justify-between">
        <div className="relative flex items-center gap-2.5">
          <BrandMark />
          <span className="text-[17px] font-semibold tracking-tight">CupDoc</span>
        </div>

        <div className="relative max-w-[460px]">
          <p className="text-[13px] font-medium text-accent-700">Enterprise document management</p>
          <h1 className="mt-3 text-[28px] font-semibold leading-tight tracking-tight">
            Every document reviewed by the right person.
          </h1>
          <p className="mt-5 max-w-[400px] text-[15px] leading-relaxed text-stone-600">
            Submit to any of ten department vaults. Only that department&apos;s head can approve or send it back, and
            the person who uploaded it hears why.
          </p>

          <ol className="mt-9 divide-y divide-stone-300/80 border-y border-stone-300/80 text-[14px] text-stone-700">
            {[
              'Ten department vaults, each with its own HOD',
              'No auto-approval, no cross-department review',
              'Disapprovals come back with the reason attached',
            ].map((text, i) => (
              <li key={text} className="flex items-baseline gap-4 py-3">
                <span className="num font-mono text-[11px] text-stone-400">0{i + 1}</span>
                {text}
              </li>
            ))}
          </ol>
        </div>


        <p className="relative text-xs text-stone-500">© CupDoc · Role-based document governance</p>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center bg-paper p-6 sm:p-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 lg:hidden">
            <BrandMark />
          </div>

          <h2 className="text-[22px] font-semibold tracking-tight text-ink">
            {mode === 'LOGIN' ? 'Sign in' : 'Create your account'}
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            {mode === 'LOGIN' ? 'Use your work email or pick a demo profile.' : 'Staff accounts can upload to any vault.'}
          </p>

          <div className="mt-6 grid grid-cols-2 rounded-md border border-stone-300 bg-stone-200/50 p-0.5 text-[13px] font-medium">
            {[
              ['LOGIN', 'Sign in', LogIn],
              ['REGISTER', 'Sign up', UserPlus],
            ].map(([key, label, Icon]) => (
              <button
                key={key}
                onClick={() => {
                  setMode(key);
                  setError('');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-[5px] py-1.5 transition-colors duration-150 cursor-pointer ${
                  mode === key ? 'bg-white text-ink shadow-soft' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 animate-fade-in">
              <CircleAlert className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {mode === 'LOGIN' ? (
            <>
              <form onSubmit={login} className="mt-5 space-y-4">
                <div>
                  <label className="label" htmlFor="email">Work email</label>
                  <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="password">Password</label>
                  <input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
                </div>
                <button type="submit" disabled={Boolean(loading)} className="btn-primary w-full py-2.5">
                  {loading === 'form' ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                  Sign in
                </button>
              </form>

              <div className="mt-8">
                <p className="eyebrow mb-2">Demo profiles</p>
                <div className="max-h-[260px] divide-y divide-stone-200 overflow-y-auto rounded-md border border-stone-300 bg-white">
                  {DEMO_PROFILES.map((p) => (
                    <button
                      key={p.email}
                      onClick={(e) => login(e, p)}
                      disabled={Boolean(loading)}
                      className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-stone-50 cursor-pointer disabled:cursor-wait"
                    >
                      <Avatar name={p.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-stone-900">{p.name}</p>
                        <p className="truncate text-[11px] text-stone-500">{p.subtitle}</p>
                      </div>
                      {loading === p.email ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-stone-400" />
                      ) : (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            p.role === 'ADMIN'
                              ? 'bg-accent-50 text-accent-700'
                              : p.role === 'EMPLOYEE'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {p.role === 'ADMIN' ? 'HOD' : p.role === 'EMPLOYEE' ? 'STAFF' : 'VIEWER'}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={register} className="mt-5 space-y-4">
              <div>
                <label className="label" htmlFor="r-name">Full name</label>
                <input id="r-name" required value={reg.name} onChange={(e) => setReg({ ...reg, name: e.target.value })} className="input" placeholder="e.g. Rohan Verma" />
              </div>
              <div>
                <label className="label" htmlFor="r-email">Work email</label>
                <input id="r-email" type="email" required value={reg.email} onChange={(e) => setReg({ ...reg, email: e.target.value })} className="input" placeholder="you@cupdoc.in" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="r-dept">Department</label>
                  <select id="r-dept" value={reg.department} onChange={(e) => setReg({ ...reg, department: e.target.value })} className="input text-[13px]">
                    {DEPARTMENT_NAMES.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                    <option>General Staff</option>
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="r-role">Access</label>
                  <select id="r-role" value={reg.role} onChange={(e) => setReg({ ...reg, role: e.target.value })} className="input text-[13px]">
                    <option value="EMPLOYEE">Staff (upload)</option>
                    <option value="VIEWER">Read-only</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="r-pass">Password</label>
                <input id="r-pass" type="password" required minLength={4} value={reg.password} onChange={(e) => setReg({ ...reg, password: e.target.value })} className="input" placeholder="Minimum 4 characters" />
              </div>
              <button type="submit" disabled={Boolean(loading)} className="btn-primary w-full py-2.5">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                Create account
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
