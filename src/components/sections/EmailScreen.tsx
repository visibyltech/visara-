import React, { useEffect, useState } from 'react';
import { Mail, RefreshCw, Send, Sparkles, Lock } from 'lucide-react';
import { getCachedGmailToken, signInOwnerWithGoogle } from '../../services/firebase';
import type { KnowledgeEntryDoc } from '../../types/visara';
import type { PendingConfirmation } from '../ConfirmationModal';

interface GmailMessageItem {
  id: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
}

interface EmailScreenProps {
  gmailToken: string | null;
  onTokenUpdated: (token: string | null) => void;
  knowledgeEntries: KnowledgeEntryDoc[];
  onRequestConfirm: (pending: PendingConfirmation) => void;
  onLog: (action: string, targetType: string, targetId: string, details: string) => Promise<void>;
}

export const EmailScreen: React.FC<EmailScreenProps> = ({
  gmailToken,
  onTokenUpdated,
  knowledgeEntries,
  onRequestConfirm,
  onLog,
}) => {
  const [messages, setMessages] = useState<GmailMessageItem[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [inboxSummary, setInboxSummary] = useState<string | null>(null);

  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [draftPrompt, setDraftPrompt] = useState('');
  const [drafting, setDrafting] = useState(false);

  const activeToken = gmailToken || getCachedGmailToken();

  const fetchInbox = async (tokenToUse: string) => {
    setLoadingInbox(true);
    setInboxError(null);
    try {
      const res = await fetch('/api/gmail/messages', {
        headers: { Authorization: `Bearer ${tokenToUse}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setInboxError(data.error || 'Could not load Gmail messages.');
        setMessages([]);
      } else {
        setMessages(data.messages || []);
      }
    } catch (err) {
      setInboxError(err instanceof Error ? err.message : 'Failed to fetch inbox.');
    } finally {
      setLoadingInbox(false);
    }
  };

  useEffect(() => {
    if (activeToken) {
      fetchInbox(activeToken);
    }
  }, [activeToken]);

  const handleConnectGmail = async () => {
    try {
      const res = await signInOwnerWithGoogle(true);
      onTokenUpdated(res.gmailAccessToken);
      if (res.gmailAccessToken) {
        await fetchInbox(res.gmailAccessToken);
      }
    } catch (err) {
      setInboxError(err instanceof Error ? err.message : 'Gmail authorization cancelled.');
    }
  };

  const handleSummarizeInbox = async () => {
    if (messages.length === 0) return;
    const summaryInput = messages
      .map((m) => `From: ${m.from} | Subject: ${m.subject} | ${m.snippet}`)
      .join('\n');
    const res = await fetch('/api/ai/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'Gmail Inbox Executive Summary',
        prompt: `Summarize the most important emails and recommended follow-ups:\n${summaryInput}`,
      }),
    });
    const data = await res.json();
    if (data.text) setInboxSummary(data.text);
  };

  const handleDraftWithAi = async () => {
    if (!draftPrompt.trim()) return;
    setDrafting(true);
    try {
      const res = await fetch('/api/ai/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'Business Email / Proposal / Quotation',
          prompt: `Draft a crisp professional email for: ${draftPrompt}. Include only the email body text.`,
          knowledgeContext: knowledgeEntries,
        }),
      });
      const data = await res.json();
      if (data.text) setBody(data.text);
    } finally {
      setDrafting(false);
    }
  };

  const handleSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeToken || !to.trim() || !subject.trim() || !body.trim()) return;

    onRequestConfirm({
      title: 'Confirm Email Dispatch',
      description: `Send this email via Gmail to ${to.trim()}?`,
      details: `Subject: ${subject.trim()}\n\n${body.trim()}`,
      confirmLabel: 'Send Email',
      onConfirm: async () => {
        const res = await fetch('/api/gmail/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${activeToken}`,
          },
          body: JSON.stringify({
            to: to.trim(),
            subject: subject.trim(),
            body: body.trim(),
            confirmed: true,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to send email.');
        }
        await onLog('GMAIL_SENT', 'email', data.id || to.trim(), `Sent email "${subject.trim()}" to ${to.trim()}`);
        setTo('');
        setSubject('');
        setBody('');
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1B3A] dark:text-white">
            Email Management (Gmail OAuth)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Read inbox · AI quotations &amp; proposals · Explicit confirmation before sending
          </p>
        </div>

        {!activeToken ? (
          <button
            onClick={handleConnectGmail}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <Mail className="w-4 h-4" />
            <span>Connect Gmail Account</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={handleSummarizeInbox}
              disabled={messages.length === 0}
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
              <span>Summarize Inbox</span>
            </button>
            <button
              onClick={() => fetchInbox(activeToken)}
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingInbox ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Inbox */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
            Inbox Activity
          </h2>
          {!activeToken ? (
            <div className="py-10 text-center space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <Lock className="w-6 h-6 mx-auto text-slate-400" />
              <p>Gmail OAuth token not granted in this session yet. Click &ldquo;Connect Gmail Account&rdquo; above.</p>
            </div>
          ) : inboxError ? (
            <p className="text-xs text-rose-600 dark:text-rose-400">{inboxError}</p>
          ) : messages.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {loadingInbox ? 'Loading Gmail messages...' : 'No recent messages found.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {inboxSummary && (
                <div className="mb-3 p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                  {inboxSummary}
                </div>
              )}
              {messages.map((m) => (
                <div key={m.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {m.subject}
                    </p>
                    <button
                      onClick={() => {
                        const match = m.from.match(/<([^>]+)>/);
                        setTo(match ? match[1] : m.from);
                        setSubject(`Re: ${m.subject}`);
                      }}
                      className="text-xs font-semibold text-blue-600 dark:text-sky-400 shrink-0"
                    >
                      Reply
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{m.from}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{m.snippet}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Compose & AI Quotation Drafter */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
            Compose / Draft Proposal
          </h2>

          <div className="flex gap-2">
            <input
              type="text"
              value={draftPrompt}
              onChange={(e) => setDraftPrompt(e.target.value)}
              placeholder="Ask VISARA to draft (e.g. quotation for consulting package)..."
              className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-xs"
            />
            <button
              type="button"
              onClick={handleDraftWithAi}
              disabled={drafting || !draftPrompt.trim()}
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
              <span>{drafting ? 'Drafting...' : 'AI Draft'}</span>
            </button>
          </div>

          <form onSubmit={handleSendEmail} className="space-y-3">
            <input
              type="email"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="Recipient Email"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
            />
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject Line"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
            />
            <textarea
              rows={7}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Email content..."
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
            />
            <button
              type="submit"
              disabled={!activeToken}
              className="w-full min-h-[46px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{activeToken ? 'Review & Send via Gmail' : 'Connect Gmail First to Send'}</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
