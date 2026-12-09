'use client';

import React, { useRef, useState } from 'react';
import { ChevronDown, LogOut, Loader2, Check, ShieldCheck } from 'lucide-react';
import { Avatar } from './ui';
import { useClickOutside } from './NotificationBell';
import { DEMO_PROFILES } from './demoProfiles';

export function ProfileSwitcher({ currentUser, onSwitch, onLogout }) {
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState(null);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false), open);

  const handleSwitch = async (p) => {
    if (p.email === currentUser.email) return;
    setSwitching(p.email);
    const ok = await onSwitch(p.email, p.password);
    if (!ok) setSwitching(null);
  };

  const staff = DEMO_PROFILES.filter((p) => p.role !== 'ADMIN');
  const hods = DEMO_PROFILES.filter((p) => p.role === 'ADMIN');

  const Row = ({ p }) => {
    const isMe = p.email === currentUser.email;
    return (
      <button
        onClick={() => handleSwitch(p)}
        disabled={Boolean(switching)}
        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 cursor-pointer disabled:cursor-wait ${
          isMe ? 'bg-stone-100' : 'hover:bg-stone-50'
        }`}
      >
        <Avatar name={p.name} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-stone-900">{p.name}</p>
          <p className="truncate text-[11px] text-stone-500">{p.subtitle}</p>
        </div>
        {switching === p.email ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-stone-400" />
        ) : (
          isMe && <Check className="h-3.5 w-3.5 text-accent-600" />
        )}
      </button>
    );
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-2.5 rounded-lg border py-1 pl-1 pr-2.5 transition-colors duration-150 cursor-pointer ${
          open ? 'border-stone-300 bg-stone-100' : 'border-stone-200 bg-white hover:bg-stone-50'
        }`}
      >
        <Avatar name={currentUser.name} />
        <div className="hidden text-left md:block">
          <p className="max-w-[160px] truncate text-[13px] font-medium leading-tight text-stone-900">
            {currentUser.name}
          </p>
          <p className="max-w-[160px] truncate text-[11px] leading-tight text-stone-500">
            {currentUser.hodDepartment ? `HOD · ${currentUser.hodDepartment}` : currentUser.roleLabel}
          </p>
        </div>
        <ChevronDown className={`h-3.5 w-3.5 text-stone-400 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-panel animate-drop-in">
          <div className="border-b border-stone-100 px-4 py-3">
            <div className="flex items-center gap-3">
              <Avatar name={currentUser.name} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-stone-900">{currentUser.name}</p>
                <p className="truncate text-xs text-stone-500">{currentUser.email}</p>
              </div>
            </div>
            {currentUser.hodDepartment && (
              <p className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-accent-50 px-2.5 py-1.5 text-xs text-accent-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                Reviews documents in <strong className="font-semibold">{currentUser.hodDepartment}</strong>
              </p>
            )}
          </div>

          <div className="max-h-[360px] overflow-y-auto p-2">
            <p className="eyebrow px-2.5 pb-1 pt-1.5">Switch demo profile · Staff</p>
            {staff.map((p) => (
              <Row key={p.email} p={p} />
            ))}
            <p className="eyebrow px-2.5 pb-1 pt-3">Department HODs</p>
            {hods.map((p) => (
              <Row key={p.email} p={p} />
            ))}
          </div>

          <div className="border-t border-stone-100 p-2">
            <button
              onClick={onLogout}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium text-stone-600 transition-colors duration-150 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
