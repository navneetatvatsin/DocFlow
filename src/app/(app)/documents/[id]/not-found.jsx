import Link from 'next/link';
import { FileX } from 'lucide-react';

export default function DocumentNotFound() {
  return (
    <div className="card mx-auto mt-10 max-w-md p-8 text-center">
      <FileX className="mx-auto h-10 w-10 text-subtle" />
      <h1 className="mt-3 text-[17px] font-semibold text-fg">Document not found</h1>
      <p className="mt-1.5 text-[13px] text-muted">
        This document may have been removed, or the link is from before the demo data was reset.
      </p>
      <div className="mt-5 flex justify-center gap-2">
        <Link href="/documents" className="btn-primary">Go to documents</Link>
        <Link href="/inbox" className="btn-secondary">My inbox</Link>
      </div>
    </div>
  );
}
