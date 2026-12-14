import React from 'react';
import Link from 'next/link';
import { Avatar, timeAgo } from './ui';

const ACTION_LABEL = {
  CREATED: 'created',
  SENT_TO_HOD: 'sent for approval',
  RESUBMITTED: 'sent again',
  VIEWED: 'viewed',
  FINALISED: 'approved',
  AUTO_ROUTED: 'auto-routed',
  FORWARDED: 'forwarded',
  RETURNED: 'rejected',
  INFO_COPY: 'copied for info',
  COMMENTED: 'commented on',
  SHARED: 'shared',
  VERSION_UPLOADED: 'uploaded a version of',
  RESTORED: 'restored a version of',
  ACCESS_REQUESTED: 'requested access to',
  ACCESS_GRANTED: 'granted access to',
  ACCESS_DECLINED: 'declined access to',
};

const TONE = { FINALISED: 'dot-green', AUTO_ROUTED: 'dot-blue', FORWARDED: 'dot-blue', RETURNED: 'dot-red', SENT_TO_HOD: 'dot-amber', RESUBMITTED: 'dot-amber' };

export default function ActivityFeed({ items }) {
  return (
    <ol className="space-y-3.5">
      {items.map((a) => (
        <li key={a.id} className="flex gap-3">
          <span className="relative">
            <Avatar name={a.actor} size={28} />
            {TONE[a.action] && <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-surface ${TONE[a.action]}`} />}
          </span>
          <div className="min-w-0 flex-1 text-[13px] leading-snug">
            <p className="text-fg">
              <span className="font-medium">{a.actor}</span>{' '}
              <span className="text-muted">{a.documentId ? ACTION_LABEL[a.action] || a.action.toLowerCase() : ''}</span>{' '}
              {a.documentId ? (
                <Link href={`/documents/${a.documentId}`} className="font-medium text-brand hover:underline">
                  {a.docCode}
                </Link>
              ) : (
                <span className="text-muted">{a.details}</span>
              )}
            </p>
            {a.documentId && ['AUTO_ROUTED', 'FORWARDED', 'RETURNED', 'INFO_COPY'].includes(a.action) && (
              <p className="mt-0.5 line-clamp-1 text-[12px] text-subtle">{a.details}</p>
            )}
            <p className="mt-0.5 text-[11.5px] text-subtle" suppressHydrationWarning>{timeAgo(a.createdAt)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
