'use client';

import React, { useState } from 'react';
import {
  MessageSquareText,
  Send,
  X,
  FolderTree,
  ExternalLink,
  Bot,
  AlertCircle,
} from 'lucide-react';

export function CupDocAssistant({ documents, tasks, folders, currentUser, onOpenDoc }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hi ${currentUser.name} (${currentUser.roleLabel})! Ask me where any authorized document is stored, request its full folder path, or check annual tax & compliance tasks.`,
      results: [],
      taskResults: [],
    },
  ]);

  const resolveQueryLocally = (rawQuery) => {
    const q = rawQuery.toLowerCase().trim();

    if (
      q.includes('task') ||
      q.includes('overdue') ||
      q.includes('incomplete') ||
      q.includes('required') ||
      q.includes('pending') ||
      q.includes('tax') ||
      q.includes('ais') ||
      q.includes('26as') ||
      q.includes('itr') ||
      q.includes('gst')
    ) {
      const onlyOverdue = q.includes('overdue');
      const matchedTasks = tasks.filter((t) => {
        const folder = folders.find((f) => f.id === t.folderId);
        if (!folder || !folder.allowedRoles.includes(currentUser.role)) return false;
        if (onlyOverdue) return t.status === 'OVERDUE';
        return t.status !== 'COMPLETED';
      });

      const matchedDocs = documents.filter((d) => {
        if (d.deletedAt !== null) return false;
        const folder = folders.find((f) => f.id === d.folderId);
        if (!folder || !folder.allowedRoles.includes(currentUser.role)) return false;
        return (
          q.includes('tax') &&
          (d.title.toLowerCase().includes('tax') ||
            d.tags.includes('tax') ||
            d.tags.includes('audit'))
        );
      });

      if (matchedTasks.length === 0 && matchedDocs.length === 0) {
        return {
          text:
            currentUser.role === 'VIEWER'
              ? 'No compliance tasks or tax documents are visible under your Read-Only Viewer role.'
              : 'All compliance document tasks are currently completed!',
          results: [],
          taskResults: [],
        };
      }

      return {
        text: `Found ${matchedTasks.length} pending task(s) and ${matchedDocs.length} related file(s) accessible to ${currentUser.roleLabel}:`,
        results: matchedDocs.map((d) => {
          const folder = folders.find((f) => f.id === d.folderId);
          return {
            ...d,
            fullPath: `/${folder ? folder.name : 'Repository'}/${d.fileName}`,
          };
        }),
        taskResults: matchedTasks.map((t) => {
          const folder = folders.find((f) => f.id === t.folderId);
          return {
            ...t,
            folderPath: `/${folder ? folder.name : 'Repository'}`,
          };
        }),
      };
    }

    const formatMap = [
      { keys: ['pdf'], cat: 'PDF' },
      { keys: ['excel', 'xlsx', 'sheet', 'spreadsheet', 'csv'], cat: 'EXCEL' },
      { keys: ['ppt', 'pptx', 'deck', 'presentation', 'slide'], cat: 'PPT' },
      { keys: ['word', 'doc', 'docx', 'policy'], cat: 'WORD' },
      { keys: ['image', 'png', 'jpg', 'diagram', 'blueprint'], cat: 'IMAGE' },
      { keys: ['zip', 'archive'], cat: 'ARCHIVE' },
    ];

    let detectedCat = null;
    for (const item of formatMap) {
      if (item.keys.some((k) => q.includes(k))) {
        detectedCat = item.cat;
        break;
      }
    }

    const includeTrash = (q.includes('trash') || q.includes('deleted')) && currentUser.role === 'ADMIN';

    const stopWords = new Set([
      'where',
      'is',
      'the',
      'find',
      'fin',
      'locate',
      'path',
      'of',
      'for',
      'folder',
      'document',
      'file',
      'show',
      'me',
      'get',
      'a',
      'an',
      'in',
      'my',
      'all',
      'documents',
      'files',
      'what',
      'give',
    ]);
    const keywords = q
      .replace(/[^a-z0-9\s-]/g, '')
      .split(/\s+/)
      .filter((w) => w && !stopWords.has(w));

    const pool = documents.filter((d) => {
      if (includeTrash ? d.deletedAt === null : d.deletedAt !== null) return false;
      const folder = folders.find((f) => f.id === d.folderId);
      return folder && folder.allowedRoles.includes(currentUser.role);
    });

    const scored = pool
      .map((doc) => {
        const folder = folders.find((f) => f.id === doc.folderId);
        const fullPath = `/${folder ? folder.name : 'Repository'}/${doc.fileName}`;
        let score = 0;

        if (detectedCat && doc.category === detectedCat) score += 3;
        for (const kw of keywords) {
          if (doc.docCode.toLowerCase().includes(kw)) score += 10;
          if (doc.title.toLowerCase().includes(kw)) score += 5;
          if (doc.fileName.toLowerCase().includes(kw)) score += 5;
          if (doc.tags.some((t) => t.toLowerCase().includes(kw))) score += 4;
          if (folder && folder.name.toLowerCase().includes(kw)) score += 3;
        }

        return { doc, fullPath, score };
      })
      .filter((item) => item.score > 0 || (keywords.length === 0 && detectedCat))
      .sort((a, b) => b.score - a.score);

    if (scored.length === 0) {
      return {
        text: `No accessible documents matched "${rawQuery}" for your ${currentUser.roleLabel} permissions.`,
        results: [],
        taskResults: [],
      };
    }

    const top = scored[0];
    return {
      text:
        scored.length === 1
          ? `Found "${top.doc.title}" (${top.doc.docCode}).
Path: ${top.fullPath}
Created: ${top.doc.documentDate} | Uploaded: ${top.doc.uploadedAt}`
          : `Found ${scored.length} accessible document(s). Top match is "${top.doc.title}" at ${top.fullPath}. Click any card below to inspect:`,
      results: scored.slice(0, 5).map((s) => ({
        ...s.doc,
        fullPath: s.fullPath,
      })),
      taskResults: [],
    };
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userText = input.trim();
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: userText,
      results: [],
      taskResults: [],
    };

    const reply = resolveQueryLocally(userText);
    const botMsg = {
      id: `b-${Date.now() + 1}`,
      role: 'assistant',
      text: reply.text,
      results: reply.results,
      taskResults: reply.taskResults,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  };

  const runQuickPrompt = (promptText) => {
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: promptText,
      results: [],
      taskResults: [],
    };
    const reply = resolveQueryLocally(promptText);
    const botMsg = {
      id: `b-${Date.now() + 1}`,
      role: 'assistant',
      text: reply.text,
      results: reply.results,
      taskResults: reply.taskResults,
    };
    setMessages((prev) => [...prev, userMsg, botMsg]);
  };

  return (
    <>
      <button
        onClick={() => setOpen(!open)}
        className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-stone-900 hover:bg-accent-600 text-white text-sm font-medium shadow-lg transition cursor-pointer"
      >
        <MessageSquareText className="w-4 h-4 text-accent-300" />
        Ask CupDoc AI
      </button>

      {open && (
        <div className="fixed bottom-20 right-6 z-50 w-96 h-[530px] bg-white border border-stone-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-stone-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-accent-400" />
              <div>
                <p className="font-heading text-sm font-semibold leading-none">
                  CupDoc Locator Assistant
                </p>
                <p className="text-[10px] text-stone-400 mt-0.5">
                  Scoped to {currentUser.roleLabel}
                </p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="text-stone-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3 py-2 bg-stone-50 border-b border-stone-200 flex gap-1.5 overflow-x-auto shrink-0">
            {[
              'Find annual tax',
              'Where is Q3 balance sheet?',
              'Show all PDFs',
              'Overdue tasks',
            ].map((chip) => (
              <button
                key={chip}
                onClick={() => runQuickPrompt(chip)}
                className="text-[10px] font-medium whitespace-nowrap px-2 py-1 rounded-full bg-white border border-stone-200 text-stone-600 hover:border-accent-400 hover:text-accent-600 transition cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`p-3 rounded-xl leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-accent-600 text-white ml-8'
                    : 'bg-stone-100 text-stone-800 mr-4'
                }`}
              >
                <p className="whitespace-pre-wrap">{m.text}</p>

                {m.results && m.results.length > 0 && (
                  <div className="mt-2.5 space-y-1.5">
                    {m.results.map((doc) => (
                      <button
                        key={doc.id}
                        onClick={() => onOpenDoc(doc)}
                        className="w-full text-left p-2.5 rounded-lg bg-white border border-stone-200 hover:border-accent-500 shadow-xs transition block cursor-pointer"
                      >
                        <div className="flex items-center justify-between font-mono text-[10px] text-accent-600">
                          <span>
                            {doc.docCode} • {doc.category}
                          </span>
                          <ExternalLink className="w-3 h-3" />
                        </div>
                        <p className="font-semibold text-stone-900 truncate mt-0.5">{doc.title}</p>
                        <p className="font-mono text-[10px] text-stone-600 flex items-center gap-1 mt-1 bg-stone-50 px-1.5 py-0.5 rounded border border-stone-200 truncate">
                          <FolderTree className="w-3 h-3 text-accent-600 shrink-0" />
                          {doc.fullPath}
                        </p>
                      </button>
                    ))}
                  </div>
                )}

                {m.taskResults && m.taskResults.length > 0 && (
                  <div className="mt-2.5 space-y-1.5">
                    {m.taskResults.map((t) => (
                      <div
                        key={t.id}
                        className="p-2 rounded-lg bg-white border border-amber-200 text-stone-800"
                      >
                        <div className="flex items-center justify-between font-mono text-[10px]">
                          <span className="text-amber-700 font-semibold">{t.taskCode}</span>
                          <span className="text-rose-600 flex items-center gap-0.5">
                            <AlertCircle className="w-3 h-3" /> Due {t.dueDate}
                          </span>
                        </div>
                        <p className="font-medium text-stone-900 mt-0.5">{t.title}</p>
                        <p className="font-mono text-[10px] text-stone-500 mt-0.5">
                          Target: {t.folderPath} ({t.requiredCategory} Required)
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="p-3 border-t border-stone-200 flex gap-2 bg-white">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask where a file or path is..."
              className="flex-1 text-xs px-3 py-2 border border-stone-200 rounded-lg focus:outline-none focus:border-accent-500"
            />
            <button
              type="submit"
              className="p-2 bg-accent-600 hover:bg-accent-700 text-white rounded-lg cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
