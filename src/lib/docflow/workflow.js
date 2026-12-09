// Pure workflow helpers, safe on server and client.
//
// A document carries its own `route`: a snapshot of the workflow taken when it
// was created, so editing a workflow only affects new documents. Each entry:
//   { department, mode: 'APPROVAL'|'INFO', slaHours, state, enteredAt, at, actor, adhoc }
// state: 'upcoming' | 'current' | 'done' | 'returned' | 'notified'

export const HOUR = 3600 * 1000;

export function buildRoute(steps, originDept) {
  const route = steps.map((s) => ({
    department: s.department,
    mode: s.mode,
    slaHours: s.slaHours,
    state: 'upcoming',
    enteredAt: null,
    at: null,
    actor: null,
  }));
  // The originating department always owns the first step.
  if (originDept && route[0]?.department !== originDept) {
    route.unshift({ department: originDept, mode: 'APPROVAL', slaHours: 48, state: 'upcoming', enteredAt: null, at: null, actor: null });
  }
  return route;
}

/** Index of the next APPROVAL step after `from`, marking INFO steps as notified on the way. */
export function nextApprovalIndex(route, from) {
  for (let i = from + 1; i < route.length; i += 1) {
    if (route[i].mode === 'APPROVAL') return i;
  }
  return -1;
}

export function currentHolder(doc) {
  if (!doc.route || !['PENDING', 'FORWARDED'].includes(doc.status)) return null;
  return doc.route[doc.currentStep]?.department || null;
}

export function isOverdue(doc, now = Date.now()) {
  if (!['PENDING', 'FORWARDED'].includes(doc.status) || !doc.dueAt) return false;
  return new Date(doc.dueAt).getTime() < now;
}

export function hoursBetween(a, b) {
  return Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / HOUR);
}

export function formatDuration(hours) {
  if (hours == null || Number.isNaN(hours)) return '—';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 48) return `${Math.round(hours)}h`;
  const d = Math.floor(hours / 24);
  const h = Math.round(hours % 24);
  return h ? `${d}d ${h}h` : `${d}d`;
}

/** Average hours a completed approval step took, across documents. */
export function averageTurnaround(docs) {
  let total = 0;
  let n = 0;
  for (const d of docs) {
    for (const step of d.route || []) {
      if (step.state === 'done' && step.mode === 'APPROVAL' && step.enteredAt && step.at) {
        total += hoursBetween(step.enteredAt, step.at);
        n += 1;
      }
    }
  }
  return n ? total / n : null;
}
